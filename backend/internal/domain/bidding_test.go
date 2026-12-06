package domain

import "testing"

func TestForbiddenLastBid(t *testing.T) {
	cases := []struct {
		round, others, want int
		ok                  bool
	}{
		{round: 5, others: 3, want: 2, ok: true},
		{round: 5, others: 5, want: 0, ok: true},
		{round: 5, others: 7, want: -2, ok: false},
		{round: 1, others: 0, want: 1, ok: true},
	}
	for _, c := range cases {
		got, ok := ForbiddenLastBid(c.round, c.others)
		if got != c.want || ok != c.ok {
			t.Errorf("ForbiddenLastBid(%d, %d) = %d, %v; want %d, %v", c.round, c.others, got, ok, c.want, c.ok)
		}
	}
}

func TestAvoidBid(t *testing.T) {
	if got := AvoidBid(2, 3, 5); got != 2 {
		t.Errorf("allowed bid changed to %d", got)
	}
	if got := AvoidBid(3, 3, 5); got != 4 {
		t.Errorf("AvoidBid(3, 3, 5) = %d; want 4", got)
	}
	if got := AvoidBid(5, 5, 5); got != 4 {
		t.Errorf("AvoidBid(5, 5, 5) = %d; want 4", got)
	}
	if got := AvoidBid(1, 1, 1); got != 0 {
		t.Errorf("AvoidBid(1, 1, 1) = %d; want 0", got)
	}
}
