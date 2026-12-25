import { Box3, Mesh, MeshBasicMaterial, PlaneGeometry, CanvasTexture } from 'three'
import { door, room } from './config.js'
import { guide } from './guide/settings.js'
import { createVoice } from './guide/voice.js'
import { inspectionTarget } from './opening.js'
import { lines } from './opening-lines.js'
import './opening.css'

// A temporary pool of light on the existing floor, with no new room lights.
function underDoor(scene) {
  const canvas = document.createElement('canvas')
  canvas.width = 128
  canvas.height = 64
  const ctx = canvas.getContext('2d')
  const gradient = ctx.createLinearGradient(0, 0, 0, 64)
  gradient.addColorStop(0, '#fffde5')
  gradient.addColorStop(.06, '#baffffe0')
  gradient.addColorStop(1, '#87ffff00')
  ctx.fillStyle = gradient
  ctx.fillRect(0, 0, 128, 64)
  const map = new CanvasTexture(canvas)
  const pool = new Mesh(new PlaneGeometry(door.width - .05, .48), new MeshBasicMaterial({
    map, transparent: true, depthWrite: false, toneMapped: false,
  }))
  pool.rotation.set(-Math.PI / 2, 0, Math.PI / 2)
  pool.position.set(-room.width / 2 + .24, .009, door.z)
  scene.add(pool)
  return pool
}

export function openingView({ opening, scene, screen, camera, controls, computer, journey, doorway }) {
  scene.updateMatrixWorld(true)
  const pillow = new Box3().setFromObject(scene.getObjectByName('movablePillow'), true).expandByScalar(.06)
  const notice = document.createElement('aside')
  notice.id = 'opening'
  const title = document.createElement('strong'), list = document.createElement('div'), hint = document.createElement('small')
  notice.append(title, list, hint)
  document.body.append(notice)
  const message = document.createElement('section')
  message.id = 'viewer-message'
  message.hidden = true
  const sender = document.createElement('strong')
  sender.textContent = lines.viewer
  message.append(sender, document.createTextNode(lines.chat))
  document.querySelector('#pc').append(message)
  const ids = Object.keys(lines.objects)
  const ping = new Audio('/message.wav')
  const voice = createVoice({ sounds: journey.sounds, settings: { ...guide, voice: { ...guide.voice, hum: .26 } } })
  const source = { x: -room.width / 2 - .2, y: 1.1, z: door.z }
  const tint = screen.material.color.clone()
  let last, held = false, glow, count = -1, pulse = 0
  function key(event) {
    if (event.code === 'KeyX' && (event.type === 'keyup' || !event.target.matches?.('input,textarea'))) held = event.type === 'keydown'
  }
  const release = () => { held = false }
  window.addEventListener('keydown', key)
  window.addEventListener('keyup', key)
  window.addEventListener('blur', release)
  function target() {
    return !controls.resting() && controls.active() ? inspectionTarget(camera, pillow, opening) : null
  }
  return {
    target,
    pause(on) { voice.pause(on); release() },
    update(dt) {
      opening.update(dt, { skip: held, focused: computer.focused, standing: !controls.resting(), away: journey.away })
      const phase = opening.phase
      const n = ids.filter(opening.seen).length
      if (phase !== last || count !== n) {
        count = n
        if (phase === 'pc') {
          if (last === 'look') ping.play().catch(() => {})
          pulse = 2
          voice.prepare(undefined, ['hum'])
        }
        if (phase === 'noise') voice.hum(true)
        if (phase === 'door') glow = underDoor(scene)
        if (phase === 'done') {
          screen.material.color.copy(tint)
          voice.stop()
          notice.remove()
          message.remove()
          if (glow) {
            glow.removeFromParent()
            glow.geometry.dispose()
            glow.material.map.dispose()
            glow.material.dispose()
          }
          window.removeEventListener('keydown', key)
          window.removeEventListener('keyup', key)
          window.removeEventListener('blur', release)
          return
        }
        last = phase
        list.replaceChildren()
        if (phase === 'look') {
          title.textContent = lines.look + ' ' + n + '/' + ids.length
          for (const id of ids) {
            const row = document.createElement('div')
            row.textContent = (opening.seen(id) ? '✓ ' : '○ ') + lines.objects[id][0]
            row.classList.toggle('checked', opening.seen(id))
            list.append(row)
          }
        }
        if (phase === 'noise') title.textContent = lines.leave
        if (phase === 'door') title.textContent = lines.door
        hint.hidden = !opening.locked
        hint.textContent = lines.skip
      }
      if (pulse > 0) {
        pulse = Math.max(0, pulse - dt)
        screen.material.color.copy(tint).multiplyScalar(1 + pulse * .65)
      }
      if (phase === 'pc') {
        const instruction = computer.focused ? (opening.watching ? '' : lines.watch) : lines.pc
        if (title.textContent !== instruction) title.textContent = instruction
      }
      const hideChat = phase !== 'pc' || !computer.focused
      if (message.hidden !== hideChat) message.hidden = hideChat
      hint.style.setProperty('--held', opening.skipProgress * 100 + '%')
      if (glow) glow.visible = !doorway.open
      if (phase === 'noise' || phase === 'door') voice.update(dt, source, camera.position, camera.rotation.y)
    },
  }
}
