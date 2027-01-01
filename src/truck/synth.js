import { recipes as his, air, level, make, pitch, rate, read, ring, wave } from '../clown/synth.js'
import { clownHunt } from '../config.js'
import { sound } from '../guide/babble.js'
import { guide } from '../guide/settings.js'
import { createRandom } from '../world/random.js'
import { truck } from './settings.js'

// Every sound of the truck, made from plain numbers like the clown's own.
export { rate }
const { abs, cos, exp, floor, max, min, PI, round, sin, tanh } = Math
const tau = 2 * PI
const each = (count, sound) => Array.from({ length: count }, (_, i) => () => sound(i + 1))

const { synth } = clownHunt
function breathing(parts) {
  const random = createRandom(synth.seed)
  const [start, duration] = parts.at(-1)
  const out = make(start + duration)
  for (const [at, length, from, to] of parts) {
    air(out, at, length, 1, u => from + u * (to - from), synth.resonance, u => sin(PI * u), random)
  }
  return level(out, synth.peak)
}

export const recipes = {
  giggle: () => level(sound('giggle', synth.giggle, guide.voice.moods.laugh, synth.seed), synth.peak),
  click() {
    const { length, gap, high, low, decay } = synth.click
    const out = make(length)
    ring(out, 0, high, 1, decay)
    ring(out, gap, low, 1, decay)
    return level(out, synth.peak)
  },
  boot: his.thud, scream: his.scream,
  breath: () => breathing(synth.breath),
  sniff: () => breathing(synth.sniff),
  heartbeat() {
    const out = make(synth.pulse)
    for (const [at, hz, gain] of synth.beats) ring(out, at, hz, gain, synth.decay)
    return level(out, synth.peak)
  },
  tune: pause => tune(pause),
  note: () => note(),
  engine: () => engine(),
  brake: () => brake(),
  beep: () => beep(),
  horn: each(2, horn),
  knock: each(4, knock),
  bang: each(2, bang),
  burst: () => burst(),
  slam: each(2, slam),
  creak: each(2, creak),
  clang: each(6, clang),
  punch: each(3, punch),
  smash: each(3, smash),
  tink: each(4, tink),
  blowout: () => blowout(),
  flap: each(3, flap),
  splat: each(2, splat),
  cork: () => cork(),
  strain: each(2, strain),
  land: each(2, land),
  hiss: () => hiss(),
  squeak: his.squeak, squeal: his.squeal, ratchet: his.ratchet, pop: his.pop, whoosh: his.whoosh,
}

// The end of a loop rings on into its start.
function looped(out, seconds) {
  const loop = make(seconds)
  out.forEach((s, i) => { loop[i % loop.length] += s })
  return loop
}
// Through the small tin horn on the roof: no bass, no sparkle, and too loud
// for it.
function tinny(out, drive = 1.6) {
  let low = 0, a = 0, b = 0
  const up = 1 - exp(-tau * 330 / rate), down = 1 - exp(-tau * 4300 / rate)
  for (let i = 0; i < out.length; i++) {
    low += up * (out[i] - low)
    a += down * (tanh((out[i] - low) * drive) - a)
    b += down * (a - b)
    out[i] = b
  }
  return out
}

// One steel tine, struck: a clear note, a glassy one far above it, and the
// tick of the pin. It has a twin that is a hair off, so the two of them beat.
function tine(out, at, f, amount, random, decay = 0.95) {
  ring(out, at, f, amount * 0.62, decay, 0.0012)
  ring(out, at, f * 1.0043, amount * 0.42, decay * 0.8, 0.0012)
  ring(out, at, f * 2.003, amount * 0.17, decay * 0.4)
  ring(out, at, f * 4.07, amount * 0.16, decay * 0.13)
  ring(out, at, f * 6.27, amount * 0.09, decay * 0.05)
  air(out, at, 0.008, amount * 0.3, () => 3600, 1.2, u => (1 - u) ** 2, random)
}

// The guide's tune on the truck's chime, an octave up, slowly. Every tine has
// its own idea of its note, and one of them has snapped off.
const chords = [['E3', 'B3', 'G4'], ['C3', 'G3', 'E4'], ['G3', 'D4', 'B4'], ['D3', 'A3', 'C4'], ['G3', 'D4', 'B4'], ['C3', 'G3', 'C4'], ['D3', 'A3', 'F#4'], ['G3', 'D4', 'B3']]
const broken = 'F#4'
export async function tune(pause = async () => {}) {
  const { beat, off, rests } = truck.tune, { phrases } = guide.tune, random = createRandom(86)
  const beats = phrases.flat().reduce((sum, [, n]) => sum + n, 0) + rests, seconds = beats * beat, out = make(seconds + 6)
  const wrong = {}
  // As far off as it can be, one way or the other, but never by luck in tune.
  const tuned = name => pitch(name) * 2 ** ((wrong[name] ??= (random() < 0.5 ? -1 : 1) * off * (0.35 + 0.65 * random())) / 12)
  let at = 0
  for (const phrase of phrases) {
    for (const [name, n] of phrase) {
      const late = at * beat + 0.03 * random()
      if (name === broken) {
        ring(out, late, 640, 0.3, 0.02)
        ring(out, late, 1730, 0.2, 0.012)
      } else if (name) tine(out, late, 2 * tuned(name), 0.8 + 0.2 * random(), random)
      at += n
    }
    await pause()
  }
  for (const [i, chord] of chords.entries()) {
    chord.forEach((name, k) => name !== broken && tine(out, (i * 4 + k * 1.5) * beat + 0.04 * random(), tuned(name), 0.3 - 0.05 * k, random, 0.7))
    await pause()
  }
  // What turns it: a cog, twice a beat.
  for (let i = 0; i < beats * 2; i++) {
    const t = i * beat / 2
    ring(out, t, 2300 + 200 * (i % 3), 0.05, 0.006)
    ring(out, t, 870, 0.045, 0.012)
  }
  return level(tinny(looped(out, seconds)), 0.62)
}
// One note of it by itself, G, to play at any pitch.
export function note() {
  const out = make(3.2)
  tine(out, 0, 2 * pitch('G4'), 1, createRandom(5), 0.85)
  return level(tinny(out), 0.6)
}

// An old engine that never quite catches: strong, weak, weak, and jars
// rattling on a shelf.
export function engine() {
  const random = createRandom(204), count = 18, every = 1 / 9.5, seconds = count * every, out = make(seconds + 0.6)
  for (let i = 0; i < count; i++) {
    const at = i * every + 0.012 * random(), strong = [1, 0.55, 0.72][i % 3] * (0.85 + 0.3 * random())
    ring(out, at, 47, 1.1 * strong, 0.05, 0.004)
    ring(out, at, 78, 0.8 * strong, 0.035, 0.003)
    ring(out, at, 151, 0.35 * strong, 0.02)
    air(out, at, 0.07, 0.9 * strong, u => 340 - 160 * u, 1, u => (1 - u) ** 2, random)
    if (random() < 0.45) ring(out, at + 0.03 * random(), 1900 + 1500 * random(), 0.05, 0.012)
    if (random() < 0.3) ring(out, at + 0.02, 640 + 90 * random(), 0.07, 0.03)
  }
  return level(looped(out, seconds), 0.6)
}

// Dry brakes: two howls that rub against each other.
export function brake() {
  const random = createRandom(31), out = make(1.25)
  let a = 0, b = 0
  for (let n = 0; n < out.length; n++) {
    const u = n / out.length, t = n / rate
    a += (2050 - 260 * u + 30 * sin(tau * 5 * t)) / rate
    b += (2110 - 330 * u) / rate
    out[n] = (sin(tau * a) + 0.8 * sin(tau * b) + 0.3 * sin(tau * 2 * a)) * (0.6 + 0.4 * sin(tau * 63 * t)) * min(1, u * 9) * (1 - u) ** 0.8
  }
  air(out, 0, 1.2, 0.8, u => 1500 - 700 * u, 1.4, u => min(1, u * 8) * (1 - u), random)
  return level(out, 0.5)
}

// It is backing up, and its batteries are nearly flat.
export function beep() {
  const out = make(0.5), table = wave([1, 0.05, 0.42, 0.04, 0.2, 0.02, 0.1])
  let phase = 0
  for (let n = 0; n < out.length; n++) {
    const t = n / rate, u = t / 0.5
    phase += (985 - 95 * u ** 2 + 9 * sin(tau * 11 * t)) / rate
    out[n] = read(table, phase) * min(1, t * 160) * min(1, (0.47 - t) * 60) * (t < 0.47)
  }
  return level(tinny(out, 1.2), 0.5)
}

// A rubber bulb and two brass reeds: out, and a gasp as it fills again.
export function horn(seed = 1) {
  const out = make(0.95), table = wave([1, 0.95, 0.85, 0.72, 0.66, 0.5, 0.44, 0.33, 0.26, 0.2, 0.14, 0.1]), base = seed === 1 ? 262 : 247
  const phases = [0, 0.3]
  for (const [from, long, low, loud] of [[0.01, 0.42, 1, 1], [0.55, 0.26, 1.31, 0.34]]) for (let n = 0; n < long * rate; n++) {
    const u = n / (long * rate), t = n / rate
    const bend = low * (0.9 + 0.1 * min(1, u * 9) - 0.13 * max(0, u - 0.72) / 0.28 + 0.006 * sin(tau * 27 * t))
    const loudness = loud * min(1, u * 24) * min(1, (1 - u) * 7)
    phases.forEach((_, i) => {
      phases[i] += base * [1, 1.262][i] * bend / rate
      out[round(from * rate) + n] += read(table, phases[i]) * loudness * [0.6, 0.45][i]
    })
  }
  return level(tinny(out, 2), 0.7)
}

// Something moves about in there: a hollow tin box, and what stands in it.
export function knock(seed = 1) {
  const random = createRandom(seed * 71), out = make(0.8), k = 0.9 + 0.22 * random()
  for (const [f, a, d] of [[71, 1.3, 0.1], [118, 1, 0.12], [193, 0.6, 0.08], [331, 0.3, 0.06], [577, 0.13, 0.05]]) ring(out, 0, f * k, a, d, 0.002)
  air(out, 0, 0.06, 1, () => 300, 0.9, u => (1 - u) ** 2, random)
  for (let i = 0; i < 9; i++) ring(out, 0.03 + 0.3 * random() ** 1.5, 1700 + 2600 * random(), 0.12 * random(), 0.01 + 0.02 * random())
  return level(out, 0.8)
}
// His hand on the outside of the door.
export function bang(seed = 1) {
  const random = createRandom(seed * 37), out = make(0.7), k = seed === 1 ? 1 : 0.94
  for (const [f, a, d] of [[93, 1.2, 0.09], [161, 1, 0.14], [274, 0.8, 0.13], [498, 0.5, 0.1], [861, 0.3, 0.07], [1490, 0.16, 0.05]]) ring(out, 0, f * k, a, d)
  air(out, 0, 0.03, 1.6, () => 1150, 0.8, u => (1 - u) ** 2, random)
  return level(out, 0.86)
}

// Both back doors at once: the latch, the air, and tin against tin.
export function burst() {
  const random = createRandom(666), out = make(2.2)
  ring(out, 0, 1900, 0.8, 0.012)
  ring(out, 0, 830, 0.9, 0.02)
  air(out, 0, 0.02, 1.8, () => 2600, 0.8, u => (1 - u) ** 2, random)
  air(out, 0.02, 0.24, 0.9, u => 300 + 900 * u, 0.9, u => sin(PI * u) ** 1.5, random)
  for (const [at, k] of [[0.2, 1], [0.262, 1.13]]) {
    for (const [f, a, d] of [[52, 1.6, 0.2], [87, 1.3, 0.26], [149, 1, 0.3], [246, 0.7, 0.27], [433, 0.5, 0.22], [790, 0.3, 0.18], [1380, 0.16, 0.12]]) ring(out, at, f * k, a, d, 0.0015)
    air(out, at, 0.08, 1.7, u => 1300 - 700 * u, 0.7, u => (1 - u) ** 2, random)
  }
  for (let i = 0; i < 16; i++) ring(out, 0.24 + 0.6 * random() ** 1.6, 500 + 1900 * random(), 0.24 * random(), 0.02 + 0.05 * random())
  // Cold air rolls out.
  air(out, 0.25, 1.8, 0.35, u => 900 - 500 * u, 0.6, u => sin(PI * min(1, u * 4) / 2) * (1 - u) ** 2, random)
  return level(out, 0.92)
}
export function slam(seed = 1) {
  const random = createRandom(seed * 91), out = make(0.8), k = seed === 1 ? 1 : 1.12
  for (const [f, a, d] of [[63, 1.5, 0.09], [104, 1.2, 0.13], [177, 0.9, 0.12], [322, 0.5, 0.1], [610, 0.3, 0.07]]) ring(out, 0, f * k, a, d, 0.0015)
  air(out, 0, 0.05, 1.5, () => 800, 0.7, u => (1 - u) ** 2, random)
  ring(out, 0.055, 1650, 0.4, 0.014)
  ring(out, 0.055, 2900, 0.25, 0.01)
  return level(out, 0.86)
}
// A hinge, or an old spring: it sticks and lets go, over and over.
export function creak(seed = 1) {
  const random = createRandom(seed * 13), out = make(1.1)
  for (let at = 0.01, f = 380 + 90 * seed; at < 0.85;) {
    const u = at / 0.85
    ring(out, at, f * (1 + 0.5 * sin(PI * u)), 0.5 * sin(PI * u) ** 0.7, 0.012)
    ring(out, at, 2.41 * f * (1 + 0.45 * sin(PI * u)), 0.3 * sin(PI * u), 0.007)
    at += (0.017 - 0.009 * sin(PI * u)) * (0.75 + 0.5 * random())
  }
  return level(out, 0.5)
}

// A bullet through thin tin: a tick, a clang, and the panel under it.
export function clang(seed = 1) {
  const random = createRandom(seed * 101), out = make(0.6), base = 540 + 120 * seed * (0.8 + 0.4 * random())
  air(out, 0, 0.007, 1.6, () => 3500, 1, u => 1 - u, random)
  ring(out, 0, 172 + 24 * random(), 1, 0.045)
  for (const [k, a, d] of [[1, 0.6, 0.11], [1.58, 0.55, 0.13], [2.27, 0.5, 0.09], [3.36, 0.42, 0.07], [4.71, 0.3, 0.05], [6.4, 0.2, 0.035]]) ring(out, 0, base * k * (0.97 + 0.06 * random()), a * (0.6 + 0.8 * random()), d)
  return level(out, 0.72)
}
// A fist or a can on it.
export function punch(seed = 1) {
  const random = createRandom(seed * 19), out = make(0.45), k = 0.92 + 0.08 * seed
  for (const [f, a, d] of [[88, 1.3, 0.06], [153, 1, 0.08], [262, 0.6, 0.07], [471, 0.35, 0.05], [905, 0.15, 0.03]]) ring(out, 0, f * k, a, d, 0.0015)
  air(out, 0, 0.03, 1.1, () => 620, 0.9, u => (1 - u) ** 2, random)
  return level(out, 0.8)
}
// A headlamp, and what falls out of it.
export function smash(seed = 1) {
  const random = createRandom(seed * 47), out = make(1.1)
  ring(out, 0, 210, 0.8, 0.02)
  air(out, 0, 0.05, 1.5, () => 3600, 1, u => (1 - u) ** 1.6, random)
  for (let i = 0; i < 26; i++) ring(out, 0.05 * random() ** 1.6, 2100 + 5200 * random(), 0.6 * random(), 0.006 + 0.03 * random())
  for (let i = 0; i < 20; i++) ring(out, 0.14 + 0.75 * random() ** 1.3, 2700 + 4600 * random(), 0.28 * random() ** 1.4, 0.008 + 0.03 * random())
  return level(out, 0.76)
}
// One little bulb.
export function tink(seed = 1) {
  const random = createRandom(seed * 23), out = make(0.5)
  ring(out, 0, 420 + 60 * seed, 0.5, 0.01)
  air(out, 0, 0.012, 1.2, () => 3700, 1, u => (1 - u) ** 2, random)
  for (let i = 0; i < 9; i++) ring(out, 0.004 + 0.3 * random() ** 2.2, 3300 + 4300 * random(), 0.5 * random(), 0.006 + 0.025 * random())
  return level(out, 0.6)
}

// A tire goes, and everything in it comes out.
export function blowout() {
  const random = createRandom(909), out = make(2.4)
  air(out, 0, 0.02, 3, () => 2400, 0.7, u => 1 - u, random)
  air(out, 0, 0.17, 2, u => 1300 - 1000 * u, 0.7, u => (1 - u) ** 2.4, random)
  ring(out, 0, 58, 1.8, 0.08, 0.001)
  ring(out, 0, 103, 1.1, 0.05)
  // The hole flutters.
  air(out, 0.08, 2.2, 1.1, u => 2700 - 1700 * u, 1.3, u => (1 - u) ** 1.7 * (0.62 + 0.38 * sin(tau * (31 - 17 * u) * u * 2.2)) * min(1, u * 14), random)
  return level(out, 0.92)
}
// A torn one slaps the road.
export function flap(seed = 1) {
  const random = createRandom(seed * 59), out = make(0.3)
  ring(out, 0, 84 + 9 * seed, 1.2, 0.03, 0.002)
  ring(out, 0, 190 + 20 * seed, 0.6, 0.02)
  air(out, 0, 0.055, 1.6, u => 760 - 380 * u, 1, u => (1 - u) ** 1.6, random)
  air(out, 0.075, 0.04, 0.6, () => 520, 1.1, u => (1 - u) ** 2, random)
  return level(out, 0.7)
}
// Icing.
export function splat(seed = 1) {
  const random = createRandom(seed * 67), out = make(0.5)
  air(out, 0, 0.2, 1.5, u => 520 + 420 * sin(u * 21 + seed), 1.7, u => (1 - u) ** 1.6 * (0.6 + 0.4 * sin(u * 47)), random)
  ring(out, 0, 96, 0.8, 0.03, 0.003)
  for (let i = 0; i < 6; i++) air(out, 0.09 + 0.3 * random(), 0.03, 0.5 * random(), () => 700 + 900 * random(), 2, u => (1 - u) ** 2, random)
  return level(out, 0.66)
}

// The last one comes unstuck.
export function cork() {
  const random = createRandom(12), out = make(0.8)
  let phase = 0
  for (let n = 0; n < 0.075 * rate; n++) {
    const u = n / (0.075 * rate)
    phase += (170 + 980 * u ** 1.6) / rate
    out[n] += sin(tau * phase) * 1.5 * min(1, u * 12) * (1 - u) ** 0.5
  }
  air(out, 0.05, 0.05, 2, () => 1700, 0.8, u => (1 - u) ** 2, random)
  ring(out, 0.05, 104, 1.2, 0.06)
  // And wobbles.
  phase = 0
  for (let n = 0; n < 0.6 * rate; n++) {
    const t = n / rate
    phase += (205 + 95 * sin(tau * 13 * t) * exp(-3 * t)) / rate
    out[round(0.09 * rate) + n] += 0.4 * sin(tau * phase) * exp(-6.5 * t)
  }
  return level(out, 0.9)
}
// Too much clown in too small a door.
export function strain(seed = 1) {
  const random = createRandom(seed * 83), out = make(0.75), table = wave([1, 0.75, 0.6, 0.42, 0.3, 0.2, 0.14, 0.08])
  let phase = 0, drift = 0
  for (let n = 0; n < out.length; n++) {
    const u = n / out.length, t = n / rate
    drift = 0.997 * drift + 0.012 * (random() - 0.5)
    phase += (210 + 60 * seed + 190 * u + 60 * sin(u * 17 + seed) + 160 * drift) / rate
    out[n] = read(table, phase) * (0.35 + 0.65 * (0.5 + 0.5 * sin(tau * (21 + 14 * u) * t)) ** 2) * sin(PI * u) ** 0.8
  }
  return level(out, 0.55)
}
// Two big shoes, from a height.
export function land(seed = 1) {
  const random = createRandom(seed * 29), out = make(0.4)
  for (const at of [0, 0.03]) {
    ring(out, at, 69 + 8 * seed, 1, 0.045, 0.003)
    air(out, at, 0.05, 1, () => 430, 0.9, u => (1 - u) ** 2, random)
  }
  return level(out, 0.7)
}
// Steam, from somewhere under the hood.
export function hiss() {
  const random = createRandom(303), seconds = 2.5, out = make(seconds + 0.4)
  air(out, 0, seconds + 0.4, 1, u => 3300 + 500 * sin(tau * 3 * u), 0.8, u => min(1, u * 7, (1 - u) * 7) * (0.8 + 0.2 * sin(tau * 9 * u)), random)
  return level(looped(out, seconds), 0.4)
}
