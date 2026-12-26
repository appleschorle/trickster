import { expect, it } from "vitest";
import type { Skin } from "../../../skins/skin";
import { nextTrack, TRACKS, type Playlist } from "./tracks";

const inList = (playlist: Playlist, skin: Skin = "classic") =>
  TRACKS.filter(
    (track) =>
      track.playlist === playlist && (track.skin ?? "classic") === skin,
  );

it("has several tracks in every playlist of every skin", () => {
  for (const skin of ["classic", "christmas"] as const)
    for (const playlist of ["lobby", "game"] as const)
      expect(inList(playlist, skin).length).toBeGreaterThan(1);
});

it("picks a random track from the playlist", () => {
  const game = inList("game");
  expect(nextTrack("game", "classic", null, () => 0)).toBe(game[0]);
  expect(nextTrack("game", "classic", null, () => 0.999)).toBe(game.at(-1));
});

it("never repeats the current track when moving on or skipping", () => {
  for (const current of TRACKS)
    for (const roll of [0, 0.3, 0.6, 0.999]) {
      const skin = current.skin ?? "classic";
      const next = nextTrack(current.playlist, skin, current, () => roll);
      expect(next).not.toBe(current);
      expect(next.playlist).toBe(current.playlist);
      expect(next.skin ?? "classic").toBe(skin);
    }
});

it("switches to the other playlist", () => {
  const lobby = inList("lobby")[0];
  const game = inList("game");
  expect(nextTrack("game", "classic", lobby, () => 0)).toBe(game[0]);
  expect(nextTrack("lobby", "classic", game[0], () => 0)).toBe(lobby);
});

it("only plays Christmas tracks in the Christmas skin and vice versa", () => {
  const classic = inList("game")[0];
  const christmas = inList("game", "christmas");
  for (const roll of [0, 0.5, 0.999]) {
    expect(christmas).toContain(
      nextTrack("game", "christmas", classic, () => roll),
    );
    expect(inList("game")).toContain(
      nextTrack("game", "classic", christmas[0], () => roll),
    );
  }
});
