import { computer } from '../config.js'
import { videos } from './youtube-videos.js'
import { playback, videoId, youtubeAPI } from './youtube-player.js'
import './youtube.css'

const icon = 'data:image/svg+xml,' + encodeURIComponent(`<svg xmlns="http://www.w3.org/2000/svg" width="80" height="80">
  <rect x="2" y="13" width="76" height="54" rx="14" fill="#ff0033"/>
  <path d="M33 28 54 40 33 52Z" fill="white"/></svg>`)

function mount(root, tools) {
  root.innerHTML = `
    <div class="yt-home">
      <form>
        <strong>Home</strong>
        <input aria-label="YouTube link" placeholder="Paste a YouTube link" autocomplete="off" spellcheck="false" required>
        <button>Play</button>
      </form>
      <div class="yt-grid"></div>
    </div>
    <div class="yt-watch" hidden>
      <div class="yt-video"></div>
      <span class="yt-title"></span>
    </div>`
  tools.innerHTML = `<button class="yt-back">← Back</button><button class="yt-full">Fullscreen</button>`
  tools.hidden = true
  const home = root.querySelector('.yt-home')
  const watch = root.querySelector('.yt-watch')
  const video = watch.querySelector('.yt-video')
  const title = watch.querySelector('.yt-title')
  const input = home.querySelector('input')
  const full = tools.querySelector('.yt-full')
  let session, current

  function update(state) {
    session = state
    if (!current?.audio) return
    const dock = current.audio.update(state)
    const frame = current.player.getIframe()
    frame.classList.toggle('yt-docked', dock)
    frame.tabIndex = state.focused ? 0 : -1
  }

  function destroy() {
    const previous = current
    current = null
    clearTimeout(previous?.timer)
    previous?.player?.destroy()
    video.replaceChildren()
  }

  function fail(request, message) {
    if (current !== request) return
    destroy()
    video.textContent = message
    full.hidden = true
  }

  function expand(value) {
    watch.classList.toggle('expanded', value)
    full.textContent = value ? 'Exit fullscreen' : 'Fullscreen'
  }
  full.onclick = () => expand(!watch.classList.contains('expanded'))
  tools.querySelector('.yt-back').onclick = () => {
    destroy()
    tools.hidden = watch.hidden = true
    home.hidden = false
  }

  async function play(id) {
    destroy()
    const request = current = {}
    const unavailable = () => fail(request, 'Couldn’t load YouTube. Check your connection and try again.')
    home.hidden = true
    watch.hidden = tools.hidden = full.hidden = false
    expand(false)
    title.textContent = videos.find(item => item.id === id)?.title ?? 'YouTube'
    video.textContent = 'Loading video…'
    request.timer = setTimeout(unavailable, computer.loadTimeout)
    try {
      const YT = await youtubeAPI()
      if (request !== current) return
      const slot = document.createElement('div')
      video.replaceChildren(slot)
      request.player = new YT.Player(slot, {
        width: '100%', height: '100%', videoId: id,
        playerVars: { origin: location.origin, playsinline: 1, controls: 1, fs: 0 },
        events: {
          onReady({ target }) {
            if (request !== current) return
            clearTimeout(request.timer)
            request.audio = playback(target)
            update(session)
            if (session.focused && !session.paused && !session.minimized) target.playVideo()
          },
          onStateChange() {
            if (request === current) update(session)
          },
          onError() { fail(request, 'This video can’t be played here. Try another link.') },
        },
      })
    } catch {
      unavailable()
    }
  }

  for (const { id, title } of videos) {
    const tile = document.createElement('button')
    const image = new Image()
    image.alt = ''
    image.src = 'https://i.ytimg.com/vi/' + id + '/mqdefault.jpg'
    image.onerror = () => { image.onerror = null; image.src = icon }
    tile.append(image, title)
    tile.onclick = () => play(id)
    home.querySelector('.yt-grid').append(tile)
  }
  input.oninput = () => input.setCustomValidity('')
  home.querySelector('form').onsubmit = event => {
    event.preventDefault()
    const id = videoId(input.value)
    if (id) play(id)
    else {
      input.setCustomValidity('Paste a valid YouTube video link.')
      input.reportValidity()
    }
  }
  return { update, destroy }
}

export default { title: 'YouTube', icon, mount }
