import { bay } from '../../config.js'

// Fetch during the preview, but only use the player's unlocked audio context
// after crossing the threshold. Decoding may finish during a pause or a cut.
export function createSounds({ ready, warn }) {
  const controller = new AbortController()
  const buffers = {}
  let context, gain, source, started, offset = 0
  let cue = 'day', paused = true
  let level = 1 // turned down while someone talks
  let still = false // and off when everything goes quiet

  const tracks = Object.entries(bay.music).map(async ([name, track]) => {
    try {
      const response = await fetch(track.url, { signal: controller.signal })
      if (!response.ok) throw new Error(response.statusText)
      return [name, await response.arrayBuffer()]
    } catch {
      return [name, null]
    }
  })

  function play() {
    if (paused || source || !buffers[cue]) return
    const { volume, loopStart = 0, loopEnd = buffers[cue].duration } = bay.music[cue]
    if (offset >= loopEnd) offset = loopStart + (offset - loopStart) % (loopEnd - loopStart)
    source = context.createBufferSource()
    source.buffer = buffers[cue]
    source.loop = true
    source.loopStart = loopStart
    source.loopEnd = loopEnd
    gain.gain.value = still ? 0 : volume * level
    source.connect(gain)
    started = context.currentTime
    source.start(started, offset)
  }
  function stop() {
    if (!source) return
    offset += context.currentTime - started
    source.stop()
    source.disconnect()
    source = null
  }
  const settle = seconds => { if (source) gain.gain.setTargetAtTime(still ? 0 : bay.music[cue].volume * level, context.currentTime, seconds) }
  function pause(value) {
    paused = value
    if (paused) stop()
    else play()
  }
  return {
    enter() {
      if (!context) {
        context = ready()
        if (!context) return
        gain = context.createGain()
        gain.connect(context.destination)
        for (const track of tracks) track.then(async ([name, data]) => {
          if (!data || controller.signal.aborted) return
          try {
            buffers[name] = await context.decodeAudioData(data)
            if (name === cue) play()
          } catch { /* An unavailable soundtrack must never interrupt the run. */ }
        })
      }
      pause(false)
    },
    hunt() {
      if (cue === 'hunt') return
      still = false
      stop()
      offset = 0
      cue = 'hunt'
      if (!buffers.hunt) warn()
      play()
    },
    // Softer or back to full, over this many seconds.
    duck(to, seconds = 0.15) {
      level = to
      settle(seconds)
    },
    // Silence, or the music again.
    hush(on = true, seconds = 0.05) {
      still = on
      settle(seconds)
    },
    pause,
    dispose() {
      pause(true)
      controller.abort()
      gain?.disconnect()
    },
  }
}
