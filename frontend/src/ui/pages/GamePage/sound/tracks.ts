import type { Skin } from "../../../skins/skin";

export type Playlist = "lobby" | "game";

export interface Track {
  title: string;
  file: string;
  playlist: Playlist;
  skin?: Skin;
}

export const TRACKS: readonly Track[] = [
  { title: "Lobby Time", file: "lobby-time.mp3", playlist: "lobby" },
  { title: "Airport Lounge", file: "airport-lounge.mp3", playlist: "lobby" },
  { title: "Samba Isobel", file: "samba-isobel.mp3", playlist: "lobby" },
  { title: "Bossa Antigua", file: "bossa-antigua.mp3", playlist: "game" },
  { title: "Past Sadness", file: "past-sadness.mp3", playlist: "game" },
  { title: "Late Night Radio", file: "late-night-radio.mp3", playlist: "game" },
  { title: "Cool Vibes", file: "cool-vibes.mp3", playlist: "game" },
  {
    title: "Deck the Halls A",
    file: "deck-the-halls-piano.mp3",
    playlist: "lobby",
    skin: "christmas",
  },
  {
    title: "Jingle Bells (Calm)",
    file: "jingle-bells-calm.mp3",
    playlist: "lobby",
    skin: "christmas",
  },
  {
    title: "It Came Upon a Midnight Clear",
    file: "midnight-clear.mp3",
    playlist: "game",
    skin: "christmas",
  },
  {
    title: "Winter Chimes",
    file: "winter-chimes.mp3",
    playlist: "game",
    skin: "christmas",
  },
  {
    title: "Silent Night",
    file: "silent-night.mp3",
    playlist: "game",
    skin: "christmas",
  },
];

export function inPlaylist(
  track: Track | null,
  playlist: Playlist,
  skin: Skin,
): boolean {
  return track?.playlist === playlist && (track.skin ?? "classic") === skin;
}

export function nextTrack(
  playlist: Playlist,
  skin: Skin,
  current: Track | null,
  random = Math.random,
): Track {
  const choices = TRACKS.filter(
    (track) => inPlaylist(track, playlist, skin) && track !== current,
  );
  return choices[Math.floor(random() * choices.length)];
}
