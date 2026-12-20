import { soundSettings } from './settings'

let context: AudioContext | null = null
let effectsBus: GainNode | null = null
let musicBus: GainNode | null = null
let noise: AudioBuffer | null = null

function audio(): AudioContext | null {
  if (context) return context
  const Context = window.AudioContext ?? (window as typeof window & { webkitAudioContext?: typeof AudioContext }).webkitAudioContext
  if (!Context) return null
  context = new Context()
  const master = context.createDynamicsCompressor()
  master.connect(context.destination)
  effectsBus = context.createGain()
  effectsBus.gain.value = 0.5
  effectsBus.connect(master)
  musicBus = context.createGain()
  musicBus.gain.value = 0
  musicBus.connect(master)
  return context
}

// Browsers keep an AudioContext suspended until a user gesture, so resume on the first one.
function resumeOnGesture() {
  const resume = () => {
    void audio()?.resume()
    window.removeEventListener('pointerdown', resume)
    window.removeEventListener('keydown', resume)
  }
  window.addEventListener('pointerdown', resume)
  window.addEventListener('keydown', resume)
}
resumeOnGesture()

function note(midi: number): number {
  return 440 * 2 ** ((midi - 69) / 12)
}

function tone(
  bus: GainNode,
  { midi, at, length, type = 'sine', volume = 0.3, attack = 0.01 }: {
    midi: number
    at: number
    length: number
    type?: OscillatorType
    volume?: number
    attack?: number
  },
) {
  const ctx = bus.context
  const osc = ctx.createOscillator()
  const gain = ctx.createGain()
  osc.type = type
  osc.frequency.value = note(midi)
  gain.gain.setValueAtTime(0, at)
  gain.gain.linearRampToValueAtTime(volume, at + attack)
  gain.gain.exponentialRampToValueAtTime(0.0001, at + length)
  osc.connect(gain).connect(bus)
  osc.start(at)
  osc.stop(at + length + 0.05)
}

function effect(play: (bus: GainNode, now: number) => void) {
  if (!soundSettings().effects) return
  const ctx = audio()
  if (!ctx || !effectsBus || ctx.state !== 'running') return
  play(effectsBus, ctx.currentTime + 0.01)
}

function swish(bus: GainNode, at: number) {
  const ctx = bus.context
  if (!noise) {
    noise = ctx.createBuffer(1, ctx.sampleRate * 0.3, ctx.sampleRate)
    const data = noise.getChannelData(0)
    for (let i = 0; i < data.length; i++) data[i] = Math.random() * 2 - 1
  }
  const source = ctx.createBufferSource()
  source.buffer = noise
  const filter = ctx.createBiquadFilter()
  filter.type = 'bandpass'
  filter.Q.value = 1.2
  filter.frequency.setValueAtTime(2600, at)
  filter.frequency.exponentialRampToValueAtTime(700, at + 0.14)
  const gain = ctx.createGain()
  gain.gain.setValueAtTime(0, at)
  gain.gain.linearRampToValueAtTime(0.35, at + 0.015)
  gain.gain.exponentialRampToValueAtTime(0.0001, at + 0.16)
  source.connect(filter).connect(gain).connect(bus)
  source.start(at)
  source.stop(at + 0.2)
}

export const sounds = {
  yourTurn: () =>
    effect((bus, now) => {
      tone(bus, { midi: 76, at: now, length: 0.35, type: 'triangle', volume: 0.22 })
      tone(bus, { midi: 81, at: now + 0.12, length: 0.5, type: 'triangle', volume: 0.22 })
    }),
  cardPlayed: () => effect((bus, now) => swish(bus, now)),
  trickWon: (mine: boolean) =>
    effect((bus, now) => {
      if (!mine) {
        tone(bus, { midi: 64, at: now, length: 0.3, type: 'sine', volume: 0.14 })
        return
      }
      ;[72, 76, 79, 84].forEach((midi, i) =>
        tone(bus, { midi, at: now + i * 0.07, length: 0.4, type: 'triangle', volume: 0.2 }),
      )
    }),
  leadTaken: (mine: boolean) =>
    effect((bus, now) => {
      const [low, high] = mine ? [79, 86] : [69, 74]
      tone(bus, { midi: low, at: now + 0.08, length: 0.18, type: 'triangle', volume: mine ? 0.18 : 0.1 })
      tone(bus, { midi: high, at: now + 0.16, length: 0.3, type: 'triangle', volume: mine ? 0.18 : 0.1 })
    }),
  roundOver: () =>
    effect((bus, now) => {
      ;[67, 72, 76].forEach((midi, i) => tone(bus, { midi, at: now + i * 0.14, length: 0.6, volume: 0.18 }))
    }),
  gameOver: (won: boolean) =>
    effect((bus, now) => {
      const line = won ? [72, 76, 79, 84, 88] : [76, 72, 69, 64]
      line.forEach((midi, i) =>
        tone(bus, { midi, at: now + i * 0.16, length: i === line.length - 1 ? 1.2 : 0.5, type: 'triangle', volume: 0.2 }),
      )
    }),
  toggleOn: () => effect((bus, now) => tone(bus, { midi: 79, at: now, length: 0.15, type: 'triangle', volume: 0.15 })),
}

const PROGRESSION = [
  [57, 60, 64, 69],
  [53, 57, 60, 65],
  [48, 55, 60, 64],
  [55, 59, 62, 67],
]
const BEAT = 60 / 84 / 2
const STEPS_PER_CHORD = 8
const ARPEGGIO = [0, 2, 1, 3, 2, 1, 3, 2]

let timer: number | null = null
let nextAt = 0
let step = 0

function scheduleMusic() {
  const ctx = context
  if (!ctx || !musicBus) return
  while (nextAt < ctx.currentTime + 0.4) {
    const chord = PROGRESSION[Math.floor(step / STEPS_PER_CHORD) % PROGRESSION.length]
    const inChord = step % STEPS_PER_CHORD
    if (inChord === 0) {
      for (const midi of chord) {
        tone(musicBus, { midi: midi - 12, at: nextAt, length: BEAT * STEPS_PER_CHORD, type: 'sine', volume: 0.07, attack: 0.6 })
      }
    }
    tone(musicBus, { midi: chord[ARPEGGIO[inChord]] + 12, at: nextAt, length: BEAT * 1.6, type: 'triangle', volume: 0.05 })
    nextAt += BEAT
    step += 1
  }
}

export function startMusic() {
  const ctx = audio()
  if (!ctx || !musicBus || timer !== null) return
  musicBus.gain.cancelScheduledValues(ctx.currentTime)
  musicBus.gain.setTargetAtTime(0.6, ctx.currentTime, 0.8)
  nextAt = ctx.currentTime + 0.1
  step = 0
  timer = window.setInterval(scheduleMusic, 100)
  scheduleMusic()
}

export function stopMusic() {
  if (timer === null || !context || !musicBus) return
  window.clearInterval(timer)
  timer = null
  musicBus.gain.cancelScheduledValues(context.currentTime)
  musicBus.gain.setTargetAtTime(0, context.currentTime, 0.3)
}
