import { morning, multiplayer, player } from './config.js'
import { createFullscreen } from './fullscreen.js'
import { connectRoom } from './session.js'

const byId = id => document.getElementById(id)
const menu = byId('menu')
const choices = [...byId('home').querySelectorAll('button')]
const captions = {
  home: 'Hi, Chat!',
  options: 'Why am I\nso loud?',
  online: 'I brought\nsnacks.',
  loading: 'Who set\nthat alarm?!',
}
let session
let starting = false
function show(id) {
  byId(menu.dataset.screen).hidden = true
  menu.dataset.screen = id
  byId(id).hidden = false
  menu.querySelector('.bubble span').innerText = captions[id]
}

const key = 'cipe.preferences'
const defaults = { sense: 100, volume: Math.round(morning.alarmVolume * 100), fov: player.fov, third: false, full: true }
// Kept here, since the menu leaves the page once the game starts.
const fields = Object.fromEntries(Object.keys(defaults).map(id => [id, byId(id)]))
let saved
try { saved = JSON.parse(localStorage.getItem(key)) } catch { /* Storage can be disabled. */ }
function displaySettings(values) {
  for (const [id, fallback] of Object.entries(defaults)) {
    const field = fields[id]
    const value = typeof values?.[id] === typeof fallback ? values[id] : fallback
    if (field.type === 'checkbox') field.checked = value
    else {
      field.value = value
      field.closest('label').querySelector('output').value = field.value + (id === 'fov' ? '°' : '%')
    }
  }
}
function readSettings() {
  return Object.fromEntries(Object.entries(fields).map(([id, field]) =>
    [id, field.type === 'checkbox' ? field.checked : field.valueAsNumber]))
}
function saveSettings(values) {
  displaySettings(values)
  try { localStorage.setItem(key, JSON.stringify(values)) } catch { /* Keep the in-page settings. */ }
}
displaySettings(saved)
byId('options').oninput = () => saveSettings(readSettings())
byId('reset').onclick = () => { saveSettings(defaults); syncFullscreen() }
byId('settings').onclick = () => show('options')
byId('multi').onclick = () => { enterFullscreen(); show('online') }

const connection = byId('connection')
const nickname = byId('nickname')
const code = byId('code')
nickname.maxLength = multiplayer.nameLength
code.maxLength = multiplayer.codeLength
code.oninput = () => { code.value = code.value.toUpperCase().replace(/[^A-Z0-9]/g, '') }
function connecting(busy, message = '') {
  for (const field of byId('connect').elements) field.disabled = busy
  connection.textContent = message
}
function closeLobby(message) {
  session?.leave()
  session = null
  byId('lobby').hidden = true
  byId('connect').hidden = false
  connecting(false, message)
}
function back() {
  const previous = menu.dataset.screen
  closeLobby()
  show('home')
  byId(previous === 'online' ? 'multi' : 'settings').focus()
}
for (const button of menu.querySelectorAll('.back')) button.onclick = back
function refreshLobby(room) {
  if (starting) return
  byId('connect').hidden = true
  byId('lobby').hidden = false
  connection.textContent = ''
  byId('copy').querySelector('strong').textContent = room.code
  byId('people').replaceChildren(...Array.from(room.members.values(), member => {
    const node = document.createElement('li')
    node.textContent = member.name + (member.id === room.id ? ' (you)' : '') + (member.pose ? ' · in room' : '')
    return node
  }))
}
function connect(type) {
  if (session) return
  if (type === 'join' && code.value.length !== multiplayer.codeLength) {
    connection.textContent = 'Enter the full six-character code.'
    return
  }
  connecting(true, 'Connecting…')
  session = connectRoom({ type, name: nickname.value, code: code.value }, refreshLobby, message => {
    if (!starting) closeLobby(message)
  })
}
byId('host').onclick = () => connect('create')
byId('connect').onsubmit = event => { event.preventDefault(); connect('join') }
byId('copy').onclick = async () => {
  try {
    await navigator.clipboard.writeText(session.code)
    const label = byId('copy').querySelector('small')
    label.textContent = 'Copied!'
    setTimeout(() => { label.textContent = 'Copy' }, 1500)
  } catch { connection.textContent = 'Select the code and copy it manually.' }
}
const screen = createFullscreen()
const fullscreen = byId('fullscreen'), gameFullscreen = byId('game-fullscreen'), { full } = fields
fullscreen.hidden = gameFullscreen.hidden = full.closest('label').hidden = !screen.supported
function syncFullscreen() {
  fullscreen.title = screen.on ? 'Exit full screen' : 'Full screen'
  gameFullscreen.textContent = 'Full screen: ' + (full.checked ? 'On' : 'Off')
  gameFullscreen.setAttribute('aria-checked', full.checked)
}
// Switch it now and remember the choice.
function setFullscreen(on) {
  if (on) screen.enter()
  else screen.leave()
  saveSettings({ ...readSettings(), full: on })
  syncFullscreen()
}
const enterFullscreen = () => { if (full.checked) screen.enter() }
syncFullscreen()
full.onchange = () => setFullscreen(full.checked)
fullscreen.onclick = () => setFullscreen(!screen.on)
gameFullscreen.onclick = () => setFullscreen(!full.checked)
document.addEventListener('fullscreenchange', syncFullscreen)
document.addEventListener('keydown', event => {
  const shortcut = event.code === 'F11' || (event.code === 'KeyF' && event.shiftKey && !event.target.matches?.('input,textarea'))
  if (!shortcut || !screen.supported || event.ctrlKey || event.metaKey || event.altKey) return
  event.preventDefault()
  if (!event.repeat) setFullscreen(!screen.on)
})
// Some browsers leave full screen on Esc. Going back to the game returns to it,
// once the game has asked for the mouse.
let resuming = false
document.addEventListener('click', () => { resuming = !document.body.classList.contains('playing') }, true)
document.addEventListener('click', event => {
  if (resuming && event.target.closest?.('#enter, body > canvas')) enterFullscreen()
})
document.addEventListener('keydown', event => {
  if (starting || event.repeat) return
  if (menu.dataset.screen !== 'home') {
    if (event.key === 'Escape') back()
    return
  }
  const index = choices.indexOf(document.activeElement)
  if (event.key === 'ArrowDown' || event.key === 'ArrowUp') {
    event.preventDefault()
    const down = event.key === 'ArrowDown'
    const next = index < 0 ? (down ? 0 : choices.length - 1) : index + (down ? 1 : -1)
    choices[(next + choices.length) % choices.length].focus()
  } else if (event.key === 'Enter' && document.activeElement === document.body) {
    event.preventDefault()
    byId('play').click()
  }
})

// Unlock sound from the Play gesture, then wait for the first bedroom frame.
async function loadAlarm(volume) {
  if (!volume || !window.AudioContext) return null
  const ctx = new AudioContext()
  try {
    await ctx.resume()
    const source = ctx.createBufferSource()
    const gain = ctx.createGain()
    gain.gain.value = volume
    source.buffer = await ctx.decodeAudioData(await (await fetch('/alarm.mp3')).arrayBuffer())
    source.connect(gain).connect(ctx.destination)
    source.loop = true
    return {
      cancel: () => ctx.close(),
      start: () => source.start(),
      pause: paused => paused ? ctx.suspend() : ctx.resume(),
      stop() { source.stop(); ctx.close() },
    }
  } catch {
    ctx.close()
    return null
  }
}

async function start() {
  if (starting) return
  starting = true
  if (session) {
    byId('loading').querySelector('h2').textContent = 'Joining room…'
    captions.loading = 'Save me\na seat!'
    document.body.classList.add('shared-room')
  }
  show('loading')
  const prefs = readSettings()
  player.sensitivity *= prefs.sense / 100
  player.fov = prefs.fov
  document.activeElement?.blur()
  const sound = session ? null : loadAlarm(prefs.volume / 100)
  try { document.querySelector('canvas').requestPointerLock?.()?.catch(() => {}) } catch { /* Drag look. */ }
  enterFullscreen()
  try {
    const [game, alarm] = await Promise.all([import('./main.js'), sound])
    game.startGame({ session, alarm, third: prefs.third })
    document.body.classList.remove('in-menu')
    menu.remove()
  } catch (error) {
    console.error(error)
    session?.leave()
    if (document.pointerLockElement) document.exitPointerLock()
    byId('loading').innerHTML = '<h2>Room failed to load</h2><button>Back to menu</button>'
    byId('loading').querySelector('button').onclick = () => location.reload()
  }
}
byId('play').onclick = byId('enter-room').onclick = start
byId('return-menu').onclick = () => { session?.leave(); location.reload() }
window.addEventListener('pagehide', () => session?.leave())
