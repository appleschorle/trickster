package bot

import (
	"fmt"
	"strconv"
	"strings"
)

func ByName(name string, seed int64) (Strategy, error) {
	switch name {
	case "basic":
		return Basic{}, nil
	case "sim":
		return NewBot(DefaultSamples, seed), nil
	}
	if samples, err := strconv.Atoi(strings.TrimPrefix(name, "sim")); err == nil && strings.HasPrefix(name, "sim") && samples > 0 {
		return NewBot(samples, seed), nil
	}
	return nil, fmt.Errorf("unknown bot strategy %q (basic, sim or simN)", name)
}
