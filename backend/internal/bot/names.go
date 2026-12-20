package bot

import "fmt"

func ByName(name string) (Strategy, error) {
	switch name {
	case "basic":
		return Basic{}, nil
	case "rules":
		return Rules{}, nil
	}
	return nil, fmt.Errorf("unknown bot strategy %q", name)
}
