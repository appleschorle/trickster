package application

import (
	"crypto/rand"
	"errors"
	"fmt"
	"math/big"
	"strings"
	"unicode"
	"unicode/utf8"
)

const MaxPlayerNameLength = 24

// Table codes look like "K7QX-92HM": 8 characters from an alphabet without
// look-alikes (no 0/O, 1/I/L), so they are easy to read out and type.
// 31^8 (~850 billion) codes make guessing a live table impractical.
const (
	tableCodeAlphabet = "ABCDEFGHJKMNPQRSTUVWXYZ23456789"
	tableCodeLength   = 8
)

var errBadTableCode = errors.New("that doesn't look like a table code")

// NewTableCode returns a random table code in canonical form.
func NewTableCode() string {
	max := big.NewInt(int64(len(tableCodeAlphabet)))
	code := make([]byte, tableCodeLength)
	for i := range code {
		n, err := rand.Int(rand.Reader, max)
		if err != nil {
			panic(fmt.Sprintf("crypto/rand failed: %v", err))
		}
		code[i] = tableCodeAlphabet[n.Int64()]
	}
	return formatTableCode(string(code))
}

// NormalizeTableCode accepts a code as a person might type or paste it
// (any case, with or without the dash or spaces) and returns it in
// canonical form.
func NormalizeTableCode(input string) (string, error) {
	var code strings.Builder
	for _, r := range strings.ToUpper(input) {
		if r == '-' || unicode.IsSpace(r) {
			continue
		}
		if !strings.ContainsRune(tableCodeAlphabet, r) {
			return "", errBadTableCode
		}
		code.WriteRune(r)
	}
	if code.Len() != tableCodeLength {
		return "", errBadTableCode
	}
	return formatTableCode(code.String()), nil
}

func formatTableCode(code string) string {
	return code[:tableCodeLength/2] + "-" + code[tableCodeLength/2:]
}

func validatePlayerName(name string) error {
	if name == "" {
		return errors.New("player name is required")
	}
	if utf8.RuneCountInString(name) > MaxPlayerNameLength {
		return fmt.Errorf("player name must be at most %d characters", MaxPlayerNameLength)
	}
	for _, r := range name {
		if unicode.IsControl(r) {
			return errors.New("player name contains invalid characters")
		}
	}
	return nil
}
