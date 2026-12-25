import { CanvasTexture, SRGBColorSpace } from 'three'
import { createShortcuts, installEffect } from './apps/shortcuts.js'
import './desktop.css'

// Drop a *.app.js file in apps/ exporting { title, icon, mount(content, tools) }.
// mount may return update({ focused, paused, minimized }) and destroy() hooks.
const catalog = Object.values(import.meta.glob('./apps/*.app.js', { eager: true, import: 'default' }))

function loadImage(url) {
  const image = new Image()
  image.src = url
  return image.decode().then(() => image)
}

async function createDisplay(refresh, apps) {
  const [wallpaper, ...icons] = await Promise.all([
    loadImage('/cipe-wallpaper.png'), ...catalog.map(app => loadImage(app.icon)),
  ])
  const canvas = document.createElement('canvas')
  const w = canvas.width = 1920, h = canvas.height = 882
  const ctx = canvas.getContext('2d')
  const texture = new CanvasTexture(canvas)
  texture.colorSpace = SRGBColorSpace
  texture.anisotropy = 8
  // A single uniform scale covers the glass, including behind the taskbar.
  const scale = Math.max(w / wallpaper.width, h / wallpaper.height)
  const width = wallpaper.width * scale, height = wallpaper.height * scale
  const clock = new Intl.DateTimeFormat([], { hour: 'numeric', minute: '2-digit' })
  let installed = null, started = 0, timer, message
  function draw() {
    clearTimeout(timer)
    const age = installed ? (performance.now() - started) / 1000 : Infinity
    const effect = installEffect(age)
    ctx.drawImage(wallpaper, (w - width) / 2, (h - height) / 2, width, height)
    ctx.textAlign = 'center'
    ctx.font = '600 23px "Segoe UI", sans-serif'
    apps.forEach((app, i) => {
      const icon = icons[catalog.indexOf(app)]
      ctx.globalAlpha = app === installed ? effect.opacity : 1
      const y = 38 + i * 132
      ctx.drawImage(icon, 45, y, 76, 76)
      ctx.fillStyle = '#171723'
      ctx.fillText(app.title, 83, y + 95)
      ctx.globalAlpha = 1
    })
    ctx.fillStyle = '#171721'
    ctx.fillRect(0, h - 60, w, 60)
    ctx.fillStyle = 'white'
    ctx.font = '500 23px "Segoe UI", sans-serif'
    ctx.textAlign = 'right'
    ctx.fillText(clock.format(new Date()), w - 28, h - 22)
    if (message) {
      ctx.save()
      ctx.translate(w - 690, h - 270)
      ctx.fillStyle = '#19162af5'
      ctx.beginPath()
      ctx.roundRect(0, 0, 660, 182, 26)
      ctx.fill()
      ctx.textAlign = 'left'
      ctx.fillStyle = '#92f4e5'
      ctx.beginPath()
      ctx.arc(36, 42, 9, 0, 2 * Math.PI)
      ctx.fill()
      ctx.font = 'bold 28px system-ui'
      ctx.fillText(message.notification, 58, 52)
      ctx.fillStyle = '#cfc3ef'
      ctx.textAlign = 'right'
      ctx.fillText(message.viewer, 628, 52)
      ctx.fillStyle = 'white'
      ctx.textAlign = 'left'
      ctx.font = 'bold 34px system-ui'
      let line = '', y = 105
      for (const word of message.chat.split(' ')) {
        const next = line ? line + ' ' + word : word
        if (ctx.measureText(next).width > 596) {
          ctx.fillText(line, 32, y)
          y += 42
          line = word
        } else line = next
      }
      ctx.fillText(line, 32, y)
      ctx.restore()
    }
    if (effect.notice) {
      ctx.fillStyle = '#171721'
      ctx.fillRect(w - 445, h - 198, 420, 110)
      ctx.fillStyle = 'white'
      ctx.font = '600 30px "Segoe UI", sans-serif'
      ctx.fillText('1 new app installed', w - 56, h - 151)
      ctx.fillStyle = '#ffe9a8'
      ctx.font = '500 25px "Segoe UI", sans-serif'
      ctx.fillText('Funds received', w - 56, h - 111)
      // Briefly brighten the physical display, even when viewed from the room.
      ctx.fillStyle = `rgba(210,225,255,${effect.flash})`
      ctx.fillRect(0, 0, w, h)
    }
    texture.needsUpdate = true
    refresh()
    const delay = effect.opacity < 1 ? 33 : effect.notice ? (5 - age) * 1000 : 60000 - Date.now() % 60000
    timer = setTimeout(draw, delay)
  }
  draw()
  return { texture, notifyViewer(value) { message = value; draw() }, reveal(app) { installed = app; started = performance.now(); draw() } }
}

function draggable(bar, frame, area) {
  let drag
  bar.onpointerdown = event => {
    if (event.button || event.target.closest('button') || frame.classList.contains('maximized')) return
    bar.setPointerCapture(event.pointerId)
    drag = { x: event.clientX, y: event.clientY, left: frame.offsetLeft, top: frame.offsetTop }
  }
  bar.onpointermove = event => {
    if (!drag || !bar.hasPointerCapture(event.pointerId)) return
    // Store the fraction of free space so resizing never strands the title bar.
    const x = (drag.left + event.clientX - drag.x) / (area.clientWidth - frame.offsetWidth)
    const y = (drag.top + event.clientY - drag.y) / (area.clientHeight - frame.offsetHeight)
    frame.style.setProperty('--x', Math.max(0, Math.min(1, x)))
    frame.style.setProperty('--y', Math.max(0, Math.min(1, y)))
  }
  bar.onlostpointercapture = () => { drag = null }
}

export async function createDesktop(refresh, leave, services, save) {
  const { apps, watch } = createShortcuts(catalog, save)
  const { texture, reveal, notifyViewer } = await createDisplay(refresh, apps)
  const root = document.createElement('div')
  root.id = 'pc'
  root.innerHTML = `
    <div class="pc-area"></div>
    <div class="pc-tasks"></div>
    <button class="pc-leave"><kbd>Esc</kbd> Leave PC</button>`
  document.body.append(root)
  root.querySelector('.pc-leave').onclick = leave
  const area = root.querySelector('.pc-area')
  const tasks = root.querySelector('.pc-tasks')
  const windows = new Map()
  let layer = 0, focused = false, paused = true

  function notify(win) {
    win.app?.update?.({ focused, paused, minimized: win.frame.hidden })
  }

  function open(app) {
    if (windows.has(app)) return windows.get(app).restore()
    const frame = document.createElement('section')
    frame.className = 'pc-window'
    frame.setAttribute('aria-label', app.title)
    frame.innerHTML = `
      <header>
        <strong></strong><div class="pc-tools"></div>
        <button aria-label="Minimize" class="pc-min"></button>
        <button aria-label="Maximize" class="pc-max"></button>
        <button aria-label="Close" class="pc-close"></button>
      </header>
      <div class="pc-content"></div>`
    const bar = frame.querySelector('header')
    bar.querySelector('strong').textContent = app.title
    const task = document.createElement('button')
    task.textContent = app.title
    tasks.append(task)
    area.append(frame)
    const front = () => { frame.style.zIndex = ++layer }
    const win = {
      frame,
      restore() {
        frame.hidden = false
        task.classList.remove('minimized')
        front()
        notify(win)
      },
    }
    windows.set(app, win)
    frame.addEventListener('pointerdown', front, true)
    frame.addEventListener('focusin', front)
    task.onclick = win.restore
    bar.querySelector('.pc-min').onclick = () => {
      frame.hidden = true
      task.classList.add('minimized')
      notify(win)
    }
    const maximize = bar.querySelector('.pc-max')
    maximize.onclick = () => {
      const full = frame.classList.toggle('maximized')
      maximize.setAttribute('aria-label', full ? 'Restore' : 'Maximize')
    }
    bar.ondblclick = event => { if (!event.target.closest('button')) maximize.click() }
    bar.querySelector('.pc-close').onclick = () => {
      win.app?.destroy?.()
      frame.remove()
      task.remove()
      windows.delete(app)
    }
    draggable(bar, frame, area)
    win.app = app.mount(frame.querySelector('.pc-content'), bar.querySelector('.pc-tools'), services)
    win.restore()
  }

  function addShortcut(app, i) {
    // The shortcut itself lives on the glass, even when the cursor is locked.
    const shortcut = document.createElement('button')
    shortcut.className = 'pc-shortcut'
    shortcut.style.top = 0.3 + i * 17.6 + '%'
    shortcut.setAttribute('aria-label', app.title)
    shortcut.onclick = () => open(app)
    area.append(shortcut)
  }
  watch(addShortcut, reveal)

  function sync(show, pause) {
    if (show === focused && pause === paused) return
    focused = show
    paused = pause
    root.classList.toggle('open', focused && !paused)
    if ((!focused || paused) && root.contains(document.activeElement)) document.activeElement.blur()
    windows.forEach(notify)
  }

  return {
    texture, notifyViewer,
    pause(value) { sync(focused, value) },
    update(active, bounds) {
      if (active) {
        root.style.width = bounds.width * 100 + 'vw'
        root.style.height = bounds.height * 100 + 'dvh'
      }
      sync(active, paused)
    },
  }
}
