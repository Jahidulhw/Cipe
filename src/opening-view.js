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

export function openingView({ opening, scene, screen, desktop, camera, controls, computer, journey, doorway }) {
  scene.updateMatrixWorld(true)
  const pillow = new Box3().setFromObject(scene.getObjectByName('movablePillow'), true).expandByScalar(.06)
  const notice = document.createElement('aside')
  notice.id = 'opening'
  notice.dataset.label = lines.task
  const title = document.createElement('strong'), list = document.createElement('div')
  notice.append(title, list)
  document.body.append(notice)
  const ids = Object.keys(lines.objects)
  const ping = new Audio('/message.wav')
  const voice = createVoice({ sounds: journey.sounds, settings: { ...guide, voice: { ...guide.voice, hum: .26 } } })
  const source = { x: -room.width / 2 - .2, y: 1.1, z: door.z }
  const tint = screen.material.color.clone()
  let last, glow, count = -1, pulse = 0
  function target() {
    return !controls.resting() && controls.active() ? inspectionTarget(camera, pillow, opening) : null
  }
  return {
    target,
    pause(on) { voice.pause(on) },
    update(dt) {
      opening.update(dt, { focused: computer.focused, standing: !controls.resting(), away: journey.away })
      const phase = opening.phase
      const n = ids.filter(opening.seen).length
      if (phase !== last || count !== n) {
        notice.hidden = false
        count = n
        if (last !== phase) desktop.notifyViewer(phase === 'pc' ? lines : null)
        if (phase === 'pc') {
          if (last === 'look') ping.play().catch(() => {})
          pulse = 2
          voice.prepare(undefined, ['hum'])
        }
        if (phase === 'noise') voice.hum(true)
        if (phase === 'door') { voice.hum(true); glow = underDoor(scene) }
        if (phase === 'done') {
          screen.material.color.copy(tint)
          voice.stop()
          notice.remove()
          if (glow) {
            glow.removeFromParent()
            glow.geometry.dispose()
            glow.material.map.dispose()
            glow.material.dispose()
          }
          return
        }
        last = phase
        list.replaceChildren()
        if (phase === 'look') {
          title.textContent = lines.look + ' ' + n + '/' + ids.length
          const help = document.createElement('small')
          help.textContent = lines.inspect
          list.append(help)
          for (const id of ids) {
            const row = document.createElement('div')
            row.textContent = (opening.seen(id) ? '✓ ' : '○ ') + lines.objects[id][0]
            row.classList.toggle('checked', opening.seen(id))
            list.append(row)
          }
        }
        if (phase === 'noise') title.textContent = lines.leave
        if (phase === 'door') title.textContent = lines.door
      }
      if (pulse > 0) {
        pulse = Math.max(0, pulse - dt)
        screen.material.color.copy(tint).multiplyScalar(1 + pulse * .65)
      }
      if (phase === 'pc') {
        const instruction = computer.focused ? (opening.watching ? '' : lines.watch) : lines.pc
        notice.hidden = !instruction
        if (title.textContent !== instruction) title.textContent = instruction
      }
      if (glow) glow.visible = !doorway.open
      if (phase === 'noise' || phase === 'door') voice.update(dt, source, camera.position, camera.rotation.y)
    },
  }
}
