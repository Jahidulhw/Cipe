import { createRandom } from '../world/random.js'

// Her voice when there is no recording: soft made-up syllables with the same
// rhythm as the words. It is a small model of a voice, a breathy pulse shaped
// by a mouth, and works on plain numbers, so lines are made ahead of time.
export const rate = 24000
const frame = 120 // samples between control points: 5 ms

// Where the mouth resonates for each vowel, in Hz, for a small warm voice.
const vowels = {
  a: [860, 1500, 2950], e: [590, 2250, 3100], i: [390, 2620, 3300], o: [560, 1050, 2900], u: [410, 1220, 2850],
  uh: [640, 1480, 2950],
}
// How each consonant starts: the mouth's shape, how much voice and air get
// through, a puff or hiss, and how long it takes.
const consonants = {
  '': { voice: 0.25, air: 0.5, time: 0.03 },
  h: { voice: 0.06, air: 1.5, time: 0.065 },
  m: { shape: [270, 1000, 2250], voice: 0.5, air: 0.12, time: 0.065 },
  n: { shape: [280, 1450, 2500], voice: 0.5, air: 0.12, time: 0.055 },
  w: { shape: [330, 760, 2350], voice: 0.55, air: 0.25, time: 0.06 },
  y: { shape: [330, 2450, 3100], voice: 0.55, air: 0.25, time: 0.055 },
  l: { shape: [400, 1300, 2750], voice: 0.55, air: 0.2, time: 0.055 },
  b: { shape: [300, 900, 2300], voice: 0.1, air: 0.1, time: 0.05, puff: 0.1 },
  d: { shape: [320, 1750, 2750], voice: 0.08, air: 0.1, time: 0.05, puff: 0.16 },
  g: { shape: [320, 1950, 2550], voice: 0.08, air: 0.15, time: 0.055, puff: 0.13 },
  s: { voice: 0, air: 0.35, time: 0.085, hiss: 0.42 },
  f: { voice: 0.02, air: 0.6, time: 0.07, hiss: 0.12 },
}
const kin = { p: 'b', b: 'b', t: 'd', d: 'd', k: 'g', c: 'g', g: 'g', q: 'g', x: 's', z: 's', s: 's', j: 'd', f: 'f', v: 'f', r: 'l', l: 'l', m: 'm', n: 'n', w: 'w', h: 'h', y: 'y' }
const small = new Set('a an and at be but by for here i if in is it its just me my of on or so that the there this to was we what you your'.split(' '))

// The vowel a group of letters sounds like, and what it slides to.
function vowelOf(letters, word, last) {
  const silent = last && /[^aeiouy]e$/.test(word)
  if (/^(ay|ai|ey|ei)/.test(letters) || (silent && letters === 'a')) return ['e', 'i']
  if ((silent && letters === 'i') || (last && letters === 'y' && word.length < 5) || /igh/.test(word) || word === 'i') return ['a', 'i']
  if (/^(ee|ea|ie|y$)/.test(letters)) return ['i']
  if (/^(oo|ue|ew|you)/.test(letters) || (letters === 'ou' && /you/.test(word))) return ['u']
  if (/^(ou|ow)/.test(letters)) return ['a', 'u']
  if (/^(oy|oi)/.test(letters)) return ['o', 'i']
  if (letters[0] === 'o') return silent ? ['o', 'u'] : ['o']
  if (letters[0] === 'u') return ['uh']
  return [letters[0] === 'y' ? 'i' : letters[0]]
}

// Words into syllables: { onset, vowel, stress, coda }.
export function syllables(text) {
  const word = text.toLowerCase().replace(/[^a-z]/g, '')
  if (!word) return []
  if (/^m+$/.test(word)) return [{ hum: true, stress: 1 }]
  if (!/[aeiouy]/.test(word)) return /s/.test(word) ? [{ onset: 's', whisper: true, stress: 0.6 }] : [{ onset: kin[word[0]], vowel: ['uh'], stress: 0.3, short: true }]
  let groups = [...word.matchAll(/(?<=^|[^aeiouy])y(?=[aeiou])|[aeiouy]+/g)].filter(m => !(m[0] === 'y' && m.index === 0))
  if (groups.length > 1 && /[^aeiouyl]e$/.test(word)) groups = groups.slice(0, -1)
  const light = small.has(word)
  let from = 0
  return groups.map((group, i) => {
    const before = word.slice(from, group.index)
    from = group.index + group[0].length
    const last = i === groups.length - 1
    const after = last ? word.slice(from) : ''
    const soft = before[0] === 'c' && /^[eiy]/.test(group[0])
    return {
      onset: soft ? 's' : before ? kin[before[0]] ?? '' : '', vowel: vowelOf(group[0], word, last),
      stress: light ? 0.25 : i === 0 ? 1 : 0.45, nasal: /^[mn]/.test(after) || /ng/.test(after),
    }
  })
}

const rests = { ',': 0.15, '…': 0.36, '.': 0.3, '!': 0.24, '?': 0.28, '-': 0.03, '—': 0.12 }

// When each syllable falls, how long it lasts and its pitch in semitones
// around her usual one. This is the rhythm a recording would have.
export function score(text, mood, random = createRandom(text.length * 977 + 5)) {
  const spoken = text.replace(/\([^)]*\)/g, ' ').replace(/\.\.\./g, '…')
  const phrases = []
  let phrase = []
  for (const [, word, mark] of spoken.matchAll(/([\p{L}'’]+)|([,….!?—-])/gu)) {
    if (word) phrase.push(...syllables(word).map((s, i, all) => ({ ...s, first: i === 0, final: i === all.length - 1 })))
    else if (phrase.length) {
      phrases.push({ parts: phrase, mark })
      phrase = []
    } else if (phrases.length) phrases.at(-1).mark = mark === '…' ? '…' : phrases.at(-1).mark
    else phrases.push({ parts: [], mark })
  }
  if (phrase.length) phrases.push({ parts: phrase, mark: '.' })

  const notes = []
  let at = 0
  for (const { parts, mark } of phrases) {
    parts.forEach((part, i) => {
      const last = i === parts.length - 1, along = parts.length > 1 ? i / (parts.length - 1) : 1
      let length = (part.hum ? 0.24 : part.whisper ? 0.3 : 0.115 + 0.065 * part.stress + (part.vowel?.length > 1 ? 0.035 : 0)) * (part.short ? 0.6 : 1)
      if (last && mark !== '-') length *= mark === '…' ? 1.9 : 1.45
      length *= (0.94 + 0.12 * random()) / mood.speed
      let pitch = 1.4 - 2.6 * along + 2 * (part.stress - 0.4) + (random() - 0.5) * 1.1
      let slide = -0.5
      if (last) slide = { '?': 4.6, '!': -3.2, '…': 0.6, ',': 1.1, '-': 0 }[mark] ?? -2.6
      if (last && mark === '!') pitch += 2.4
      notes.push({ ...part, at, length, pitch: pitch * mood.lively, slide: slide * mood.lively, begins: i === 0, last })
      at += length
    })
    at += rests[mark] / mood.speed
  }
  return { notes, length: at }
}

// Named curves over time, eased between the points put on them.
function curves(names) {
  const points = Object.fromEntries(names.map(name => [name, []]))
  return {
    set(t, values) { for (const [name, value] of Object.entries(values)) points[name].push([t, value]) },
    shape(t, [f1, f2, f3]) { this.set(t, { f1, f2, f3 }) },
    bake(seconds) {
      const count = Math.ceil(seconds * rate / frame) + 2
      const out = {}
      for (const [name, list] of Object.entries(points)) {
        list.sort((a, b) => a[0] - b[0])
        const track = out[name] = new Float32Array(count)
        let k = 0
        for (let i = 0; i < count; i++) {
          const t = i * frame / rate
          while (k < list.length - 1 && list[k + 1][0] <= t) k++
          const [t0, a] = list[k] ?? [0, 0], [t1, b] = list[k + 1] ?? [t0, a]
          const u = t1 > t0 ? Math.min(1, Math.max(0, (t - t0) / (t1 - t0))) : 0
          track[i] = a + (b - a) * u * u * (3 - 2 * u)
        }
      }
      return out
    },
  }
}
const names = ['pitch', 'voice', 'air', 'hiss', 'f1', 'f2', 'f3', 'closed']

// The voice itself. pitch is in semitones around base Hz.
function sing(curve, seconds, { base, breath, shake = 0, vibrato = 0.05, seed = 1, level = 0.1 }) {
  const c = curve.bake(seconds)
  const n = Math.round(seconds * rate)
  const out = new Float32Array(n)
  const random = createRandom(seed)
  const noise = () => random() * 2 - 1
  const pole = hz => 1 - Math.exp(-2 * Math.PI * hz / rate)
  // Five resonances, one after another. The last two hardly move.
  const memory = new Float64Array(10), b = new Float64Array(5), d = new Float64Array(5), g = new Float64Array(5)
  function tune(i, hz, width) {
    d[i] = -Math.exp(-2 * Math.PI * width / rate)
    b[i] = 2 * Math.exp(-Math.PI * width / rate) * Math.cos(2 * Math.PI * hz / rate)
    g[i] = 1 - b[i] - d[i]
  }
  tune(3, 4250, 420)
  tune(4, 5300, 650)
  const open = 0.68 + 0.16 * breath // how long the folds stay apart
  const tilt = pole(1900 - 900 * breath)
  let phase = 0, wobble = 1, strength = 1, drift = 0, driftTo = 0
  let soft = 0, softer = 0, airLow = 0, airHigh = 0, veil = 0, hissA = 0, hissB = 0, white = 0, older = 0, oldest = 0, top = 0, rumble = 0
  const hissPole = 2 * Math.exp(-Math.PI * 2400 / rate) * Math.cos(2 * Math.PI * 6000 / rate), hissDamp = -Math.exp(-2 * Math.PI * 2400 / rate)
  for (let i = 0; i < n; i++) {
    const at = i / frame, k = at | 0, u = at - k
    const mix = track => track[k] + (track[k + 1] - track[k]) * u
    if (i % 24 === 0) {
      const closed = mix(c.closed)
      tune(0, mix(c.f1), 85 + 90 * breath + 40 * closed)
      tune(1, mix(c.f2), 130 + 90 * breath + 420 * closed)
      tune(2, mix(c.f3), 210 + 120 * breath + 600 * closed)
      // Nobody holds a pitch perfectly still.
      if (i % 2400 === 0) driftTo = noise() * 0.34
      drift += (driftTo - drift) * 0.02
    }
    const t = i / rate
    const sway = vibrato * Math.sin(2 * Math.PI * 5.1 * t) + shake * Math.sin(2 * Math.PI * 7.3 * t + Math.sin(2.1 * t) * 2)
    phase += base * 2 ** ((mix(c.pitch) + drift + sway) / 12) * wobble / rate
    if (phase >= 1) {
      phase -= 1
      wobble = 1 + noise() * 0.007
      strength = 1 + noise() * 0.06
    }
    const x = phase / open
    const flow = x < 1 ? 6.75 * x * x * (1 - x) : 0
    const pulse = x < 1 ? (2 * x - 3 * x * x) * strength : 0
    soft += tilt * (pulse - soft)
    softer += 0.75 * (soft - softer)
    oldest = older
    older = white
    white = noise()
    airLow += 0.72 * (white - airLow)
    airHigh += 0.1 * (airLow - airHigh)
    const air = (airLow - airHigh) * (0.35 + 0.65 * flow)
    let y = mix(c.voice) * softer * 2.6 + mix(c.air) * breath * air * 0.42
    for (let r = 0; r < 5; r++) {
      const next = g[r] * y + b[r] * memory[2 * r] + d[r] * memory[2 * r + 1]
      memory[2 * r + 1] = memory[2 * r]
      memory[2 * r] = y = next
    }
    const s = (white - oldest) * 0.24 + hissPole * hissA + hissDamp * hissB
    hissB = hissA
    hissA = s
    // Air that slips past the voice, above it, is what makes it breathy.
    veil += 0.55 * (white - veil)
    y += s * mix(c.hiss) * 0.26 + (white - veil) * (0.4 + 0.6 * flow) * mix(c.air) * breath * 0.11
    // Take the edge off the top and the rumble off the bottom.
    top += 0.85 * (y - top)
    rumble += 0.022 * (top - rumble)
    out[i] = top - rumble
  }
  return finish(out, level)
}

// Bring quiet and loud syllables closer, then set the overall level.
function finish(out, level) {
  let sum = 0, count = 0, heard = 0
  const squeeze = 1 - Math.exp(-1 / (rate * 0.03))
  for (let i = 0; i < out.length; i++) {
    heard += squeeze * (out[i] * out[i] - heard)
    out[i] /= (heard + 1e-4) ** 0.16
    if (Math.abs(out[i]) > 1e-3) { sum += out[i] * out[i]; count++ }
  }
  const gain = level / Math.sqrt(sum / Math.max(1, count))
  const edge = Math.round(rate * 0.012)
  for (let i = 0; i < out.length; i++) {
    const y = out[i] * gain * Math.min(1, i / edge, (out.length - 1 - i) / edge)
    out[i] = Math.tanh(y * 1.6) / 1.6
  }
  return out
}

// Put a list of notes on the curves. Besides syllables there are hums,
// whispers, and breaths that only move air.
function draw(notes, curve) {
  const lead = 0.09
  curve.set(0, { pitch: notes[0]?.pitch ?? 0, voice: 0, air: 0, hiss: 0, closed: 0 })
  curve.shape(0, vowels.uh)
  let end = 0
  for (const note of notes) {
    const start = lead + note.at
    end = start + note.length
    const { voice, air, time, shape, hiss = 0, puff = 0 } = consonants[note.onset ?? '']
    const push = note.push ?? 0.72 + 0.3 * (note.stress ?? 0.7)
    const [first, second] = note.vowel ?? ['uh']
    // Each phrase starts from silence, with the mouth already in place.
    if (note.begins) {
      curve.set(start - 0.012, { voice: 0, air: 0, hiss: 0, closed: note.hum ? 1 : 0, pitch: note.pitch })
      curve.shape(start - 0.012, note.hum ? consonants.m.shape : shape ?? vowels[first])
    }
    const glide = note.tied || note.after ? Math.min(0.055, note.length * 0.2) : 0.02
    curve.set(start + glide, { pitch: note.pitch })
    curve.set(end - glide * 0.6, { pitch: note.pitch + note.slide })
    if (note.whisper) {
      curve.shape(start, vowels.i)
      curve.set(start, { voice: 0, air: 0.3, hiss: 0.02, closed: 0 })
      curve.set(start + 0.05, { hiss: 0.95 })
      curve.set(end - 0.08, { hiss: 0.7 })
      curve.set(end, { hiss: 0, air: 0, voice: 0 })
      continue
    }
    if (note.breath) {
      // In or out: the mouth opens or closes around moving air.
      curve.shape(start, vowels[first])
      curve.shape(end - 0.02, vowels[second ?? first])
      curve.set(start, { voice: 0, air: 0.15, hiss: 0, closed: 0 })
      curve.set(start + note.length * (note.breath > 0 ? 0.72 : 0.25), { voice: 0, air: Math.abs(note.breath) })
      curve.set(end, { voice: 0, air: 0.05 })
      continue
    }
    if (note.hum) {
      curve.shape(start, consonants.m.shape)
      curve.shape(end, consonants.m.shape)
      curve.set(start, { voice: 0.05, air: 0.2, closed: 1, hiss: 0 })
      curve.set(start + Math.min(0.06, note.length * 0.3), { voice: 0.74 * push })
      curve.set(start + note.length * 0.5, { voice: 0.86 * push })
      curve.set(end - Math.min(0.07, note.length * 0.3), { voice: 0.68 * push, closed: 1 })
      curve.set(end, { voice: note.tied ? 0.5 * push : 0, air: 0.15 })
      continue
    }
    const opening = Math.min(start + time + 0.035, start + note.length * 0.6)
    curve.shape(start, shape ?? vowels[first])
    curve.set(start, { voice, air, hiss, closed: note.onset === 'm' || note.onset === 'n' ? 1 : 0 })
    curve.set(start + time * 0.8, { voice, air, hiss: puff || hiss })
    curve.set(opening, { voice: push, air: 0.55, hiss: 0, closed: 0 })
    curve.shape(opening, vowels[first])
    curve.shape(end - 0.045, vowels[second ?? first])
    if (note.nasal) {
      curve.shape(end - 0.01, consonants.n.shape)
      curve.set(end - 0.05, { closed: 0 })
      curve.set(end - 0.01, { closed: 1, voice: push * 0.5 })
    }
    // Let the breath outlast the voice at the end of a phrase.
    curve.set(end - (note.last ? 0.09 : 0.03), { voice: push * (note.last ? 0.62 : 0.8), air: 0.6 })
    if (note.last) {
      curve.set(end, { voice: 0, air: 0.7 })
      curve.set(end + 0.12, { voice: 0, air: 0, closed: 0 })
    }
  }
  return end + 0.16
}
const voiceOf = (mood, seed) => ({ base: mood.pitch, breath: mood.breath, shake: mood.shake, seed: seed * 7 + 3 })

// One line in the rhythm of its words.
export function speak(text, mood, seed = 1) {
  const curve = curves(names)
  return sing(curve, draw(score(text, mood, createRandom(seed)).notes, curve), voiceOf(mood, seed))
}

// Sounds without words. Each is a few notes: [what, seconds, pitch, slide].
// 'he' is h and a vowel, 'm' a hum, '<' a breath in, '>' a breath out.
const murmurs = {
  giggle: [
    [['he', 0.11, 5, -1], ['he', 0.17, 3.4, -2]],
    [['hi', 0.095, 6.5, -1], ['hi', 0.095, 5, -1], ['hi', 0.15, 3, -2]],
    [['e', 0.13, 1.5, 1], ['he', 0.11, 4.6, -1], ['he', 0.24, 2.6, -3]],
    [['fu', 0.13, 3.5, -1], ['fu', 0.2, 2, -2.4]],
  ],
  gasp: [
    [['<a', 0.3, 0, 0]],
    [['<a', 0.17, 0, 0], ['a', 0.17, 5, -1.5]],
    [['<o', 0.2, 0, 0], ['o', 0.24, 4, -2.5]],
  ],
  mm: [
    [['m', 0.27, 0.5, 4]],
    [['m', 0.15, 1.5, 0.5], ['hm', 0.27, 4.4, -1.6]],
    [['m', 0.55, 2.4, -3.6]],
  ],
  yawn: [
    [['<a', 0.85, 0, 0], ['ha', 1.05, 4, -8], ['m', 0.35, -4, -1]],
    [['<o', 0.6, 0, 0], ['wa', 0.95, 2.6, -6.5], ['>uh', 0.4, 0, 0]],
    [['e', 0.3, -1, 2.5], ['<a', 0.55, 0, 0], ['a', 0.8, 3, -7]],
  ],
  snooze: [
    [['<uh', 0.8, 0, 0], ['>u', 1.0, 0, 0]],
    [['m', 0.5, -4, -1.4], ['>uh', 0.8, 0, 0]],
    [['<o', 0.75, 0, 0], ['fu', 0.42, -3, -2.4], ['>u', 0.5, 0, 0]],
  ],
  effort: [
    [['huh', 0.16, 2, 3.4]],
    [['n', 0.24, 0, 3]],
    [['e', 0.13, 3, -1], ['>a', 0.3, 0, 0]],
  ],
}
export const variants = kind => murmurs[kind].length

export function sound(kind, variant, mood, seed = 1) {
  const random = createRandom(seed)
  let at = 0
  const notes = murmurs[kind][variant].map(([what, seconds, pitch, slide], i, all) => {
    const length = seconds * (0.95 + 0.1 * random()) / mood.speed
    const note = { at, length, pitch: pitch * mood.lively, slide: slide * mood.lively, begins: i === 0, last: i === all.length - 1, stress: 0.6 }
    at += length
    const [, sign, onset, rest] = /^([<>]?)([hnmwf]?)(.*)$/.exec(what)
    if (sign) return { ...note, breath: sign === '<' ? 1.5 : -1.1, vowel: sign === '<' ? ['uh', rest] : [rest, 'uh'] }
    if (!rest || rest === 'm') return { ...note, hum: true }
    return { ...note, onset, vowel: [rest] }
  })
  const curve = curves(names)
  return sing(curve, draw(notes, curve), voiceOf(mood, seed))
}

// A tune hummed with the mouth shut. notes are [name, beats], null a rest.
const steps = { C: 0, D: 2, E: 4, F: 5, G: 7, A: 9, B: 11 }
export const semitone = name => 12 * (+name.at(-1) - 4) + steps[name[0]] + (name[1] === '#') - 9 // from A4, 440 Hz
export function hum(notes, beat, mood, seed = 1) {
  let at = 0
  const sung = []
  notes.forEach(([name, beats], i) => {
    const length = beats * beat
    if (name) sung.push({ hum: true, at, length, pitch: semitone(name), slide: 0, push: 0.8, begins: i === 0 || !notes[i - 1][0], after: Boolean(notes[i - 1]?.[0]), tied: Boolean(notes[i + 1]?.[0]) })
    at += length
  })
  const curve = curves(names)
  draw(sung, curve)
  return sing(curve, at + 0.1, { ...voiceOf(mood, seed), base: 440, vibrato: 0.24 })
}

// How far open her mouth is, and how wide, 60 times a second. Read from the
// sound itself, so it fits a recording as well as the babble.
export const mouthRate = 60
export function mouth(samples, sampleRate = rate) {
  const size = Math.round(sampleRate / mouthRate)
  const count = Math.ceil(samples.length / size)
  const loud = new Float32Array(count), wide = new Float32Array(count)
  const a = 1 - Math.exp(-2 * Math.PI * 900 / sampleRate), b = 1 - Math.exp(-2 * Math.PI * 1900 / sampleRate)
  let low = 0, lower = 0, high = 0
  for (let k = 0; k < count; k++) {
    let deep = 0, bright = 0, all = 0
    for (let i = k * size; i < Math.min(samples.length, (k + 1) * size); i++) {
      low += a * (samples[i] - low)
      lower += a * (low - lower)
      high += b * (samples[i] - high)
      deep += lower * lower
      bright += (samples[i] - high) ** 2
      all += samples[i] * samples[i]
    }
    loud[k] = Math.sqrt(all / size)
    wide[k] = bright / (deep + bright + 1e-9)
  }
  const full = [...loud].sort((x, y) => x - y)[Math.floor(count * 0.92)] || 1
  return {
    open: loud.map(x => Math.min(1, Math.max(0, x / full - 0.08))),
    wide: wide.map(x => Math.min(1, Math.sqrt(x) * 1.6)),
  }
}
