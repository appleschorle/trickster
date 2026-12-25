import { bass, brush, keys } from "./voices";

const BEAT = 60 / 72;
const SWUNG = 2 / 3;
export const BAR_SECONDS = 4 * BEAT;

interface Bar {
  root: number;
  chord: number[];
  melody: [beat: number, midi: number, beats: number][];
}

const BARS: Bar[] = [
  {
    root: 38,
    chord: [53, 57, 60, 64],
    melody: [
      [0, 69, 1.5],
      [1 + SWUNG, 72, 1 / 3],
      [2, 74, 2],
    ],
  },
  {
    root: 43,
    chord: [53, 57, 59, 64],
    melody: [
      [1 + SWUNG, 71, 1 / 3],
      [2, 72, 1],
      [3, 71, 1],
    ],
  },
  { root: 36, chord: [52, 55, 59, 62], melody: [[0, 67, 3]] },
  { root: 45, chord: [55, 59, 60, 64], melody: [] },
  {
    root: 41,
    chord: [52, 57, 60, 64],
    melody: [
      [0, 69, 1],
      [1, 72, SWUNG],
      [1 + SWUNG, 76, 2 + 1 / 3],
    ],
  },
  {
    root: 40,
    chord: [55, 59, 62, 64],
    melody: [
      [1 + SWUNG, 74, 1 / 3],
      [2, 71, 2],
    ],
  },
  {
    root: 38,
    chord: [53, 57, 60, 64],
    melody: [
      [0, 72, 1],
      [1, 69, 1],
      [2, 65, 2],
    ],
  },
  { root: 43, chord: [53, 57, 60, 64], melody: [] },
];

export function scheduleBar(
  dest: AudioNode,
  index: number,
  at: number,
  wobble: AudioNode,
) {
  const bar = BARS[index % BARS.length];
  const next = BARS[(index + 1) % BARS.length];
  const beat = (n: number) => at + n * BEAT;

  for (const midi of bar.chord) {
    keys(dest, {
      midi,
      at: beat(0),
      length: BEAT * 1.8,
      volume: 0.045,
      wobble,
    });
    keys(dest, {
      midi,
      at: beat(1 + SWUNG),
      length: BEAT * 0.7,
      volume: 0.028,
      wobble,
    });
    if (index % 2 === 1)
      keys(dest, {
        midi,
        at: beat(3 + SWUNG),
        length: BEAT * 0.5,
        volume: 0.022,
        wobble,
      });
  }

  const approach = next.root + (next.root > bar.root ? -1 : 1);
  bass(dest, {
    midi: bar.root,
    at: beat(0),
    length: BEAT * 1.9,
    volume: 0.2,
    wobble,
  });
  bass(dest, {
    midi: bar.root + 7,
    at: beat(2),
    length: BEAT * 1.4,
    volume: 0.17,
    wobble,
  });
  bass(dest, {
    midi: approach,
    at: beat(3),
    length: BEAT * 0.9,
    volume: 0.15,
    wobble,
  });

  for (let n = 0; n < 4; n++) {
    if (n % 2 === 1) brush(dest, { at: beat(n), volume: 0.02, length: 0.14 });
    brush(dest, { at: beat(n + SWUNG), volume: 0.008, length: 0.08 });
  }

  for (const [start, midi, beats] of bar.melody) {
    keys(dest, {
      midi,
      at: beat(start),
      length: beats * BEAT,
      volume: 0.05,
      wobble,
    });
  }
}

function softClip(amount: number): Float32Array<ArrayBuffer> {
  const curve = new Float32Array(1024);
  for (let i = 0; i < curve.length; i++) {
    const x = (i / (curve.length - 1)) * 2 - 1;
    curve[i] = Math.tanh(x * amount) / Math.tanh(amount);
  }
  return curve;
}

export function createTape(dest: AudioNode) {
  const ctx = dest.context;
  const input = ctx.createGain();
  const tone = ctx.createBiquadFilter();
  tone.type = "lowpass";
  tone.frequency.value = 2600;
  tone.Q.value = 0.3;
  const warmth = ctx.createWaveShaper();
  warmth.curve = softClip(1.6);
  warmth.oversample = "2x";
  input.connect(tone).connect(warmth).connect(dest);
  const lfo = ctx.createOscillator();
  lfo.frequency.value = 0.45;
  const wobble = ctx.createGain();
  wobble.gain.value = 4;
  lfo.connect(wobble);
  lfo.start();
  return {
    input,
    wobble,
    close: () => {
      lfo.stop();
      lfo.disconnect();
      input.disconnect();
      warmth.disconnect();
    },
  };
}
