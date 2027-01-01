import { loudness, toEar } from '../guide/voice.js'

// Plays sounds that are made ahead of time, each from its own place in the
// world. recipes has a function for each sound that returns its samples, or a
// list of them to pick from. levels has how loud each is, how near it is at
// full volume, and how fast it fades past that.
export function createSpeaker({ ready }, recipes, levels, { rate = 24000, random = Math.random } = {}) {
  const clips = new Map(), live = new Set(), last = {}
  const ear = { x: 0, y: 0, z: 0, yaw: 0 }
  let context = null, out = null, paused = false

  const variants = name => [recipes[name]].flat()
  const keep = (key, samples) => {
    clips.set(key, { samples, buffer: null })
    return clips.get(key)
  }
  // Make every sound, a little at a time.
  async function prepare(pause = async () => {}) {
    for (const name of Object.keys(recipes)) for (const [i, make] of variants(name).entries()) {
      if (clips.has(name + i)) continue
      keep(name + i, await make(pause))
      await pause()
    }
  }
  function clip(name) {
    const count = variants(name).length
    let i = Math.floor(random() * (name in last && count > 1 ? count - 1 : count))
    if (name in last && count > 1 && i >= last[name]) i++ // never the same twice in a row
    last[name] = i
    if (clips.has(name + i)) return clips.get(name + i)
    const samples = variants(name)[i](async () => {})
    return samples instanceof Float32Array ? keep(name + i, samples) : null // a long one, still being made
  }
  function connect() {
    if (context) return true
    context = ready?.() ?? null
    if (!context) return false
    out = context.createGain()
    out.gain.value = paused ? 0 : 1
    out.connect(context.destination)
    return true
  }
  function aim(sound, ease = 0.03) {
    if (!sound.panner) return
    const { distance, x, y, z } = toEar(sound.at, ear, ear.yaw), now = context.currentTime
    const [, near, fade] = levels[sound.name]
    const loud = loudness(distance, { near, fade })
    if (ease) {
      sound.far.gain.setTargetAtTime(loud, now, 0.04)
      for (const [axis, value] of [['positionX', x], ['positionY', y], ['positionZ', z]]) sound.panner[axis].setTargetAtTime(value, now, ease)
    } else {
      sound.far.gain.value = loud
      Object.assign(sound.panner.positionX, { value: x })
      Object.assign(sound.panner.positionY, { value: y })
      Object.assign(sound.panner.positionZ, { value: z })
    }
  }

  // at is where it comes from, and may move, or null for all around. below
  // leaves only what is under that many Hz, as through a wall. Returns the
  // sound, to turn it up and down or stop it, or null if there is none.
  function play(name, { at = null, volume = 1, loop = false, rise = 0.004, speed = 1, delay = 0, plain = false, below = 0 } = {}) {
    if (paused || !connect()) return null
    const made = clip(name)
    if (!made) return null
    if (!made.buffer) {
      made.buffer = context.createBuffer(1, made.samples.length, rate)
      made.buffer.copyToChannel(made.samples, 0)
    }
    const source = context.createBufferSource(), fader = context.createGain(), now = context.currentTime + delay
    const [level] = levels[name]
    source.buffer = made.buffer
    source.loop = loop
    source.playbackRate.value = speed
    fader.gain.setValueAtTime(0, now)
    fader.gain.linearRampToValueAtTime(volume * level, now + rise)
    const wall = below ? context.createBiquadFilter() : null
    if (wall) {
      wall.type = 'lowpass'
      wall.frequency.value = below
      wall.Q.value = 0.4
      source.connect(wall).connect(fader)
    } else source.connect(fader)
    const sound = { name, at, source, playing: true, far: null, panner: null }
    if (at) {
      sound.far = context.createGain()
      sound.panner = context.createPanner()
      sound.panner.panningModel = plain ? 'equalpower' : 'HRTF'
      sound.panner.rolloffFactor = 0 // distance is worked out here
      fader.connect(sound.far).connect(sound.panner).connect(out)
      aim(sound, 0)
    } else fader.connect(out)
    // Louder or softer, over this many seconds.
    sound.to = (goal, seconds = 0.5) => {
      const { gain } = fader, t = context.currentTime, held = gain.value
      gain.cancelScheduledValues(t)
      gain.setValueAtTime(held, t)
      gain.linearRampToValueAtTime(goal * level, t + Math.max(0.005, seconds))
    }
    // Faster or slower, and so higher or lower.
    sound.bend = (goal, seconds = 0.5) => {
      const { playbackRate } = source, t = context.currentTime, held = playbackRate.value
      playbackRate.cancelScheduledValues(t)
      playbackRate.setValueAtTime(held, t)
      playbackRate.linearRampToValueAtTime(goal, t + seconds)
    }
    // Behind a wall, or out from behind it.
    sound.muffle = (hz, seconds = 0.4) => wall?.frequency.setTargetAtTime(hz, context.currentTime, seconds / 3)
    sound.stop = (seconds = 0.05) => {
      if (!sound.playing) return
      sound.playing = false
      sound.to(0, seconds)
      source.stop(context.currentTime + seconds + 0.03)
    }
    source.onended = () => {
      sound.playing = false
      live.delete(sound)
      for (const node of [wall, fader, sound.far, sound.panner]) node?.disconnect()
    }
    source.start(now)
    live.add(sound)
    return sound
  }

  return {
    prepare, play,
    // head is where Cipe's ears are, and yaw the way he faces.
    update(head, yaw) {
      Object.assign(ear, { x: head.x, y: head.y, z: head.z, yaw })
      if (context && !paused) for (const sound of live) aim(sound)
    },
    pause(on, ease = 0.03) {
      paused = on
      out?.gain.setTargetAtTime(on ? 0 : 1, context.currentTime, ease)
    },
    // Everything off.
    silence(seconds = 0.05, except = null) { for (const sound of live) if (sound !== except) sound.stop(seconds) },
    get playing() { return [...live].filter(sound => sound.playing).map(sound => sound.name) },
  }
}
