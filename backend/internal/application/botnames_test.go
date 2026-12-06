package application

import "testing"

func TestRandomBotNameSkipsTakenNames(t *testing.T) {
	taken := map[string]bool{}
	for range botNames {
		name := randomBotName(taken)
		if taken[name] {
			t.Fatalf("got %q twice", name)
		}
		taken[name] = true
	}
	if name := randomBotName(taken); name != "Bot 1" {
		t.Fatalf("with every name taken got %q, want fallback \"Bot 1\"", name)
	}
}
