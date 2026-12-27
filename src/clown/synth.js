import { escape } from '../config.js'
import { semitone } from '../guide/babble.js'
import { guide } from '../guide/settings.js'
import { createRandom } from '../world/random.js'
import { clown } from './settings.js'

// Every sound around the clown, made from plain numbers like the guide's
// babble, so there is nothing to download. Each returns its samples.
export const rate = 24000
const { abs, ceil, cos, exp, floor, max, min, PI, round, sin, sqrt } = Math
const tau = 2 * PI
export const make = seconds => new Float32Array(ceil(seconds * rate))
export const pitch = name => 440 * 2 ** (semitone(name) / 12)

// What the speaker plays, by name. A list has a few versions of the same sound.
export const recipes = {
  squeak: [1, 2, 3, 4, 5, 6].map(n => () => squeak(n)),
  toy: () => toy(),
  rubber: [3, 4, 5].map(n => () => rubber(n)),
  pop: () => pop(),
  crack: () => pop(true),
  awful: () => awful(),
  scream: () => scream(),
  squeal: [1, 2, 3, 4].map(n => () => squeal(n)),
  patter: () => patter(),
  birds: [5, 9].map(n => () => birds(n)),
  waltz: pause => waltz(pause),
  piano: pause => piano(pause),
  ratchet: () => ratchet(),
  whoosh: [1, 2].map(n => () => whoosh(n)),
  thud: () => thud(),
  chip: [1, 2, 3].map(n => () => chip(n)),
  tear: () => tear(),
}

// Bring a clip to this peak.
export function level(out, peak) {
  let top = 0
  for (const s of out) top = max(top, abs(s))
  const gain = top ? peak / top : 0
  for (let i = 0; i < out.length; i++) out[i] *= gain
  return out
}
// A struck thing: one decaying sine, fading in over a moment.
export function ring(out, at, f, amount, decay, soft = 0.0008) {
  const from = round(at * rate), w = tau * f / rate, d = exp(-1 / (decay * rate)), a = 2 * d * cos(w), b = d * d
  const rise = max(1, soft * rate), count = min(out.length - from, ceil(decay * rate * 7))
  let y1 = -amount * sin(w) / d, y2 = -amount * sin(2 * w) / b
  for (let n = 0; n < count; n++) {
    const y = a * y1 - b * y2
    y2 = y1
    y1 = y
    out[from + n] += n < rise ? y * n / rise : y
  }
}
// Noise through one resonance. shape(u) is its loudness from start to end and
// tone(u) its middle, in Hz.
export function air(out, at, seconds, amount, tone, sharp, shape, random) {
  const from = round(at * rate), count = min(out.length - from, round(seconds * rate))
  let low = 0, band = 0
  for (let n = 0; n < count; n++) {
    const u = n / count, f = 2 * sin(PI * min(0.24, tone(u) / rate))
    low += f * band
    band += f * (random() * 2 - 1 - low - band / sharp)
    out[from + n] += band * amount * shape(u)
  }
}
// One turn of a wave with these overtones, to play at any pitch.
export function wave(overtones) {
  const table = new Float32Array(2049)
  overtones.forEach((size, k) => { for (let i = 0; i <= 2048; i++) table[i] += size * sin(tau * (k + 1) * i / 2048) })
  return table
}
export const read = (table, phase) => {
  const p = (phase - floor(phase)) * 2048, i = p | 0
  return table[i] + (table[i + 1] - table[i]) * (p - i)
}

// A rubber shoe with a squeaker in it: pressed, and let go again.
export function squeak(seed = 1) {
  const random = createRandom(seed), out = make(0.52)
  const base = 640 + 150 * random(), table = wave([1, 0.62, 0.44, 0.3, 0.2, 0.13, 0.09, 0.05])
  let phase = 0, drift = 0
  for (const [at, seconds, from, to, amount] of [[0.02, 0.13 + 0.03 * random(), 0.7, 1.42, 1], [0.21 + 0.03 * random(), 0.19 + 0.04 * random(), 1.12, 0.6, 0.5]]) {
    const start = round(at * rate), count = round(seconds * rate)
    for (let n = 0; n < count; n++) {
      const u = n / count
      drift = 0.996 * drift + 0.02 * (random() - 0.5)
      phase += base * (from + (to - from) * sin(u * PI / 2) + drift) / rate
      // It chatters as it catches, then sings.
      const chatter = 1 - 0.55 * exp(-u * 9) * (0.5 + 0.5 * sin(tau * 118 * n / rate))
      out[start + n] += read(table, phase) * amount * chatter * min(1, u * 14) * min(1, (1 - u) * 7) * 0.5
    }
  }
  // The sole, soft and heavy.
  ring(out, 0, 74, 0.5, 0.035, 0.004)
  air(out, 0, 0.07, 0.5, () => 260, 1.1, u => (1 - u) ** 2, random)
  return level(out, 0.62)
}

// The toy in his back: a slow ratchet, a spring that hums, and now and then
// one bent tine of the waltz. It repeats without a gap.
export function toy() {
  const { clicks } = clown.key, count = 20, seconds = count / clicks, random = createRandom(311)
  const loop = make(seconds), out = make(seconds + 3)
  for (let i = 0; i < count; i++) {
    const at = i / clicks + 0.006 * (random() - 0.5), dull = i % 2 ? 0.84 : 1
    // The pawl runs over a few teeth, then drops.
    const teeth = i % 7 === 6 ? 9 : 5
    for (let k = 0; k < teeth; k++) ring(out, at + 0.1 + 0.03 * k + 0.0016 * k * k, 2100 + 160 * k, 0.05 + 0.012 * k, 0.005)
    for (const [f, a, d] of [[610, 0.36, 0.016], [1730, 0.5, 0.02], [2960, 0.34, 0.013], [4390, 0.2, 0.009], [6120, 0.1, 0.006]]) ring(out, at + 0.3, f * dull * (1 + 0.01 * random()), a, d)
    air(out, at + 0.3, 0.012, 0.8, () => 3300 * dull, 1.4, u => (1 - u) ** 2, random)
  }
  for (const [i, name] of [[2, 'A5'], [6, 'C6'], [10, 'E6'], [13, 'F6'], [17, 'E6']]) {
    const f = pitch(name) * (0.972 + 0.03 * random())
    ring(out, i / clicks + 0.3, f, 0.085, 0.75)
    ring(out, i / clicks + 0.3, f * 1.004, 0.06, 0.7)
    ring(out, i / clicks + 0.3, f * 2.76, 0.03, 0.12)
  }
  // What rings past the end goes back to the start.
  out.forEach((s, i) => { loop[i % loop.length] += s })
  for (let i = 0; i < loop.length; i++) {
    const t = i / rate
    loop[i] += 0.02 * sin(tau * round(62 * seconds) / seconds * t) * (0.6 + 0.4 * sin(tau * round(1.2 * seconds) / seconds * t))
  }
  return level(loop, 0.6)
}

// Fingers rubbing a balloon.
export function rubber(seed = 3) {
  const random = createRandom(seed), out = make(0.7)
  const table = wave([1, 0.7, 0.55, 0.35, 0.25, 0.2, 0.12])
  let phase = 0
  for (let n = 0; n < out.length; n++) {
    const t = n / rate, u = t / 0.7
    phase += (420 + 260 * sin(u * 5.2 + seed) + 90 * sin(t * 61)) / rate
    out[n] = read(table, phase) * (0.5 + 0.5 * sin(tau * 33 * t)) ** 2 * sin(PI * u) ** 1.5
  }
  return level(out, 0.4)
}

// The balloon. big also breaks the sky: ice cracking, over a low boom.
export function pop(big = false) {
  const random = createRandom(big ? 77 : 78), out = make(big ? 3.6 : 0.5)
  air(out, 0, 0.03, 2.4, () => 2600, 0.7, u => (1 - u) ** 3, random)
  air(out, 0.002, 0.16, 1.1, u => 1500 - 1100 * u, 0.9, u => (1 - u) ** 4, random)
  ring(out, 0, 118, 1.1, 0.03)
  if (big) {
    ring(out, 0.03, 41, 1.5, 0.55, 0.01)
    ring(out, 0.03, 57, 0.9, 0.4, 0.01)
    for (let i = 0; i < 95; i++) {
      const at = 0.05 + 2.6 * random() ** 1.9, size = 0.75 * (1 - at / 3.4) * random()
      ring(out, at, 380 + 3400 * random() ** 2, size, 0.004 + 0.02 * random())
      if (i % 5 === 0) air(out, at, 0.05, size, () => 900 + 2600 * random(), 2, u => (1 - u) ** 2, random)
    }
    air(out, 0.05, 3.2, 0.5, u => 520 - 380 * u, 0.7, u => (1 - u) ** 2.4, random)
  }
  return level(out, 0.86)
}

// In the dark: something heavy, once.
export function awful() {
  const random = createRandom(613), out = make(1.15)
  air(out, 0, 0.17, 0.9, u => 240 + 900 * u, 1.6, u => u ** 2, random)
  ring(out, 0.16, 47, 1.8, 0.15, 0.003)
  ring(out, 0.16, 81, 0.9, 0.07, 0.002)
  for (let i = 0; i < 46; i++) {
    const at = 0.16 + 0.24 * random() ** 1.7
    ring(out, at, 170 + 1500 * random() ** 2, 0.62 * random() * (1.2 - (at - 0.16) * 3), 0.005 + 0.014 * random())
  }
  // Wet, and then nothing.
  air(out, 0.2, 0.32, 1.1, u => 420 + 260 * sin(u * 26), 2.4, u => (0.5 + 0.5 * sin(u * 41)) * (1 - u) ** 1.4, random)
  air(out, 0.17, 0.09, 1.2, () => 1500, 0.8, u => (1 - u) ** 3, random)
  return level(out, 0.9)
}

// A tearing open vowel, with a lower growl breaking through the pitch.
function scream() {
  const random = createRandom(773), seconds = escape.scare.duration, out = make(seconds)
  const throat = wave([.8, 1, .65, .24, .38, .28, .12, .07])
  const envelope = u => min(1, u * 80, (1 - u) * 5)
  air(out, 0, seconds, .46, u => 1850 + 500 * sin(5 * u), 2, envelope, random)
  let phase = 0, rasp = 0
  for (let n = 0; n < out.length; n++) {
    const t = n / rate, u = t / seconds
    rasp = .94 * rasp + 13 * (random() - .5)
    phase += (255 + 310 * (1 - exp(-32 * u)) - 240 * u ** 2 + 22 * sin(67 * t) + rasp) / rate
    const voice = read(throat, phase) + .52 * read(throat, phase * .487)
    out[n] = Math.tanh(out[n] + voice * (.8 + .25 * sin(223 * t)) * envelope(u))
  }
  return level(out, .86)
}

// A small clown giving out: a squeaker squashed flat.
export function squeal(seed = 1) {
  const random = createRandom(seed * 31), out = make(0.62), table = wave([1, 0.75, 0.6, 0.45, 0.35, 0.22, 0.14, 0.1])
  const base = 1150 + 420 * random()
  let phase = 0
  for (let n = 0; n < out.length; n++) {
    const u = n / out.length, t = n / rate
    phase += base * (1.25 - 0.9 * u ** 0.7 + 0.07 * sin(tau * 27 * t)) / rate
    out[n] = read(table, phase) * (0.55 + 0.45 * sin(tau * 27 * t + 1)) * min(1, u * 40) * (1 - u) ** 1.2
  }
  air(out, 0.05, 0.5, 0.5, u => 2400 - 1500 * u, 1.2, u => sin(PI * u) * (1 - u), random)
  return level(out, 0.6)
}

// His key, wound up fast until the spring lets go: a blow is coming. It lets
// go after one second.
export function ratchet() {
  const random = createRandom(57), out = make(1.3)
  for (let at = 0.01; at < 0.97;) {
    const tight = 0.8 + 0.6 * at
    for (const [f, a, d] of [[790, 0.4, 0.013], [1980, 0.5, 0.015], [3300, 0.32, 0.01], [5050, 0.17, 0.007]]) ring(out, at, f * tight * (1 + 0.02 * random()), a * (0.45 + 0.55 * at), d)
    air(out, at, 0.009, 0.6, () => 3500 * tight, 1.4, u => (1 - u) ** 2, random)
    at += 0.088 - 0.056 * at
  }
  let phase = 0
  for (let n = 0; n < rate; n++) {
    const u = n / rate
    phase += (150 + 330 * u * u + 7 * sin(tau * 23 * u)) / rate
    out[n] += 0.2 * u * u * (sin(tau * phase) + 0.5 * sin(tau * 2.01 * phase) + 0.3 * sin(tau * 3.02 * phase))
  }
  for (const [f, a, d] of [[96, 1, 0.05], [310, 0.9, 0.05], [1270, 0.5, 0.03]]) ring(out, 1, f, a, d)
  return level(out, 0.7)
}

// A long arm and a loose sleeve, through the air.
export function whoosh(seed = 1) {
  const random = createRandom(seed * 53), out = make(0.5)
  air(out, 0, 0.42, 1, u => 260 + 1250 * sin(PI * u) ** 1.5, 0.9, u => sin(PI * u) ** 2, random)
  air(out, 0.04, 0.36, 0.5, u => 2100 - 900 * u, 1.6, u => sin(PI * u) ** 2 * (0.6 + 0.4 * sin(u * 70)), random)
  return level(out, 0.6)
}

// Both fists on the ground.
export function thud() {
  const random = createRandom(29), out = make(1)
  ring(out, 0, 43, 1.7, 0.2, 0.003)
  ring(out, 0, 69, 1, 0.1, 0.002)
  ring(out, 0, 133, 0.6, 0.04)
  air(out, 0, 0.09, 1.3, () => 900, 0.8, u => (1 - u) ** 3, random)
  air(out, 0.02, 0.7, 0.55, u => 380 - 250 * u, 0.8, u => (1 - u) ** 2.2, random)
  for (let i = 0; i < 26; i++) ring(out, 0.05 + 0.6 * random() ** 1.6, 300 + 1500 * random() ** 2, 0.2 * random(), 0.004 + 0.01 * random())
  return level(out, 0.9)
}

// A piece of his mask breaks, and the bits land.
export function chip(seed = 1) {
  const random = createRandom(seed * 17), out = make(0.9)
  ring(out, 0, 240, 0.5, 0.02)
  air(out, 0, 0.02, 1.8, () => 3900, 0.8, u => (1 - u) ** 2, random)
  for (let i = 0; i < 15; i++) ring(out, 0.05 * random() ** 2, 1500 + 4200 * random(), 0.5 * random(), 0.006 + 0.016 * random())
  for (let i = 0; i < 11; i++) ring(out, 0.2 + 0.55 * random() ** 1.3, 2300 + 3600 * random(), 0.2 * random() ** 1.5, 0.008 + 0.02 * random())
  return level(out, 0.7)
}

// Something that was never meant to come off.
export function tear() {
  const random = createRandom(404), out = make(1.7)
  // It gives a thread at a time, faster and faster, and then all at once.
  for (let at = 0; at < 0.34;) {
    air(out, at, 0.03, 0.5 + 1.6 * at, () => 600 + 1700 * random(), 1.3, u => (1 - u) ** 1.5, random)
    ring(out, at, 210 + 500 * random(), 0.35, 0.007)
    at += 0.045 - 0.09 * at
  }
  ring(out, 0.35, 58, 1.6, 0.09, 0.002)
  ring(out, 0.35, 171, 1, 0.035)
  air(out, 0.35, 0.12, 1.9, u => 1900 - 1200 * u, 0.8, u => (1 - u) ** 2, random)
  // And what comes after, in time with a heart that hasn't noticed yet.
  for (const [i, at] of [0.44, 0.76, 1.12].entries()) air(out, at, 0.3, 0.85 - 0.24 * i, u => 900 + 500 * sin(PI * u), 1.7, u => sin(PI * u) ** 0.8 * (0.6 + 0.4 * sin(u * 61)), random)
  return level(out, 0.85)
}

// Heavy drops on grass and stone, over and over.
export function patter() {
  const random = createRandom(88), seconds = 3, loop = make(seconds), out = make(seconds + 0.3)
  for (let i = 0; i < 330; i++) {
    const at = random() * seconds, size = 0.1 + 0.4 * random() ** 3
    ring(out, at, 260 + 1300 * random() ** 2, size, 0.004 + 0.01 * random())
    if (i % 3 === 0) air(out, at, 0.03, size * 1.4, () => 700 + 1900 * random(), 1.5, u => (1 - u) ** 2, random)
  }
  out.forEach((s, i) => { loop[i % loop.length] += s })
  return level(loop, 0.45)
}

// Birds in the bay, on a sunny day.
export function birds(seed = 5) {
  const random = createRandom(seed), seconds = 23, loop = make(seconds), out = make(seconds + 2)
  const call = (at, from, to, length, amount, warble = 0) => {
    const start = round(at * rate), count = round(length * rate)
    let phase = 0
    for (let n = 0; n < count; n++) {
      const u = n / count
      phase += (from + (to - from) * u + warble * sin(tau * 31 * n / rate)) / rate
      out[start + n] += (sin(tau * phase) + 0.12 * sin(2 * tau * phase)) * amount * sin(PI * u) ** 0.7
    }
  }
  for (let at = 0.6; at < seconds - 1.5; at += 1.7 + 2.6 * random()) {
    const far = 0.35 + 0.65 * random(), kind = random()
    if (kind < 0.4) { // two clear notes
      const f = 3300 + 700 * random()
      call(at, f, f * 1.02, 0.2, far)
      call(at + 0.27, f * 0.83, f * 0.82, 0.3, far * 0.9)
    } else if (kind < 0.72) { // a quick run
      const f = 4300 + 900 * random(), n = 5 + floor(random() * 5)
      for (let i = 0; i < n; i++) call(at + i * 0.085, f * (1.12 - 0.012 * i), f * (0.9 - 0.012 * i), 0.055, far * 0.7 * (0.5 + 0.5 * sin(PI * (i + 1) / (n + 1))))
    } else { // a warble
      const f = 2700 + 500 * random()
      for (let i = 0; i < 4; i++) call(at + i * 0.17, f * (1 + 0.16 * random()), f * (1 + 0.22 * random()), 0.13, far * 0.7, 160)
    }
  }
  out.forEach((s, i) => { loop[i % loop.length] += s })
  return level(loop, 0.3)
}

// The clown's waltz, a tune of its own, on a fairground organ whose motor is
// dying. Each row is a bar of three beats and the chord under it.
const waltzBars = [
  [[['A4', 1], ['C5', 1], ['E5', 1]], 'A2', ['C4', 'E4']], [[['F5', 2], ['E5', 1]], 'D3', ['D4', 'F4']],
  [[['D5', 1], ['F5', 0.5], ['E5', 0.5], ['D5', 1]], 'B2', ['D4', 'F4']], [[['C5', 2], [null, 1]], 'A2', ['C4', 'E4']],
  [[['B4', 1], ['D5', 1], ['G#5', 1]], 'E3', ['D4', 'G#4']], [[['A5', 2], ['F5', 1]], 'D3', ['D4', 'F4']],
  [[['E5', 1], ['D#5', 0.5], ['D5', 0.5], ['B4', 1]], 'E3', ['D4', 'G#4']], [[['A4', 2], [null, 1]], 'A2', ['C4', 'E4']],
  [[['C5', 1], ['C5', 0.5], ['D5', 0.5], ['D#5', 1]], 'F2', ['C4', 'A4']], [[['E5', 2], ['C5', 1]], 'A2', ['C4', 'E4']],
  [[['D5', 1], ['D5', 0.5], ['E5', 0.5], ['F5', 1]], 'D3', ['D4', 'F4']], [[['E5', 3]], 'C3', ['E4', 'G4']],
  [[['A5', 1], ['G#5', 0.5], ['G5', 0.5], ['F#5', 1]], 'D3', ['F#4', 'A4']], [[['F5', 2], ['D5', 1]], 'B2', ['D4', 'F4']],
  [[['E5', 1], ['B4', 1], ['G#4', 1]], 'E3', ['D4', 'G#4']], [[['A4', 3]], 'A2', ['C4', 'E4']],
]
const pipe = wave([1, 0.16, 0.42, 0.07, 0.24, 0.05, 0.13, 0.03, 0.06])
const deep = wave([1, 0.5, 0.3, 0.14, 0.08])
export async function waltz(pause = async () => {}) {
  const { beat } = clown.waltz, seconds = waltzBars.length * 3 * beat, random = createRandom(1893)
  const loop = make(seconds), out = make(seconds + 1.5)
  // The motor: always a little fast or slow, and twice it nearly stops.
  const bend = new Float32Array(ceil(out.length / 64) + 1)
  for (let i = 0; i < bend.length; i++) {
    const t = i * 64 / rate, sag = at => exp(-(((t - at * seconds) / 1.1) ** 2))
    bend[i] = 2 ** ((0.22 * sin(tau * t * 5 / seconds) + 0.13 * sin(tau * t * 13 / seconds) + 0.05 * sin(tau * 5.1 * t) - 1.35 * sag(0.44) - 2.1 * sag(0.965)) / 12)
  }
  // Every pipe has its own idea of its note.
  const tuning = {}
  const play = (name, at, length, amount, table, chiff) => {
    if (!name) return
    tuning[name] ??= 2 ** ((random() - 0.5) * 0.85 / 12)
    const from = round(at * rate), hold = round(length * rate), count = min(out.length - from, hold + round(0.09 * rate)), f = pitch(name) * tuning[name] / rate
    let phase = random()
    for (let n = 0; n < count; n++) {
      phase += f * bend[(from + n) >> 6]
      const loud = min(1, n / (0.03 * rate)) * (n > hold ? 1 - (n - hold) / (count - hold) : 1)
      out[from + n] += amount * loud * (read(table, phase) + chiff * exp(-n / (0.02 * rate)) * (random() * 2 - 1))
    }
  }
  for (const [i, [melody, bass, chord]] of waltzBars.entries()) {
    let at = i * 3 * beat
    play(bass, at, beat * 0.8, 0.34, deep, 0.1)
    for (const late of [1, 2]) for (const name of chord) play(name, at + late * beat + 0.012 * random(), beat * 0.32, 0.12, pipe, 0.25)
    for (const [name, beats] of melody) {
      play(name, at, beats * beat * 0.93, 0.4, pipe, 0.2)
      play(name && name.slice(0, -1) + (+name.at(-1) + 1), at + 0.02, beats * beat * 0.9, 0.09, pipe, 0.2)
      at += beats * beat
    }
    if (i % 2) await pause()
  }
  out.forEach((s, i) => { loop[i % loop.length] += s })
  return level(loop, 0.55)
}

// Her tune, slowly, on a soft piano in an empty room. The left hand is a low
// note and two more of its chord for every four beats.
const left = [['E2', 'B2', 'G3'], ['C3', 'G3', 'E4'], ['G2', 'D3', 'B3'], ['D3', 'A3', 'C4'], ['G2', 'D3', 'B3'], ['C3', 'G3', 'C4'], ['D3', 'A3', 'F#3'], ['E2', 'B2', 'E3']]
export async function piano(pause = async () => {}) {
  const { beat } = clown.piano, { phrases } = guide.tune
  const total = phrases.flat().reduce((sum, [, beats]) => sum + beats, 0), seconds = total * beat
  const loop = make(seconds), out = make(seconds + 7), random = createRandom(412)
  const strike = (name, at, force) => {
    const f = pitch(name), last = min(5.5, 2.9 * (262 / f) ** 0.45)
    for (let n = 1; n <= 11 && n * f < 7000; n++) {
      const bright = exp(-n * f * (1.25 - 0.6 * force) / 1500) * n ** -0.35 * (n % 7 ? 1 : 0.2)
      const g = n * f * sqrt(1 + 0.00035 * n * n), decay = last / (1 + 0.32 * (n - 1))
      // Two strings, a hair apart, one dying sooner.
      ring(out, at, g, force * bright * 0.6, decay * 0.35, 0.004)
      ring(out, at + 0.0007, g * 1.0007, force * bright * 0.4, decay, 0.004)
    }
    air(out, at, 0.035, 0.12 * force, () => 420, 0.9, u => (1 - u) ** 2, random)
  }
  let at = 0
  for (const phrase of phrases) {
    for (const [name, beats] of phrase) {
      if (name) strike(name, at * beat + 0.03 * random(), 0.62 + 0.1 * random() + (beats >= 1 ? 0.08 : 0))
      at += beats
    }
    await pause()
  }
  for (const [i, chord] of left.entries()) {
    chord.forEach((name, k) => strike(name, (i * 4 + k) * beat + 0.02 * random(), 0.4 - 0.05 * k))
    await pause()
  }
  // The empty room around it.
  const echoes = [[0.0297, 0.77], [0.0371, 0.76], [0.0411, 0.74], [0.0437, 0.73]].map(([time, back]) => ({ line: new Float32Array(round(time * rate)), back, at: 0, low: 0 }))
  for (let n = 0; n < out.length; n++) {
    let room = 0
    for (const e of echoes) {
      const y = e.line[e.at]
      e.low += 0.35 * (y - e.low)
      e.line[e.at] = out[n] * 0.25 + e.low * e.back
      e.at = (e.at + 1) % e.line.length
      room += y
    }
    loop[n % loop.length] += out[n] + 0.3 * room
  }
  return level(loop, 0.6)
}
