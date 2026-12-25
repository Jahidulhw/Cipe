import { hum as croon, mouth, mouthRate, rate, sound as murmur, speak, variants } from './babble.js'
import { guide } from './settings.js'

const level = 0.1 // loudness every clip is brought to
const seedOf = id => [...id].reduce((sum, letter) => (sum * 31 + letter.charCodeAt(0)) >>> 0, 7)

// Full volume up close, then quieter with distance.
export const loudness = (distance, { near, fade } = guide.voice) => near / (near + fade * Math.max(0, distance - near))

// Where a sound is for his ears: how far, and which way, turned into his
// point of view: right, up, behind.
export function toEar(source, ear, yaw) {
  const x = source.x - ear.x, y = source.y - ear.y, z = source.z - ear.z
  const distance = Math.hypot(x, y, z), far = Math.max(distance, 0.3)
  return { distance, x: (x * Math.cos(yaw) - z * Math.sin(yaw)) / far, y: y / far, z: (x * Math.sin(yaw) + z * Math.cos(yaw)) / far }
}

// A recorded line, or null if there isn't one. Some servers answer a missing
// file with a web page, so look at what came back.
async function recording(url) {
  try {
    const response = await fetch(url)
    if (!response.ok || !/^(audio|application\/octet-stream)/.test(response.headers.get('content-type') ?? '')) return null
    const data = await response.arrayBuffer()
    const buffer = await new OfflineAudioContext(1, 1, 48000).decodeAudioData(data)
    const samples = buffer.getChannelData(0).slice()
    for (let c = 1; c < buffer.numberOfChannels; c++) buffer.getChannelData(c).forEach((s, i) => { samples[i] += s })
    return tidy(samples, buffer.sampleRate)
  } catch {
    return null
  }
}

// Trim the silence around a recording and bring it to her usual loudness.
export function tidy(samples, sampleRate) {
  const size = Math.round(sampleRate / 100)
  const loud = []
  for (let i = 0; i < samples.length; i += size) {
    let sum = 0
    for (let j = i; j < Math.min(samples.length, i + size); j++) sum += samples[j] ** 2
    loud.push(Math.sqrt(sum / size))
  }
  const top = Math.max(...loud)
  if (!(top > 0.0005)) return null // nothing on it
  const heard = value => value > top * 0.06
  const from = Math.max(0, loud.findIndex(heard) - 4) * size
  const to = Math.min(samples.length, (loud.findLastIndex(heard) + 9) * size)
  const cut = samples.slice(from, to)
  const speaking = loud.filter(value => value > top * 0.2)
  const rms = Math.sqrt(speaking.reduce((sum, value) => sum + value ** 2, 0) / speaking.length)
  const peak = cut.reduce((max, s) => Math.max(max, Math.abs(s)), 0)
  const gain = Math.min(level / rms, 0.9 / peak)
  return { samples: cut.map(s => s * gain), rate: sampleRate, recorded: true }
}

// Everything she says goes through here. It keeps its own clock, moved on by
// update(), so words, mouth and pauses stay together even without sound.
export function createVoice({ sounds, duck = () => {}, settings = guide, load = recording, random = Math.random } = {}) {
  const { voice: spec, lines, sounds: murmurs, tune } = settings
  const entries = { ...lines }
  for (const [kind, all] of Object.entries(murmurs)) all.forEach((entry, i) => { entries[`${kind}-${i + 1}`] = { ...entry, kind, variant: i } })
  const url = id => spec.folder + id + spec.type
  const clips = new Map()
  const recent = {} // the last of each little sound

  function keep(id, { samples, rate: sampleRate, recorded = false }) {
    const clip = { samples, rate: sampleRate, recorded, length: samples.length / sampleRate, mouth: mouth(samples, sampleRate), buffer: null }
    clips.set(id, clip)
    return clip
  }
  function babble(id) {
    // A line can have its own tone of voice, or be hummed, weaker and weaker.
    const { says, mood, tone = mood, kind, variant, notes, beat } = entries[id]
    const how = spec.moods[tone], seed = seedOf(id)
    const samples = notes ? croon(notes, beat, how, seed).map((s, i, all) => s * (1 - 0.72 * i / all.length))
      : kind ? murmur(kind, variant % variants(kind), how, seed) : speak(says, how, seed)
    return keep(id, { samples, rate })
  }
  const clipFor = id => clips.get(id) ?? babble(id)

  // Look for recordings, then make what is missing, a little at a time: all of
  // it, or only these.
  async function prepare(pause = async () => {}, only = [...Object.keys(entries), 'hum']) {
    const found = await Promise.all(only.map(async id => [id, await load(url(id))]))
    for (const [id, clip] of found) if (clip) keep(id, clip)
    for (const id of only) {
      if (id === 'hum' || clips.has(id)) continue
      babble(id)
      await pause()
    }
    if (clips.has('hum') || !only.includes('hum')) return
    const parts = []
    for (const [i, phrase] of tune.phrases.entries()) {
      // Each breath takes exactly its beats, so the tune keeps time.
      const part = new Float32Array(Math.round(phrase.reduce((sum, [, beats]) => sum + beats, 0) * tune.beat * rate))
      part.set(croon(phrase, tune.beat, spec.moods[tune.mood], i + 1).subarray(0, part.length))
      parts.push(part)
      await pause()
    }
    const whole = new Float32Array(parts.reduce((sum, part) => sum + part.length, 0))
    parts.reduce((at, part) => { whole.set(part, at); return at + part.length }, 0)
    keep('hum', { samples: whole, rate })
  }

  // The way out: a clip's own fader, her distance, her direction.
  let context = null, out, panner
  function connect() {
    if (context) return true
    context = sounds?.ready() ?? null
    if (!context) return false
    out = context.createGain()
    out.gain.value = 0
    panner = context.createPanner()
    panner.panningModel = 'HRTF'
    panner.rolloffFactor = 0 // distance is worked out here
    out.connect(panner)
    panner.connect(context.destination)
    return true
  }
  function play(clip, { at = 0, volume = 1, loop = false, rise = 0.01 } = {}) {
    if (!connect()) return null
    if (!clip.buffer) {
      clip.buffer = context.createBuffer(1, clip.samples.length, clip.rate)
      clip.buffer.copyToChannel(clip.samples, 0)
    }
    const source = context.createBufferSource(), fader = context.createGain()
    source.buffer = clip.buffer
    source.loop = loop
    fader.gain.setValueAtTime(0, context.currentTime)
    fader.gain.linearRampToValueAtTime(volume, context.currentTime + rise)
    source.connect(fader)
    fader.connect(out)
    source.start(0, Math.min(at, clip.length))
    source.onended = () => fader.disconnect()
    return { source, fader }
  }
  function fall(sound, seconds) {
    if (!sound) return
    const now = context.currentTime, { gain } = sound.fader
    const held = gain.value // hold it here, or a fade-in would snap back to its start
    gain.cancelScheduledValues(now)
    gain.setValueAtTime(held, now)
    gain.setTargetAtTime(0, now, seconds / 3)
    sound.source.stop(now + seconds + 0.05)
  }

  let line = null // what she's saying, or just said while its subtitle stays
  let quiet = 10 // seconds since she last spoke
  let paused = false
  let wanted = false, song = null, place = 0 // humming, and how far into the tune
  let ducked = 1

  const speaking = () => Boolean(line) && line.time < line.clip.length
  function start(id) {
    if (speaking()) fall(line.playing, 0.06)
    const clip = clipFor(id)
    const entry = entries[id]
    line = { ...entry, id, clip, time: 0, playing: paused ? null : play(clip, { volume: entry.volume }) }
    return clip.length
  }
  const phrase = () => clips.get('hum').length / tune.phrases.length
  function sing(on) {
    if (on === Boolean(song)) return
    if (on) {
      // Pick the tune up from the start of a breath.
      place = Math.ceil(place / phrase() - 0.4) * phrase() % clips.get('hum').length
      song = { playing: play(clips.get('hum'), { at: place, volume: spec.hum, loop: true, rise: 0.22 }) }
    } else {
      fall(song.playing, 0.16)
      song = null
    }
  }

  return {
    prepare, entries, url,
    clip: clipFor,
    say: start,
    // One of the little sounds, never the one she made last.
    sound(kind) {
      const count = murmurs[kind].length
      let i = Math.floor(random() * (kind in recent && count > 1 ? count - 1 : count))
      if (kind in recent && count > 1 && i >= recent[kind]) i++
      recent[kind] = i
      return start(`${kind}-${i + 1}`)
    },
    // Hum from now on, whenever she isn't talking.
    hum(on) { wanted = on },
    get wanted() { return wanted },
    get speaking() { return speaking() },
    get humming() { return Boolean(song) },
    get quiet() { return speaking() ? 0 : quiet },
    // The face that goes with it, or null to leave her face as it is.
    get mood() { return speaking() && line.face !== false ? line.mood : null },
    get caption() { return line && line.time < line.clip.length + spec.hold ? { id: line.id, says: line.says, sound: Boolean(line.kind || line.notes) } : null },
    get tempo() { return tune.beat },
    // Her mouth right now: open and wide from 0 to 1, or null at rest.
    get mouth() {
      if (!speaking()) return song ? { open: 0, wide: 0.5 } : null
      const { open, wide } = line.clip.mouth
      const at = line.time * mouthRate, i = Math.min(open.length - 1, at | 0), j = Math.min(open.length - 1, i + 1), u = at - i
      const mix = track => track[i] + (track[j] - track[i]) * Math.min(1, u)
      return { open: line.shut ? 0 : mix(open), wide: mix(wide) }
    },
    // Move her clock on. head is where the sound comes from, ear is Cipe's
    // head and yaw the way he faces.
    update(dt, head, ear, yaw) {
      if (paused || dt <= 0) return
      if (line) line.time += dt
      quiet = speaking() ? 0 : quiet + dt
      sing(wanted && quiet > 0.45 && clips.has('hum'))
      if (song) place = (place + dt) % clips.get('hum').length
      const from = toEar(head, ear, yaw)
      const near = loudness(from.distance, spec)
      // Her voice moves over the music, less so from far away.
      const goal = speaking() || quiet < 0.3 && line ? spec.music.talking : song ? spec.music.humming : 1
      const soft = 1 - (1 - goal) * Math.min(1, near * 1.5)
      if (Math.abs(soft - ducked) > 0.02 || soft === 1 && ducked !== 1) duck(ducked = soft, spec.music.ease)
      if (!context) return
      const now = context.currentTime
      out.gain.setTargetAtTime(near * spec.volume, now, 0.04)
      panner.positionX.setTargetAtTime(from.x, now, 0.03)
      panner.positionY.setTargetAtTime(from.y, now, 0.03)
      panner.positionZ.setTargetAtTime(from.z, now, 0.03)
    },
    // Cut her off mid-word. The subtitle stays a moment.
    cut() {
      if (!speaking()) return
      fall(line.playing, 0.05)
      line.time = line.clip.length
    },
    pause(on) {
      if (on === paused) return
      paused = on
      if (on) {
        if (speaking()) fall(line.playing, 0.05)
        sing(false)
      } else if (speaking()) line.playing = play(line.clip, { at: line.time, volume: line.volume })
    },
    // Stop everything, softly.
    stop(seconds = 0.25) {
      if (speaking()) fall(line.playing, seconds)
      line = null
      wanted = false
      sing(false)
      if (ducked !== 1) duck(ducked = 1, spec.music.ease)
    },
  }
}
