import { describe, expect, it } from "vitest";
import {
  baseState,
  makePlayers,
  makeStandings,
} from "../../../testing/fixtures";
import { nameFor, roundStats } from "./roundStats";

const players = makePlayers(3);

function midRound(phase: "playing" | "trick-complete", tricksWon: number[]) {
  return baseState({
    phase,
    roundNumber: 4,
    players,
    standings: makeStandings(players, (seat) => ({
      bid: seat,
      tricksWon: tricksWon[seat],
    })),
  });
}

describe("roundStats", () => {
  it("counts tricks played, left and bid", () => {
    expect(roundStats(midRound("playing", [1, 0, 1]))).toEqual({
      tricksPlayed: 2,
      tricksLeft: 2,
      trickNumber: 3,
      totalBid: 3,
      allBid: true,
    });
  });

  it("keeps showing the finished trick until it is cleared", () => {
    expect(roundStats(midRound("trick-complete", [1, 0, 1])).trickNumber).toBe(
      2,
    );
  });

  it("knows when someone has not bid yet", () => {
    const state = baseState({ phase: "bidding", roundNumber: 2, players });
    expect(roundStats(state)).toMatchObject({ allBid: false, trickNumber: 1 });
  });
});

describe("nameFor", () => {
  const state = baseState({ players });

  it("calls the viewer You", () => {
    expect(nameFor(state, "p0")).toBe("You");
  });

  it("uses other players' names and falls back for strangers", () => {
    expect(nameFor(state, "p1")).toBe(players[1].name);
    expect(nameFor(state, "gone")).toBe("Someone");
  });
});
