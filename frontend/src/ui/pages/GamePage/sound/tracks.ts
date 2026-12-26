export type Playlist = "lobby" | "game";

export interface Track {
  title: string;
  file: string;
  playlist: Playlist;
}

export const TRACKS: readonly Track[] = [
  { title: "Lobby Time", file: "lobby-time.mp3", playlist: "lobby" },
  { title: "Airport Lounge", file: "airport-lounge.mp3", playlist: "lobby" },
  { title: "Samba Isobel", file: "samba-isobel.mp3", playlist: "lobby" },
  { title: "Study And Relax", file: "study-and-relax.mp3", playlist: "game" },
  { title: "Past Sadness", file: "past-sadness.mp3", playlist: "game" },
  { title: "Late Night Radio", file: "late-night-radio.mp3", playlist: "game" },
  { title: "Cool Vibes", file: "cool-vibes.mp3", playlist: "game" },
];

export function nextTrack(
  playlist: Playlist,
  current: Track | null,
  random = Math.random,
): Track {
  const choices = TRACKS.filter(
    (track) => track.playlist === playlist && track !== current,
  );
  return choices[Math.floor(random() * choices.length)];
}
