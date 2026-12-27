package zonedns

import (
	"encoding/binary"

	"github.com/miekg/dns"
)

const (
	headerSize = 12
	isAnswer   = 1 << 15 // the QR bit
)

// parse returns the question in a packet, or nil for what is none.
//
// The shape is checked before anything is unpacked, as unpacking can take
// much longer for a strange packet than for a question. A resolver sends one question and at most
// the EDNS record.
func parse(packet []byte) *dns.Msg {
	if len(packet) < headerSize {
		return nil
	}
	field := func(i int) uint16 { return binary.BigEndian.Uint16(packet[2*i:]) }
	flags, questions, answers, authorities, additional := field(1), field(2), field(3), field(4), field(5)
	// Above all an answer is no question: two servers could go on answering
	// each other.
	if flags&isAnswer != 0 || questions != 1 || answers != 0 || authorities != 0 || additional > 1 {
		return nil
	}
	if additional == 1 && !hasEDNS(packet) {
		return nil
	}
	r := new(dns.Msg)
	if r.Unpack(packet) != nil {
		return nil
	}
	return r
}

// hasEDNS reports whether an EDNS record, with its empty name, comes right
// after the question.
func hasEDNS(packet []byte) bool {
	_, off, err := dns.UnpackDomainName(packet, headerSize)
	off += 4 // type and class
	return err == nil && len(packet) >= off+3 && packet[off] == 0 && binary.BigEndian.Uint16(packet[off+1:]) == dns.TypeOPT
}
