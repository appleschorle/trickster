import { expect, it } from "vitest";
import { nextTrack, TRACKS, type Playlist } from "./tracks";

const inList = (playlist: Playlist, christmas = false) =>
  TRACKS.filter(
    (track) => track.playlist === playlist && !!track.christmas === christmas,
  );

it("has several tracks in every playlist, with and without Christmas", () => {
  for (const christmas of [false, true])
    for (const playlist of ["lobby", "game"] as const)
      expect(inList(playlist, christmas).length).toBeGreaterThan(1);
});

it("picks a random track from the playlist", () => {
  const game = inList("game");
  expect(nextTrack("game", false, null, () => 0)).toBe(game[0]);
  expect(nextTrack("game", false, null, () => 0.999)).toBe(game.at(-1));
});

it("never repeats the current track when moving on or skipping", () => {
  for (const current of TRACKS)
    for (const roll of [0, 0.3, 0.6, 0.999]) {
      const christmas = !!current.christmas;
      const next = nextTrack(current.playlist, christmas, current, () => roll);
      expect(next).not.toBe(current);
      expect(next.playlist).toBe(current.playlist);
      expect(!!next.christmas).toBe(christmas);
    }
});

it("switches to the other playlist", () => {
  const lobby = inList("lobby")[0];
  const game = inList("game");
  expect(nextTrack("game", false, lobby, () => 0)).toBe(game[0]);
  expect(nextTrack("lobby", false, game[0], () => 0)).toBe(lobby);
});

it("only plays Christmas tracks in the Christmas theme and vice versa", () => {
  const classic = inList("game")[0];
  const christmas = inList("game", true);
  for (const roll of [0, 0.5, 0.999]) {
    expect(christmas).toContain(nextTrack("game", true, classic, () => roll));
    expect(inList("game")).toContain(
      nextTrack("game", false, christmas[0], () => roll),
    );
  }
});
