package main

import (
	"flag"
	"fmt"
	"math/rand"
	"os"
	"runtime"
	"sort"
	"strings"
	"sync"

	"trickster-backend/internal/bot"
)

type tally struct {
	seatGames int
	score     int
	rounds    int
	hits      int
	wins      float64
}

func (t *tally) add(o tally) {
	t.seatGames += o.seatGames
	t.score += o.score
	t.rounds += o.rounds
	t.hits += o.hits
	t.wins += o.wins
}

func main() {
	a := flag.String("a", "basic", "first strategy")
	b := flag.String("b", "basic", "second strategy")
	games := flag.Int("games", 400, "games per table size and bidding rule")
	seed := flag.Int64("seed", 1, "base random seed")
	sizes := flag.String("players", "3,4,5,6", "table sizes to play")
	flag.Parse()

	names := []string{*a, *b}
	for _, name := range names {
		if _, err := bot.ByName(name); err != nil {
			fmt.Fprintln(os.Stderr, err)
			os.Exit(2)
		}
	}

	totals := map[string]*tally{"A": {}, "B": {}}
	fmt.Printf("A=%s  B=%s  games=%d per config  seed=%d\n\n", *a, *b, *games, *seed)
	fmt.Printf("%-16s %10s %10s %8s %8s %8s %8s\n", "config", "A score", "B score", "A hit", "B hit", "A win", "B win")
	for _, field := range strings.Split(*sizes, ",") {
		var players int
		fmt.Sscan(field, &players)
		for _, noMatch := range []bool{false, true} {
			config := map[string]*tally{"A": {}, "B": {}}
			run(names, players, noMatch, *games, *seed, config)
			label := fmt.Sprintf("%dp %s", players, map[bool]string{false: "free", true: "no-match"}[noMatch])
			fmt.Printf("%-16s %10.1f %10.1f %7.1f%% %7.1f%% %7.1f%% %7.1f%%\n", label,
				avgScore(config["A"]), avgScore(config["B"]), hitRate(config["A"]), hitRate(config["B"]),
				winRate(config["A"]), winRate(config["B"]))
			totals["A"].add(*config["A"])
			totals["B"].add(*config["B"])
		}
	}
	fmt.Printf("%-16s %10.1f %10.1f %7.1f%% %7.1f%% %7.1f%% %7.1f%%\n", "all",
		avgScore(totals["A"]), avgScore(totals["B"]), hitRate(totals["A"]), hitRate(totals["B"]),
		winRate(totals["A"]), winRate(totals["B"]))
}

func run(names []string, players int, noMatch bool, games int, seed int64, out map[string]*tally) {
	var mu sync.Mutex
	jobs := make(chan int)
	var wg sync.WaitGroup
	for range runtime.NumCPU() {
		wg.Add(1)
		go func() {
			defer wg.Done()
			for g := range jobs {
				local := playOne(names, players, noMatch, g, seed)
				mu.Lock()
				for group, t := range local {
					out[group].add(*t)
				}
				mu.Unlock()
			}
		}()
	}
	for g := range games {
		jobs <- g
	}
	close(jobs)
	wg.Wait()
}

func playOne(names []string, players int, noMatch bool, game int, seed int64) map[string]*tally {
	gameSeed := seed*1_000_003 + int64(players)*10_007 + int64(game)*2
	if noMatch {
		gameSeed++
	}
	seats := make([]bot.Seat, players)
	group := map[string]string{}
	for i := range seats {
		g := "A"
		if (i+game)%2 == 1 {
			g = "B"
		}
		name := names[0]
		if g == "B" {
			name = names[1]
		}
		strategy, _ := bot.ByName(name)
		if seeded, ok := strategy.(interface{ Seed(int64) }); ok {
			seeded.Seed(gameSeed*31 + int64(i))
		}
		id := fmt.Sprintf("p%d", i)
		seats[i] = bot.Seat{ID: id, Strategy: strategy}
		group[id] = g
	}

	result := bot.PlayGame(seats, noMatch, rand.New(rand.NewSource(gameSeed)))

	ids := make([]string, 0, players)
	for id := range result.Scores {
		ids = append(ids, id)
	}
	sort.Strings(ids)
	best := result.Scores[ids[0]]
	for _, id := range ids {
		best = max(best, result.Scores[id])
	}
	winners := 0
	for _, id := range ids {
		if result.Scores[id] == best {
			winners++
		}
	}

	out := map[string]*tally{"A": {}, "B": {}}
	for _, id := range ids {
		t := out[group[id]]
		t.seatGames++
		t.score += result.Scores[id]
		t.rounds += result.Rounds
		t.hits += result.Hits[id]
		if result.Scores[id] == best {
			t.wins += 1 / float64(winners)
		}
	}
	return out
}

func avgScore(t *tally) float64 { return float64(t.score) / float64(max(1, t.seatGames)) }
func hitRate(t *tally) float64  { return 100 * float64(t.hits) / float64(max(1, t.rounds)) }
func winRate(t *tally) float64  { return 100 * t.wins / float64(max(1, t.seatGames)) }
