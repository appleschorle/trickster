import { describe, expect, it } from "vitest";
import { roundPoints } from "../../game/scoring";
import { ace, joker, legalCards, suited } from "../../testing/fixtures";
import {
  bidOrder,
  frame,
  leadSuitOf,
  playedTricks,
  players,
  ROUND,
  SEATS,
  winningPlay,
} from "./rounds";
import { STEPS } from "./steps";

describe("winningPlay", () => {
  const at = (...cards: ReturnType<typeof suited>[]) =>
    cards.map((card, seat) => ({ seat, card }));

  it("lets the highest card of the led suit win", () => {
    const plays = at(
      suited("Hearts", 5),
      suited("Hearts", 9),
      suited("Clubs", 13),
    );
    expect(winningPlay(plays, "Spades").seat).toBe(1);
  });

  it("lets any trump beat the led suit", () => {
    const plays = at(
      suited("Hearts", 13),
      suited("Diamonds", 2),
      suited("Hearts", 9),
    );
    expect(winningPlay(plays, "Diamonds").seat).toBe(1);
  });

  it("lets the first Ace win, even over trump", () => {
    const plays = at(suited("Spades", 13), ace(0), ace(1));
    expect(winningPlay(plays, "Spades").seat).toBe(1);
  });

  it("lets a Joker lose to any suited card and win only against Jokers", () => {
    expect(winningPlay(at(joker(0), suited("Clubs", 1)), null).seat).toBe(1);
    expect(winningPlay(at(joker(0), joker(1)), null).seat).toBe(0);
  });

  it("takes the led suit from the first suited card, and none after an Ace", () => {
    expect(leadSuitOf(at(joker(0), suited("Clubs", 4)))).toBe("Clubs");
    expect(leadSuitOf(at(ace(0), suited("Clubs", 4)))).toBeNull();
  });
});

describe("round", () => {
  it("deals as many cards as the round number, without repeats", () => {
    const cards = [...ROUND.hands.flat(), ROUND.flipped];
    expect(ROUND.hands.map((hand) => hand.length)).toEqual(
      Array(SEATS).fill(ROUND.number),
    );
    expect(new Set(cards.map((card) => card.id)).size).toBe(cards.length);
    expect(ROUND.tricks).toHaveLength(ROUND.number);
  });

  it("bids within 0..cards", () => {
    for (const bid of ROUND.bids) {
      expect(bid).toBeGreaterThanOrEqual(0);
      expect(bid).toBeLessThanOrEqual(ROUND.number);
    }
  });

  it("plays only legal cards from each player's hand", () => {
    const left = ROUND.hands.map((hand) => [...hand]);
    for (const { plays } of playedTricks(ROUND)) {
      plays.forEach(({ seat, card }, i) => {
        const legal = legalCards(left[seat], leadSuitOf(plays.slice(0, i)));
        expect(legal.map((c) => c.id)).toContain(card.id);
        left[seat] = left[seat].filter((held) => held.id !== card.id);
      });
    }
    expect(left.flat()).toEqual([]);
  });

  it("starts with the player after the dealer", () => {
    expect(bidOrder(ROUND)[0]).toBe((ROUND.dealer + 1) % SEATS);
    expect(playedTricks(ROUND)[0].plays[0].seat).toBe(bidOrder(ROUND)[0]);
  });

  it("scores the finished round with roundPoints", () => {
    const { standings } = frame(ROUND, { phase: "round-scored" });
    for (const [seat, player] of players.entries()) {
      const { rounds: results, tricksWon, bid } = standings[player.id];
      expect(results.at(-1)).toMatchObject({
        bid: ROUND.bids[seat],
        tricksWon,
        points: roundPoints(ROUND.bids[seat], tricksWon),
      });
      expect(bid).toBe(ROUND.bids[seat]);
    }
  });

  it("has the expected trick winners and totals", () => {
    expect(playedTricks(ROUND).map((trick) => trick.winner)).toEqual([1, 0, 1]);
    const { standings } = frame(ROUND, { phase: "round-scored" });
    expect(players.map((player) => standings[player.id].score)).toEqual([
      30, 40, -10,
    ]);
  });
});

describe("steps", () => {
  const states = STEPS.flatMap((step) => [step.state, ...step.after]);

  it("keep a legal hand in every state", () => {
    for (const state of states) {
      const ids = new Set(state.hand.map((card) => card.id));
      expect(state.legalCardIds.every((id) => ids.has(id))).toBe(true);
    }
  });

  it("ask for the expected action on the player's turn", () => {
    for (const { state, expect: action } of STEPS.filter((s) => s.expect)) {
      expect(state.turnPlayerId).toBe(state.selfPlayerId);
      expect(state.phase).toBe(
        { trump: "choosing-trump", bid: "bidding", play: "playing" }[
          action!.kind
        ],
      );
    }
  });

  it("expect legal, scripted actions", () => {
    for (const { state, expect: action } of STEPS.filter((s) => s.expect)) {
      if (action?.kind === "play")
        expect(state.legalCardIds).toContain(action.value);
      if (action?.kind === "bid") {
        expect(action.value).toBe(ROUND.bids[0]);
        expect(action.value).not.toBe(state.forbiddenBid);
      }
      if (action?.kind === "trump") expect(action.value).toBe(ROUND.trump);
    }
  });
});
