import { computer, opening } from '../config.js'
import { channel, tabs, videos } from './youtube-videos.js'
import { playback, youtubeAPI } from './youtube-player.js'
import './youtube.css'

const icon = 'data:image/svg+xml,' + encodeURIComponent(`<svg xmlns="http://www.w3.org/2000/svg" width="80" height="80">
  <rect x="2" y="13" width="76" height="54" rx="14" fill="#ff0033"/>
  <path d="M33 28 54 40 33 52Z" fill="white"/></svg>`)

function mount(root, tools, services = {}) {
  // Only Cipe's channel: his page, his tabs, and only his videos play.
  root.innerHTML = `
    <div class="yt-home">
      <div class="yt-channel">
        <img class="yt-avatar" alt="">
        <div>
          <h1></h1>
          <p class="yt-stats"></p>
          <p class="yt-blurb"></p>
        </div>
      </div>
      <nav class="yt-tabs">
        <button data-tab="videos">Videos</button>
        <button data-tab="live">Live</button>
        <button data-tab="shorts">Shorts</button>
        <button data-tab="about">About</button>
        <input type="search" aria-label="Search Cipe's channel" placeholder="Search" autocomplete="off" spellcheck="false">
      </nav>
      <div class="yt-grid"></div>
      <div class="yt-about" hidden></div>
    </div>
    <div class="yt-watch" hidden>
      <div class="yt-video"></div>
      <div class="yt-caption">
        <span class="yt-title"></span>
        <span class="yt-byline"></span>
      </div>
    </div>`
  tools.innerHTML = `<button class="yt-back">← Back</button><button class="yt-full">Fullscreen</button>`
  tools.hidden = true
  const home = root.querySelector('.yt-home')
  const watch = root.querySelector('.yt-watch')
  const video = watch.querySelector('.yt-video')
  const title = watch.querySelector('.yt-title')
  const byline = watch.querySelector('.yt-byline')
  const grid = home.querySelector('.yt-grid')
  const about = home.querySelector('.yt-about')
  const search = home.querySelector('input')
  const full = tools.querySelector('.yt-full')
  let session, current
  // A clicked video keeps the keyboard. Hand it back once the mouse is off it.
  video.addEventListener('mouseleave', () => {
    const frame = document.activeElement
    if (frame?.tagName !== 'IFRAME' || !video.contains(frame)) return
    frame.blur()
    window.focus()
  })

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
    services.opening?.watch(null)
    clearTimeout(previous?.timer)
    previous?.player?.destroy()
    video.classList.remove('interrupted')
    video.replaceChildren()
  }

  // Say why, and offer the video on YouTube itself in the real browser.
  function fail(request, message, id) {
    if (current !== request || request.interrupted || request.failed) return
    clearTimeout(request.timer)
    request.failed = true
    request.state = null
    request.audio = null
    request.player?.destroy()
    request.player = null
    const box = document.createElement('div')
    const note = document.createElement('p')
    note.textContent = message
    const thumb = new Image()
    thumb.alt = title.textContent
    thumb.src = 'https://i.ytimg.com/vi/' + id + '/mqdefault.jpg'
    thumb.onerror = () => { thumb.onerror = null; thumb.src = icon }
    box.className = 'yt-unavailable'
    box.append(thumb, note)
    video.replaceChildren(box)
    if (id) {
      const open = document.createElement('button')
      open.className = 'yt-open'
      open.textContent = 'Open on YouTube'
      open.onclick = () => window.open('https://www.youtube.com/watch?v=' + id, '_blank', 'noopener')
      box.append(open)
    }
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
    services.opening?.watch({
      running: () => current === request && !session.minimized && !session.paused,
      playing: () => request.state === 1,
      flicker() {
        video.classList.add('flicker')
        setTimeout(() => video.classList.remove('flicker'), opening.flicker * 1000)
      },
      interrupt() {
        if (current !== request) return
        clearTimeout(request.timer)
        request.interrupted = true
        if (document.fullscreenElement === request.player?.getIframe?.()) document.exitFullscreen().catch(() => {})
        request.player?.pauseVideo?.()
        video.classList.add('interrupted')
      },
      restore() {
        if (current === request) tools.querySelector('.yt-back').click()
      },
    })
    const unavailable = () => fail(request, 'Couldn’t load YouTube. Check your connection and try again.', id)
    home.hidden = true
    watch.hidden = tools.hidden = full.hidden = false
    expand(false)
    const item = videos.find(video => video.id === id)
    title.textContent = item.title
    byline.textContent = [channel.name, item.views, item.published].filter(Boolean).join(' • ')
    video.textContent = 'Loading video…'
    request.timer = setTimeout(unavailable, computer.loadTimeout)
    try {
      const YT = await youtubeAPI()
      if (request !== current || request.interrupted || request.failed) return
      // Build the frame ourselves so it always tells YouTube which site it is
      // on. Without that (some embedded browsers strip it) YouTube refuses to play.
      const frame = document.createElement('iframe')
      const query = new URLSearchParams({ enablejsapi: 1, origin: location.origin, playsinline: 1, controls: 1, fs: 1, rel: 0 })
      frame.src = 'https://www.youtube.com/embed/' + id + '?' + query
      frame.referrerPolicy = 'strict-origin-when-cross-origin'
      frame.allow = 'autoplay; encrypted-media; picture-in-picture; fullscreen'
      frame.title = item.title
      frame.width = frame.height = '100%'
      video.replaceChildren(frame)
      request.player = new YT.Player(frame, {
        events: {
          onReady({ target }) {
            if (request !== current || request.interrupted || request.failed) return
            request.audio = playback(target)
            update(session)
            if (session.focused && !session.paused && !session.minimized) target.playVideo()
          },
          onStateChange({ data }) {
            if (request !== current || request.failed || request.interrupted) return
            // A ready iframe can still get stuck buffering. Give a stalled
            // load the same thumbnail fallback as an explicit embed error.
            if (data === 1 || data === 2 || data === 0) clearTimeout(request.timer)
            request.state = data
            update(session)
          },
          onError({ data }) {
            const why = {
              2: 'YouTube didn’t recognise this video.',
              5: 'This browser can’t play this video.',
              100: 'This video was removed or made private.',
              101: 'Cipe doesn’t allow this video to play outside YouTube.',
              150: 'Cipe doesn’t allow this video to play outside YouTube.',
              153: 'YouTube needs to know which site the player is on, and this browser hid it. Open the game in Chrome or Edge.',
            }[data] ?? 'This video can’t be played here.'
            fail(request, `${why} (error ${data})`, id)
          },
        },
      })
    } catch {
      unavailable()
    }
  }

  // The channel header, all as text so nothing in a title can become markup.
  const avatar = home.querySelector('.yt-avatar')
  avatar.src = channel.avatar
  avatar.onerror = () => { avatar.onerror = null; avatar.src = icon }
  home.querySelector('h1').textContent = channel.name
  home.querySelector('.yt-stats').textContent = [channel.handle, channel.subscribers, channel.videoCount].join(' • ')
  home.querySelector('.yt-blurb').textContent = channel.description.split('\n')[0]

  const line = (tag, text, className) => {
    const element = document.createElement(tag)
    element.textContent = text
    if (className) element.className = className
    return element
  }
  about.append(
    line('h2', 'Description'), line('p', channel.description, 'yt-description'),
    line('h2', 'Links'), ...channel.links.map(link => line('p', link.title + ': ' + link.url)),
    line('h2', 'More info'),
    ...[channel.handle, channel.subscribers, channel.videoCount, channel.views, channel.joined, channel.country]
      .map(text => line('p', text)),
  )

  function tile([id, name, views, published, length], short) {
    const button = document.createElement('button')
    if (short) button.classList.add('yt-short')
    const thumb = line('span', '', 'yt-thumb')
    const image = new Image()
    image.alt = ''
    image.loading = 'lazy'
    image.src = 'https://i.ytimg.com/vi/' + id + '/mqdefault.jpg'
    image.onerror = () => { image.onerror = null; image.src = icon }
    thumb.append(image)
    if (length) thumb.append(line('span', short ? 'Short' : length, 'yt-length'))
    button.append(thumb, line('span', name, 'yt-name'), line('span', [views, published].filter(Boolean).join(' • '), 'yt-meta'))
    button.onclick = () => play(id)
    return button
  }

  let tab = 'videos'
  function show(next = tab) {
    tab = next
    for (const button of home.querySelectorAll('[data-tab]')) button.classList.toggle('active', button.dataset.tab === tab)
    const query = search.value.trim().toLowerCase()
    about.hidden = tab !== 'about' || Boolean(query)
    grid.hidden = !about.hidden
    if (grid.hidden) return
    // A search looks through every upload, stream and Short.
    const list = query
      ? Object.entries(tabs).flatMap(([name, rows]) => rows.filter(row => row[1].toLowerCase().includes(query)).map(row => [row, name]))
      : tabs[tab].map(row => [row, tab])
    grid.replaceChildren(...list.map(([row, name]) => tile(row, name === 'shorts')))
    if (!list.length) grid.append(line('p', 'No results on this channel', 'yt-empty'))
    grid.scrollTop = 0
  }
  for (const button of home.querySelectorAll('[data-tab]')) {
    button.onclick = () => { search.value = ''; show(button.dataset.tab) }
  }
  search.oninput = () => show()
  show()
  return { update, destroy }
}

export default { title: 'YouTube', icon, mount }
