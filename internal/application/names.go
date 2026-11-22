package application

import (
	"fmt"
	"unicode"
	"unicode/utf8"
)

const (
	MaxPlayerNameLength = 24
	MaxTableNameLength  = 32
)

func validateNames(tableName, playerName string) error {
	if err := validateName("table name", tableName, MaxTableNameLength); err != nil {
		return err
	}
	return validateName("player name", playerName, MaxPlayerNameLength)
}

func validateName(label, name string, maxLength int) error {
	if name == "" {
		return fmt.Errorf("%s is required", label)
	}
	if utf8.RuneCountInString(name) > maxLength {
		return fmt.Errorf("%s must be at most %d characters", label, maxLength)
	}
	for _, r := range name {
		if unicode.IsControl(r) {
			return fmt.Errorf("%s contains invalid characters", label)
		}
	}
	return nil
}
