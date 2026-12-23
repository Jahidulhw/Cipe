import { computer } from '../config.js'

const validId = /^[\w-]{11}$/
export function videoId(input) {
  const text = input.trim()
  if (validId.test(text)) return text
  let url
  try {
    url = new URL(/^https?:\/\//i.test(text) ? text : 'https://' + text)
  } catch {
    return null
  }
  const host = url.hostname.replace(/^www\./, '')
  const [, route, pathId] = url.pathname.split('/')
  let id
  if (host === 'youtu.be') id = route
  else if (/^(?:(?:m|music|gaming)\.)?youtube(?:-nocookie)?\.com$/.test(host)) {
    if (route === 'watch') id = url.searchParams.get('v')
    else if (['embed', 'live', 'shorts', 'v'].includes(route)) id = pathId
  }
  return validId.test(id ?? '') ? id : null
}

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
