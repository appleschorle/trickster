export type Playlist = "lobby" | "game";

export const ARTIST_SITES = {
  "Kevin MacLeod": "incompetech.com",
  "Shane Ivers": "www.silvermansound.com",
} as const;

export interface Track {
  title: string;
  file: string;
  playlist: Playlist;
  artist: keyof typeof ARTIST_SITES;
  christmas?: boolean;
}

export const TRACKS: readonly Track[] = [
  {
    title: "Lobby Time",
    file: "lobby-time.mp3",
    playlist: "lobby",
    artist: "Kevin MacLeod",
  },
  {
    title: "Airport Lounge",
    file: "airport-lounge.mp3",
    playlist: "lobby",
    artist: "Kevin MacLeod",
  },
  {
    title: "Samba Isobel",
    file: "samba-isobel.mp3",
    playlist: "lobby",
    artist: "Kevin MacLeod",
  },
  {
    title: "Bossa Antigua",
    file: "bossa-antigua.mp3",
    playlist: "game",
    artist: "Kevin MacLeod",
  },
  {
    title: "Past Sadness",
    file: "past-sadness.mp3",
    playlist: "game",
    artist: "Kevin MacLeod",
  },
  {
    title: "Late Night Radio",
    file: "late-night-radio.mp3",
    playlist: "game",
    artist: "Kevin MacLeod",
  },
  {
    title: "Cool Vibes",
    file: "cool-vibes.mp3",
    playlist: "game",
    artist: "Kevin MacLeod",
  },
  {
    title: "Merry Christmas",
    file: "merry-christmas.mp3",
    playlist: "lobby",
    artist: "Shane Ivers",
    christmas: true,
  },
  {
    title: "Ding Dong",
    file: "ding-dong.mp3",
    playlist: "lobby",
    artist: "Shane Ivers",
    christmas: true,
  },
  {
    title: "Christmas Spirit",
    file: "christmas-spirit.mp3",
    playlist: "game",
    artist: "Shane Ivers",
    christmas: true,
  },
  {
    title: "Nouvelle Noel",
    file: "nouvelle-noel.mp3",
    playlist: "game",
    artist: "Kevin MacLeod",
    christmas: true,
  },
  {
    title: "Deck the Halls B",
    file: "deck-the-halls.mp3",
    playlist: "game",
    artist: "Kevin MacLeod",
    christmas: true,
  },
  {
    title: "We Wish you a Merry Christmas",
    file: "we-wish-you.mp3",
    playlist: "game",
    artist: "Kevin MacLeod",
    christmas: true,
  },
];

export function inPlaylist(
  track: Track | null,
  playlist: Playlist,
  christmas: boolean,
): boolean {
  return track?.playlist === playlist && !!track.christmas === christmas;
}

export function nextTrack(
  playlist: Playlist,
  christmas: boolean,
  current: Track | null,
  random = Math.random,
): Track {
  const choices = TRACKS.filter(
    (track) => inPlaylist(track, playlist, christmas) && track !== current,
  );
  return choices[Math.floor(random() * choices.length)];
}
