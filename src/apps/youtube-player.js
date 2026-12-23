import { computer } from '../config.js'

let loading
export function youtubeAPI() {
  if (window.YT?.Player) return Promise.resolve(window.YT)
  if (!loading) loading = new Promise((resolve, reject) => {
    const script = document.createElement('script')
    const timer = setTimeout(fail, computer.loadTimeout)
    function fail() {
      clearTimeout(timer)
      script.remove()
      loading = null
      reject(new Error('YouTube did not load'))
    }
    window.onYouTubeIframeAPIReady = () => {
      clearTimeout(timer)
      resolve(window.YT)
    }
    script.src = 'https://www.youtube.com/iframe_api'
    script.onerror = fail
    document.head.append(script)
  })
  return loading
}

// Keep the same iframe alive when docking. Only resume a video we paused
// ourselves, and restore the user's volume (including zero) exactly once.
export function playback(player) {
  let volume = null
  let resume = false
  let blocked = false
  const playing = () => [1, 3].includes(player.getPlayerState()) // playing or buffering

  function update({ focused, paused, minimized }) {
    if (!focused && volume === null) {
      volume = player.getVolume()
      player.setVolume(Math.round(volume * computer.quiet))
    } else if (focused && volume !== null) {
      player.setVolume(volume)
      volume = null
    }
    const stop = paused || minimized
    if (stop && playing()) {
      resume = true
      player.pauseVideo()
    } else if (!stop && blocked && resume) {
      resume = false
      player.playVideo()
    }
    blocked = stop
    return !focused && !stop && playing()
  }
  return { update }
}
