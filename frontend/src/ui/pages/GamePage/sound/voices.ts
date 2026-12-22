const noiseBuffers = new WeakMap<BaseAudioContext, AudioBuffer>();

function noiseFor(ctx: BaseAudioContext): AudioBuffer {
  const cached = noiseBuffers.get(ctx);
  if (cached) return cached;
  const buffer = ctx.createBuffer(1, ctx.sampleRate * 2, ctx.sampleRate);
  const data = buffer.getChannelData(0);
  for (let i = 0; i < data.length; i++) data[i] = Math.random() * 2 - 1;
  noiseBuffers.set(ctx, buffer);
  return buffer;
}

function hz(midi: number): number {
  return 440 * 2 ** ((midi - 69) / 12);
}

function jitter(amount: number): number {
  return 1 + (Math.random() - 0.5) * amount;
}

function envelope(
  param: AudioParam,
  at: number,
  attack: number,
  peak: number,
  release: number,
) {
  param.setValueAtTime(0, at);
  param.linearRampToValueAtTime(peak, at + attack);
  param.exponentialRampToValueAtTime(0.0001, at + attack + release);
  param.linearRampToValueAtTime(0, at + attack + release + 0.02);
}

interface Partial {
  ratio: number;
  level: number;
  decay: number;
  type?: OscillatorType;
  detune?: number;
}

function partials(
  dest: AudioNode,
  {
    freq,
    at,
    volume,
    attack,
    parts,
    wobble,
  }: {
    freq: number;
    at: number;
    volume: number;
    attack: number;
    parts: Partial[];
    wobble?: AudioNode;
  },
) {
  const ctx = dest.context;
  for (const part of parts) {
    const osc = ctx.createOscillator();
    osc.type = part.type ?? "sine";
    osc.frequency.value = freq * part.ratio;
    osc.detune.value = part.detune ?? 0;
    if (wobble) {
      wobble.connect(osc.detune);
      osc.onended = () => wobble.disconnect(osc.detune);
    }
    const gain = ctx.createGain();
    envelope(gain.gain, at, attack, volume * part.level, part.decay);
    osc.connect(gain).connect(dest);
    osc.start(at);
    osc.stop(at + attack + part.decay + 0.05);
  }
}

function noise(
  dest: AudioNode,
  {
    at,
    attack,
    peak,
    release,
    filter = "bandpass",
    from,
    to,
    q = 1,
  }: {
    at: number;
    attack: number;
    peak: number;
    release: number;
    filter?: BiquadFilterType;
    from: number;
    to: number;
    q?: number;
  },
) {
  const ctx = dest.context;
  const buffer = noiseFor(ctx);
  const source = ctx.createBufferSource();
  source.buffer = buffer;
  const shape = ctx.createBiquadFilter();
  shape.type = filter;
  shape.Q.value = q;
  shape.frequency.setValueAtTime(from, at);
  shape.frequency.exponentialRampToValueAtTime(to, at + attack + release);
  const gain = ctx.createGain();
  envelope(gain.gain, at, attack, peak, release);
  source.connect(shape).connect(gain).connect(dest);
  const length = attack + release + 0.05;
  source.start(at, Math.random() * (buffer.duration - length));
  source.stop(at + length);
}

export function keys(
  dest: AudioNode,
  {
    midi,
    at,
    length,
    volume,
    wobble,
  }: {
    midi: number;
    at: number;
    length: number;
    volume: number;
    wobble?: AudioNode;
  },
) {
  partials(dest, {
    freq: hz(midi),
    at,
    volume,
    attack: 0.006,
    wobble,
    parts: [
      { ratio: 1, level: 1, decay: length },
      {
        ratio: 1,
        level: 0.25,
        decay: length * 0.8,
        type: "triangle",
        detune: 6,
      },
      { ratio: 2, level: 0.16, decay: Math.min(length, 0.5) },
      { ratio: 3, level: 0.04, decay: 0.12 },
    ],
  });
}

export function bass(
  dest: AudioNode,
  {
    midi,
    at,
    length,
    volume,
    wobble,
  }: {
    midi: number;
    at: number;
    length: number;
    volume: number;
    wobble?: AudioNode;
  },
) {
  const ctx = dest.context;
  const body = ctx.createBiquadFilter();
  body.type = "lowpass";
  body.frequency.value = 700;
  body.Q.value = 0.4;
  body.connect(dest);
  partials(body, {
    freq: hz(midi),
    at,
    volume,
    attack: 0.012,
    wobble,
    parts: [
      { ratio: 1, level: 1, decay: length, type: "triangle" },
      { ratio: 1, level: 0.5, decay: length },
      { ratio: 2, level: 0.2, decay: 0.09 },
    ],
  });
}

export function bell(
  dest: AudioNode,
  { midi, at, volume }: { midi: number; at: number; volume: number },
) {
  partials(dest, {
    freq: hz(midi),
    at,
    volume,
    attack: 0.004,
    parts: [
      { ratio: 1, level: 1, decay: 2.4 },
      { ratio: 2, level: 0.42, decay: 1.6 },
      { ratio: 3.01, level: 0.2, decay: 0.9 },
      { ratio: 4.16, level: 0.1, decay: 0.5 },
      { ratio: 5.43, level: 0.05, decay: 0.3 },
    ],
  });
}

export function tock(
  dest: AudioNode,
  { at, freq, volume }: { at: number; freq: number; volume: number },
) {
  const ctx = dest.context;
  const osc = ctx.createOscillator();
  osc.frequency.setValueAtTime(freq * 2.2, at);
  osc.frequency.exponentialRampToValueAtTime(freq, at + 0.025);
  const gain = ctx.createGain();
  envelope(gain.gain, at, 0.002, volume, 0.16);
  osc.connect(gain).connect(dest);
  osc.start(at);
  osc.stop(at + 0.25);
  partials(dest, {
    freq: freq * 2.71,
    at,
    volume: volume * 0.3,
    attack: 0.002,
    parts: [{ ratio: 1, level: 1, decay: 0.05 }],
  });
  noise(dest, {
    at,
    attack: 0.001,
    peak: volume * 0.35,
    release: 0.025,
    from: 1900,
    to: 1500,
    q: 2,
  });
}

export function brush(
  dest: AudioNode,
  { at, volume, length }: { at: number; volume: number; length: number },
) {
  noise(dest, {
    at,
    attack: 0.012,
    peak: volume,
    release: length,
    from: 5200,
    to: 3800,
    q: 0.7,
  });
}

export function cardPlayed(dest: AudioNode, at: number) {
  const j = jitter(0.16);
  noise(dest, {
    at,
    attack: 0.008,
    peak: 0.2,
    release: 0.09,
    from: 3400 * j,
    to: 1500 * j,
    q: 0.9,
  });
  noise(dest, {
    at: at + 0.055,
    attack: 0.001,
    peak: 0.22,
    release: 0.03,
    from: 2400 * j,
    to: 2000 * j,
    q: 1.4,
  });
  tock(dest, { at: at + 0.055, freq: 150 * j, volume: 0.32 });
}

export function cardDealt(dest: AudioNode, at: number) {
  const j = jitter(0.2);
  noise(dest, {
    at,
    attack: 0.004,
    peak: 0.11,
    release: 0.05,
    from: 4200 * j,
    to: 2600 * j,
    q: 0.8,
  });
  tock(dest, { at: at + 0.03, freq: 190 * j, volume: 0.1 });
}

export function trickWon(dest: AudioNode, at: number, mine: boolean) {
  for (let i = 0; i < 3; i++) {
    const j = jitter(0.2);
    noise(dest, {
      at: at + i * 0.06,
      attack: 0.09,
      peak: 0.12,
      release: 0.3,
      from: 700 * j,
      to: 2000 * j,
      q: 0.6,
    });
  }
  tock(dest, { at: at + 0.42, freq: 120, volume: 0.22 });
  tock(dest, { at: at + 0.5, freq: 110, volume: 0.14 });
  if (!mine) return;
  [72, 76, 79].forEach((midi, i) =>
    keys(dest, { midi, at: at + 0.5 + i * 0.09, length: 1.2, volume: 0.09 }),
  );
  keys(dest, { midi: 84, at: at + 0.77, length: 1.6, volume: 0.07 });
}

export function leadTaken(dest: AudioNode, at: number, mine: boolean) {
  if (mine) {
    keys(dest, { midi: 79, at: at + 0.08, length: 0.6, volume: 0.07 });
    keys(dest, { midi: 84, at: at + 0.18, length: 0.9, volume: 0.07 });
    return;
  }
  tock(dest, { at: at + 0.1, freq: 200, volume: 0.1 });
  keys(dest, { midi: 69, at: at + 0.1, length: 0.5, volume: 0.05 });
}

export function yourTurn(dest: AudioNode, at: number) {
  tock(dest, { at, freq: 190, volume: 0.3 });
  tock(dest, { at: at + 0.16, freq: 175, volume: 0.26 });
  keys(dest, { midi: 76, at: at + 0.3, length: 0.9, volume: 0.06 });
}

export function roundOver(dest: AudioNode, at: number) {
  [72, 79, 84].forEach((midi, i) =>
    bell(dest, { midi, at: at + i * 0.18, volume: 0.12 }),
  );
}

export function gameOver(dest: AudioNode, at: number, won: boolean) {
  const line = won ? [60, 64, 67, 72] : [69, 67, 64, 62];
  const gap = won ? 0.2 : 0.26;
  line.forEach((midi, i) =>
    keys(dest, {
      midi,
      at: at + i * gap,
      length: 0.9,
      volume: won ? 0.08 : 0.07,
    }),
  );
  const chordAt = at + line.length * gap + 0.05;
  const chord = won ? [60, 64, 67, 71, 74] : [57, 60, 64, 71];
  chord.forEach((midi) =>
    keys(dest, { midi, at: chordAt, length: 2.6, volume: 0.055 }),
  );
  bass(dest, { midi: won ? 36 : 45, at: chordAt, length: 2.2, volume: 0.22 });
  if (won) bell(dest, { midi: 84, at: chordAt, volume: 0.08 });
}

export function toggleOn(dest: AudioNode, at: number) {
  tock(dest, { at, freq: 220, volume: 0.12 });
  keys(dest, { midi: 79, at: at + 0.02, length: 0.35, volume: 0.06 });
}
