import { soundSettings } from "./settings";
import { sfxFile, type Sfx } from "./sfx";
import { nextTrack, type Playlist, type Track } from "./tracks";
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

const buffers = new Map<string, Promise<AudioBuffer | null>>();

function decoded(ctx: BaseAudioContext, file: string) {
  let buffer = buffers.get(file);
  if (!buffer) {
    buffer = fetch(`${import.meta.env.BASE_URL}sfx/${file}`)
      .then((response) => response.arrayBuffer())
      .then((data) => ctx.decodeAudioData(data))
      .catch(() => null);
    buffers.set(file, buffer);
  }
  return buffer;
}

function sample(name: Sfx, volume = 1) {
  effect((bus) => {
    void decoded(bus.context, sfxFile(name)).then((buffer) => {
      if (!buffer) return;
      const source = bus.context.createBufferSource();
      source.buffer = buffer;
      const gain = bus.context.createGain();
      gain.gain.value = volume;
      source.connect(gain).connect(bus);
      source.start();
    });
  });
}

export const sounds = {
  yourTurn: () => effect(voices.yourTurn),
  cardPlayed: () => sample("place"),
  cardDealt: () => sample("slide", 0.7),
  trickWon: (mine: boolean) => sample(mine ? "stack" : "shove"),
  leadTaken: (mine: boolean) =>
    effect((bus, now) => voices.leadTaken(bus, now, mine)),
  roundOver: () => effect(voices.roundOver),
  gameOver: (won: boolean) =>
    effect((bus, now) => voices.gameOver(bus, now, won)),
  toggleOn: () => sample("handle"),
  reaction: () => sample("chip"),
};

let player: HTMLAudioElement | null = null;
let current: Track | null = null;
let active: Playlist | null = null;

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

export function startMusic(playlist: Playlist) {
  if (!musicPlayer()) return;
  active = playlist;
  if (current?.playlist === playlist) playMusic();
  else load(nextTrack(playlist, current));
}

export function skipTrack() {
  if (active) load(nextTrack(active, current));
}

export function stopMusic() {
  active = null;
  player?.pause();
}
