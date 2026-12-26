import { expect, it } from "vitest";
import { nextTrack, TRACKS, type Playlist } from "./tracks";

const inList = (playlist: Playlist) =>
  TRACKS.filter((track) => track.playlist === playlist);

it("has tracks in both playlists", () => {
  expect(inList("lobby").length).toBeGreaterThan(1);
  expect(inList("game").length).toBeGreaterThan(1);
});

it("picks a random track from the playlist", () => {
  const game = inList("game");
  expect(nextTrack("game", null, () => 0)).toBe(game[0]);
  expect(nextTrack("game", null, () => 0.999)).toBe(game.at(-1));
});

it("never repeats the current track when moving on or skipping", () => {
  for (const current of TRACKS)
    for (const roll of [0, 0.3, 0.6, 0.999]) {
      const next = nextTrack(current.playlist, current, () => roll);
      expect(next).not.toBe(current);
      expect(next.playlist).toBe(current.playlist);
    }
});

it("switches to the other playlist", () => {
  const lobby = inList("lobby")[0];
  const game = inList("game");
  expect(nextTrack("game", lobby, () => 0)).toBe(game[0]);
  expect(nextTrack("lobby", game[0], () => 0)).toBe(lobby);
});
