package certs

import (
	"bytes"
	"context"
	"crypto/ecdsa"
	"crypto/elliptic"
	"crypto/rand"
	"crypto/tls"
	"crypto/x509"
	"encoding/pem"
	"errors"
	"fmt"
	"log/slog"
	"net/http"
	"net/url"
	"os"
	"path/filepath"
	"regexp"
	"strings"
	"sync"
	"time"

	"github.com/mholt/acmez/v3"
	"github.com/mholt/acmez/v3/acme"
)

// TXT is where the values of DNS-01 challenges go: frp-gate's DNS server.
type TXT interface {
	AddTXT(name, value string)
	RemoveTXT(name, value string)
}

// ACMEOptions says which CA to use.
type ACMEOptions struct {
	Directory string
	Email     string
	CAFile    string // PEM; replaces the system's roots for the CA's API
	Version   string // frp-gate's, for the User-Agent
	Dir       string // where the account is kept
}

// ACME is an Issuer that proves names by DNS-01.
type ACME struct {
	client  acmez.Client
	account *account
}

// Dir returns the folder of a CA below dir. Each has its own, so that after a
// change from a staging CA to the real one no staging certificate is served.
func Dir(dir, directory string) string {
	u, err := url.Parse(directory)
	if err != nil {
		return dir
	}
	return filepath.Join(dir, strings.Trim(regexp.MustCompile(`[^a-z0-9.-]+`).ReplaceAllString(strings.ToLower(u.Host+u.Path), "_"), "_"))
}

// NewACME returns an Issuer. The account is made with its first order.
func NewACME(o ACMEOptions, txt TXT, log *slog.Logger) (*ACME, error) {
	transport := http.DefaultTransport.(*http.Transport).Clone()
	if o.CAFile != "" {
		data, err := os.ReadFile(o.CAFile)
		if err != nil {
			return nil, err
		}
		roots := x509.NewCertPool()
		if !roots.AppendCertsFromPEM(data) {
			return nil, fmt.Errorf("%s has no certificate", o.CAFile)
		}
		transport.TLSClientConfig = &tls.Config{RootCAs: roots, MinVersion: tls.VersionTLS12}
	}
	a := &ACME{
		account: &account{path: filepath.Join(o.Dir, "account.pem"), email: o.Email},
		client: acmez.Client{
			Client: &acme.Client{
				Directory: o.Directory, UserAgent: "frp-gate/" + o.Version, PollTimeout: orderTimeout,
				HTTPClient: &http.Client{Transport: transport, Timeout: 30 * time.Second},
				Logger:     slog.New(quiet{log.Handler()}),
			},
			ChallengeSolvers: map[string]acmez.Solver{acme.ChallengeTypeDNS01: solver{txt}},
		},
	}
	return a, nil
}

// Obtain implements Issuer.
func (a *ACME) Obtain(ctx context.Context, names []string, replaces *x509.Certificate) (*Certificate, error) {
	acc, err := a.account.get(ctx, a.client.Client)
	if err != nil {
		return nil, fmt.Errorf("ACME account: %w", err)
	}
	key, err := ecdsa.GenerateKey(elliptic.P256(), rand.Reader)
	if err != nil {
		return nil, err
	}
	csr, err := acmez.NewCSR(key, names)
	if err != nil {
		return nil, err
	}
	params, err := acmez.OrderParametersFromCSR(acc, csr)
	if err != nil {
		return nil, err
	}
	params.Replaces = replaces
	last := &lastStep{csr: csr}
	params.CSR = last
	chains, err := a.client.ObtainCertificate(ctx, params)
	if err == nil && len(chains) == 0 {
		err = errors.New("the CA returned no certificate")
	}
	if err != nil && last.reached {
		err = fmt.Errorf("%w: %w", errMaybeIssued, err)
	}
	if err != nil {
		return nil, err
	}
	keyPEM, err := encodeKey(key)
	if err != nil {
		return nil, err
	}
	return Parse(append(bytes.TrimRight(chains[0].ChainPEM, "\n"), append([]byte("\n"), keyPEM...)...))
}

// lastStep hands out the CSR, which acmez asks for when all names are proved,
// right before it has the CA make the certificate.
type lastStep struct {
	csr     *x509.CertificateRequest
	reached bool
}

func (l *lastStep) CSR(context.Context, []acme.Identifier) (*x509.CertificateRequest, error) {
	l.reached = true
	return l.csr, nil
}

// Renewal implements Issuer with ACME Renewal Information (RFC 9773).
func (a *ACME) Renewal(ctx context.Context, leaf *x509.Certificate) (renewAt, askAgain time.Time, err error) {
	info, err := a.client.GetRenewalInfo(ctx, leaf)
	if err != nil {
		return time.Time{}, time.Time{}, err
	}
	askAgain = time.Now().Add(recheck)
	if info.RetryAfter != nil {
		askAgain = *info.RetryAfter
	}
	return info.SelectedTime, askAgain, nil
}

func encodeKey(key *ecdsa.PrivateKey) ([]byte, error) {
	der, err := x509.MarshalPKCS8PrivateKey(key)
	if err != nil {
		return nil, err
	}
	return pem.EncodeToMemory(&pem.Block{Type: "PRIVATE KEY", Bytes: der}), nil
}

// solver puts a challenge's value where the CA looks for it.
type solver struct{ txt TXT }

func (s solver) Present(_ context.Context, c acme.Challenge) error {
	s.txt.AddTXT(c.DNS01TXTRecordName(), c.DNS01KeyAuthorization())
	return nil
}

func (s solver) CleanUp(_ context.Context, c acme.Challenge) error {
	s.txt.RemoveTXT(c.DNS01TXTRecordName(), c.DNS01KeyAuthorization())
	return nil
}

// account is frp-gate's account at the CA: a key in a file. The CA finds the
// rest by the key.
type account struct {
	path  string
	email string

	mu    sync.Mutex
	value *acme.Account
}

func (a *account) get(ctx context.Context, client *acme.Client) (acme.Account, error) {
	a.mu.Lock()
	defer a.mu.Unlock()
	if a.value != nil {
		return *a.value, nil
	}
	key, err := a.key()
	if err != nil {
		return acme.Account{}, err
	}
	wanted := acme.Account{TermsOfServiceAgreed: true, PrivateKey: key}
	if a.email != "" {
		wanted.Contact = []string{"mailto:" + a.email}
	}
	// Returns the account that exists for the key, if there is one.
	made, err := client.NewAccount(ctx, wanted)
	if err != nil {
		return acme.Account{}, err
	}
	a.value = &made
	return made, nil
}

func (a *account) key() (*ecdsa.PrivateKey, error) {
	data, err := os.ReadFile(a.path)
	if err == nil {
		block, _ := pem.Decode(data)
		if block == nil {
			return nil, fmt.Errorf("%s has no key", a.path)
		}
		key, err := x509.ParsePKCS8PrivateKey(block.Bytes)
		if err != nil {
			return nil, err
		}
		if ec, ok := key.(*ecdsa.PrivateKey); ok {
			return ec, nil
		}
		return nil, fmt.Errorf("%s has a key of another kind", a.path)
	}
	if !os.IsNotExist(err) {
		return nil, err
	}
	key, err := ecdsa.GenerateKey(elliptic.P256(), rand.Reader)
	if err != nil {
		return nil, err
	}
	text, err := encodeKey(key)
	if err != nil {
		return nil, err
	}
	return key, writeSecret(a.path, text)
}

// quiet makes the ACME library's steps debug messages: the Manager logs what
// came of an order.
type quiet struct{ slog.Handler }

func (q quiet) Enabled(ctx context.Context, _ slog.Level) bool {
	return q.Handler.Enabled(ctx, slog.LevelDebug)
}

func (q quiet) Handle(ctx context.Context, r slog.Record) error {
	r.Level = slog.LevelDebug
	return q.Handler.Handle(ctx, r)
}

func (q quiet) WithAttrs(attrs []slog.Attr) slog.Handler { return quiet{q.Handler.WithAttrs(attrs)} }
func (q quiet) WithGroup(name string) slog.Handler       { return quiet{q.Handler.WithGroup(name)} }
