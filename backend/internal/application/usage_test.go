package application

import (
	"bytes"
	"encoding/json"
	"log/slog"
	"testing"
)

type nopPublisher struct{}

func (nopPublisher) PublishState(string, View) {}

func (nopPublisher) PublishReaction(string, ReactionEvent) {}

func TestUsageTrackerLogsEachTransitionOnce(t *testing.T) {
	var out bytes.Buffer
	tracker := newUsageTracker(nopPublisher{}, slog.New(slog.NewJSONHandler(&out, nil)), "ABCD-EFGH", newFakeClock())
	players := []PlayerView{{ID: "a"}, {ID: "b"}, {ID: "bot", Bot: true}}

	for _, phase := range []GamePhase{PhaseLobby, PhaseChoosingTrump, PhaseChoosingTrump, PhaseBidding, PhaseFinished, PhaseFinished} {
		tracker.PublishState("a", View{Phase: phase, Players: players, RoundNumber: 20})
	}
	tracker.closed("abandoned")

	var events []map[string]any
	for line := range bytes.SplitSeq(bytes.TrimSpace(out.Bytes()), []byte("\n")) {
		var event map[string]any
		if err := json.Unmarshal(line, &event); err != nil {
			t.Fatal(err)
		}
		events = append(events, event)
	}
	want := []string{"game_started", "game_finished", "table_closed"}
	if len(events) != len(want) {
		t.Fatalf("got %d events, want %d: %s", len(events), len(want), out.String())
	}
	for i, name := range want {
		if events[i]["msg"] != name {
			t.Errorf("event %d = %v, want %s", i, events[i]["msg"], name)
		}
	}
	if events[0]["humans"] != 2.0 || events[0]["bots"] != 1.0 {
		t.Errorf("started event = %v", events[0])
	}
	if events[0]["table"] == "ABCD-EFGH" || events[0]["table"] != AnonymousID("ABCD-EFGH") {
		t.Errorf("table id not anonymized: %v", events[0]["table"])
	}
}
