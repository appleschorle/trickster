import { describe, expect, it } from "vitest";
import { roundPoints } from "../../game/scoring";
import { ace, joker, legalCards, suited } from "../../testing/fixtures";
import { CHAPTERS } from "./chapters";
import {
  bidOrder,
  frame,
  leadSuitOf,
  playedTricks,
  players,
  ROUND_1,
  ROUND_2,
  SEATS,
  winningPlay,
} from "./rounds";

const rounds = [ROUND_1, ROUND_2];
const beats = CHAPTERS.flatMap((chapter) => chapter.beats);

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

describe.each(rounds)("round $number", (round) => {
  it("deals as many cards as the round number, without repeats", () => {
    const cards = [...round.hands.flat(), round.flipped];
    expect(round.hands.map((hand) => hand.length)).toEqual(
      Array(SEATS).fill(round.number),
    );
    expect(new Set(cards.map((card) => card.id)).size).toBe(cards.length);
    expect(round.tricks).toHaveLength(round.number);
  });

  it("bids within 0..cards", () => {
    for (const bid of round.bids) {
      expect(bid).toBeGreaterThanOrEqual(0);
      expect(bid).toBeLessThanOrEqual(round.number);
    }
  });

  it("plays only legal cards from each player's hand", () => {
    const left = round.hands.map((hand) => [...hand]);
    for (const { plays } of playedTricks(round)) {
      plays.forEach(({ seat, card }, i) => {
        const legal = legalCards(left[seat], leadSuitOf(plays.slice(0, i)));
        expect(legal.map((c) => c.id)).toContain(card.id);
        left[seat] = left[seat].filter((held) => held.id !== card.id);
      });
    }
    expect(left.flat()).toEqual([]);
  });

  it("starts with the player after the dealer", () => {
    expect(bidOrder(round)[0]).toBe((round.dealer + 1) % SEATS);
    expect(playedTricks(round)[0].plays[0].seat).toBe(bidOrder(round)[0]);
  });

  it("scores the finished round with roundPoints", () => {
    const { standings } = frame(round, { phase: "round-scored" });
    for (const [seat, player] of players.entries()) {
      const { rounds: results, tricksWon, bid } = standings[player.id];
      expect(results.at(-1)).toMatchObject({
        bid: round.bids[seat],
        tricksWon,
        points: roundPoints(round.bids[seat], tricksWon),
      });
      expect(bid).toBe(round.bids[seat]);
    }
  });
});

describe("script", () => {
  it("has the expected trick winners and totals", () => {
    expect(playedTricks(ROUND_1).map((trick) => trick.winner)).toEqual([2]);
    expect(playedTricks(ROUND_2).map((trick) => trick.winner)).toEqual([2, 1]);
    const { standings } = frame(ROUND_2, { phase: "round-scored" });
    expect(players.map((player) => standings[player.id].score)).toEqual([
      40, 10, 60,
    ]);
  });

  it("lets bids match the tricks, as the demo table allows", () => {
    expect(frame(ROUND_1, { phase: "bidding", placed: 2 }).noMatchingBids).toBe(
      false,
    );
    expect(ROUND_1.bids.reduce((a, b) => a + b)).toBe(ROUND_1.number);
  });

  it("has a legal hand in every beat", () => {
    for (const { state } of beats) {
      const ids = new Set(state.hand.map((card) => card.id));
      expect(state.legalCardIds.every((id) => ids.has(id))).toBe(true);
    }
  });

  it("shows a blocked card when it says so", () => {
    const { state } = beats.find((beat) => beat.focus === "blocked")!;
    const blocked = state.hand.filter(
      (card) => !state.legalCardIds.includes(card.id),
    );
    expect(blocked.map((card) => card.id)).toEqual(["Spades-6"]);
  });

  it("asks for your bid on the bid beats", () => {
    for (const { state } of beats.filter((beat) => beat.focus === "bid")) {
      expect(state.phase).toBe("bidding");
      expect(state.turnPlayerId).toBe(state.selfPlayerId);
    }
  });
});
