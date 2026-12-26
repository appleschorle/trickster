import { soundSettings } from "./settings";
import type { Skin } from "../../../skins/skin";
import { inPlaylist, nextTrack, type Playlist, type Track } from "./tracks";
import * as voices from "./voices";

let context: AudioContext | null = null;
let effectsBus: GainNode | null = null;
let musicBus: GainNode | null = null;

function audio(): AudioContext | null {
  if (context) return context;
  const Context =
    window.AudioContext ??
    (window as typeof window & { webkitAudioContext?: typeof AudioContext })
      .webkitAudioContext;
  if (!Context) return null;
  context = new Context();
  const warmth = context.createBiquadFilter();
  warmth.type = "lowpass";
  warmth.frequency.value = 7000;
  warmth.Q.value = 0.5;
  const master = context.createDynamicsCompressor();
  master.threshold.value = -16;
  master.knee.value = 12;
  master.ratio.value = 4;
  master.attack.value = 0.004;
  master.release.value = 0.25;
  warmth.connect(master).connect(context.destination);
  effectsBus = context.createGain();
  effectsBus.gain.value = 0.55;
  effectsBus.connect(warmth);
  musicBus = context.createGain();
  musicBus.gain.value = 0.4;
  musicBus.connect(master);
  return context;
}

// Browsers keep an AudioContext suspended until a user gesture, so resume on the first one.
function resumeOnGesture() {
  const resume = () => {
    void audio()?.resume();
    playMusic();
    window.removeEventListener("pointerdown", resume);
    window.removeEventListener("keydown", resume);
  };
  window.addEventListener("pointerdown", resume);
  window.addEventListener("keydown", resume);
}
resumeOnGesture();

function effect(play: (bus: GainNode, now: number) => void) {
  if (!soundSettings().effects) return;
  const ctx = audio();
  if (!ctx || !effectsBus || ctx.state !== "running") return;
  play(effectsBus, ctx.currentTime + 0.01);
}

export const sounds = {
  yourTurn: () => effect(voices.yourTurn),
  cardPlayed: () => effect(voices.cardPlayed),
  cardDealt: () => effect(voices.cardDealt),
  trickWon: (mine: boolean) =>
    effect((bus, now) => voices.trickWon(bus, now, mine)),
  leadTaken: (mine: boolean) =>
    effect((bus, now) => voices.leadTaken(bus, now, mine)),
  roundOver: () => effect(voices.roundOver),
  gameOver: (won: boolean) =>
    effect((bus, now) => voices.gameOver(bus, now, won)),
  toggleOn: () => effect(voices.toggleOn),
  reaction: () =>
    effect((bus, now) => voices.tock(bus, { at: now, freq: 980, volume: 0.1 })),
};

let player: HTMLAudioElement | null = null;
let current: Track | null = null;
let active: { playlist: Playlist; skin: Skin } | null = null;

function musicPlayer(): HTMLAudioElement | null {
  if (player) return player;
  const ctx = audio();
  if (!ctx || !musicBus) return null;
  player = new Audio();
  player.addEventListener("ended", skipTrack);
  ctx.createMediaElementSource(player).connect(musicBus);
  return player;
}

// play() is rejected until a user gesture; the gesture listener above retries it.
function playMusic() {
  if (active && player && !document.hidden) void player.play().catch(() => {});
}

function load(track: Track) {
  current = track;
  musicPlayer()!.src = `${import.meta.env.BASE_URL}music/${track.file}`;
  playMusic();
}

document.addEventListener("visibilitychange", () => {
  if (document.hidden) player?.pause();
  else playMusic();
});

export function startMusic(playlist: Playlist, skin: Skin) {
  if (!musicPlayer()) return;
  active = { playlist, skin };
  if (inPlaylist(current, playlist, skin)) playMusic();
  else load(nextTrack(playlist, skin, current));
}

export function skipTrack() {
  if (active) load(nextTrack(active.playlist, active.skin, current));
}

export function stopMusic() {
  active = null;
  player?.pause();
}
