package bot

import (
	"fmt"
	"strconv"
	"strings"
)

func ByName(name string) (Strategy, error) {
	switch name {
	case "basic":
		return Basic{}, nil
	case "rules":
		return Rules{}, nil
	case "sim":
		return NewSim(DefaultSamples, 1), nil
	}
	if samples, err := strconv.Atoi(strings.TrimPrefix(name, "sim")); err == nil && strings.HasPrefix(name, "sim") && samples > 0 {
		return NewSim(samples, 1), nil
	}
	return nil, fmt.Errorf("unknown bot strategy %q (basic, rules, sim or simN)", name)
}
