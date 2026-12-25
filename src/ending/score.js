// Preload behind the door, but only play once Cipe steps through.
export function memoryScore(track = typeof Audio === 'undefined' ? null : new Audio('/memories.mp3')) {
  let active = false
  if (track) {
    track.loop = true
    track.volume = 0
  }
  function play() {
    track.play().catch(() => {}) // The scene still runs if playback is blocked.
  }
  return {
    start() {
      if (!track) return
      active = true
      play()
    },
    update(dt, walking, speaking) {
      if (!active) return
      const target = walking ? (speaking ? 0.14 : 0.34) : 0
      const speed = walking && speaking ? 0.75 : 0.2
      const delta = target - track.volume
      track.volume += Math.sign(delta) * Math.min(Math.abs(delta), dt * speed)
      if (!walking && track.volume < 0.001) {
        active = false
        track.pause()
      }
    },
    pause(on) {
      if (active) on ? track.pause() : play()
    },
    leave() {
      active = false
      track?.pause()
    },
  }
}
