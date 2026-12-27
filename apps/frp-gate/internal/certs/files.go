package certs

import (
	"os"
	"path/filepath"
	"strings"

	"github.com/telperiontech/telperion/apps/frp-gate/internal/names"
)

const pemSuffix = ".pem"

// files keeps each domain's certificate, with its key, in one file. They are
// not in the database: `frp-gate backup` copies hold no secrets.
type files struct{ dir string }

func (f files) path(domain string) string { return filepath.Join(f.dir, domain+pemSuffix) }

// load returns what is there. A file that cannot be read is an error of its
// domain only.
func (f files) load(bad func(file string, err error)) (map[string]*Certificate, error) {
	entries, err := os.ReadDir(f.dir)
	if err != nil && !os.IsNotExist(err) {
		return nil, err
	}
	out := map[string]*Certificate{}
	for _, e := range entries {
		domain, isPEM := strings.CutSuffix(e.Name(), pemSuffix)
		if !isPEM {
			continue
		}
		if _, err := names.Domain(domain, false); err != nil {
			continue
		}
		pem, err := os.ReadFile(filepath.Join(f.dir, e.Name()))
		if err == nil {
			out[domain], err = Parse(pem)
		}
		if err != nil {
			delete(out, domain)
			bad(e.Name(), err)
		}
	}
	return out, nil
}

func (f files) save(domain string, c *Certificate) error { return writeSecret(f.path(domain), c.PEM) }

func (f files) remove(domain string) error { return os.Remove(f.path(domain)) }

// writeSecret replaces a file that only frp-gate may read, at once and whole.
func writeSecret(path string, data []byte) error {
	dir := filepath.Dir(path)
	if err := os.MkdirAll(dir, 0o700); err != nil {
		return err
	}
	tmp, err := os.CreateTemp(dir, ".new-*") // 0600
	if err != nil {
		return err
	}
	defer os.Remove(tmp.Name())
	_, err = tmp.Write(data)
	if err == nil {
		err = tmp.Sync()
	}
	if closeErr := tmp.Close(); err == nil {
		err = closeErr
	}
	if err != nil {
		return err
	}
	return os.Rename(tmp.Name(), path)
}
