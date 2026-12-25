import { soundSettings } from "./settings";
import { BAR_SECONDS, createTape, scheduleBar } from "./music";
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
  musicBus.connect(warmth);
  return context;
}

// Browsers keep an AudioContext suspended until a user gesture, so resume on the first one.
function resumeOnGesture() {
  const resume = () => {
    void audio()?.resume();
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

interface Session {
  tape: ReturnType<typeof createTape>;
  timer: number;
  nextAt: number;
  bar: number;
}

let session: Session | null = null;

function scheduleMusic(current: Session) {
  if (!context) return;
  while (current.nextAt < context.currentTime + 0.6) {
    scheduleBar(
      current.tape.input,
      current.bar,
      current.nextAt,
      current.tape.wobble,
    );
    current.nextAt += BAR_SECONDS;
    current.bar += 1;
  }
}

export function startMusic() {
  const ctx = audio();
  if (!ctx || !musicBus || session) return;
  const tape = createTape(musicBus);
  tape.input.gain.setValueAtTime(0, ctx.currentTime);
  tape.input.gain.setTargetAtTime(1, ctx.currentTime, 0.8);
  const current: Session = {
    tape,
    timer: 0,
    nextAt: ctx.currentTime + 0.1,
    bar: 0,
  };
  current.timer = window.setInterval(() => scheduleMusic(current), 100);
  session = current;
  scheduleMusic(current);
}

// Bars are scheduled seconds ahead, so each session gets its own tape chain; fading and closing it
// silences notes already queued without touching a session started right after.
export function stopMusic() {
  if (!session || !context) return;
  const { tape, timer } = session;
  session = null;
  window.clearInterval(timer);
  tape.input.gain.cancelScheduledValues(context.currentTime);
  tape.input.gain.setTargetAtTime(0, context.currentTime, 0.3);
  window.setTimeout(tape.close, 2500);
}
