package application

import (
	"crypto/rand"
	"encoding/hex"
	"fmt"
	"math/big"
	"strings"
	"unicode"
	"unicode/utf8"
)

const MaxPlayerNameLength = 16

const (
	tableCodeAlphabet = "ABCDEFGHJKMNPQRSTUVWXYZ23456789"
	tableCodeLength   = 8
)

var errBadTableCode = newError("badTableCode", "that doesn't look like a table code")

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

func newBotID() string {
	buf := make([]byte, 16)
	if _, err := rand.Read(buf); err != nil {
		panic(fmt.Sprintf("crypto/rand failed: %v", err))
	}
	return "bot-" + hex.EncodeToString(buf)
}

func formatTableCode(code string) string {
	return code[:tableCodeLength/2] + "-" + code[tableCodeLength/2:]
}

func validatePlayerName(name string) error {
	if name == "" {
		return newError("nameRequired", "player name is required")
	}
	if utf8.RuneCountInString(name) > MaxPlayerNameLength {
		return newError("nameTooLong", fmt.Sprintf("player name must be at most %d characters", MaxPlayerNameLength))
	}
	for _, r := range name {
		if unicode.IsControl(r) {
			return newError("nameInvalid", "player name contains invalid characters")
		}
	}
	return nil
}
