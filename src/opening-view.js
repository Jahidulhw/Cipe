import { Mesh, MeshBasicMaterial, PlaneGeometry, CanvasTexture } from 'three'
import { door, morning, room } from './config.js'
import { guide } from './guide/settings.js'
import { createVoice } from './guide/voice.js'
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

export function openingView({ opening, scene, camera, controls, computer, journey, doorway }) {
  const notice = document.createElement('aside')
  notice.id = 'opening'
  notice.dataset.label = lines.task
  const title = document.createElement('strong'), list = document.createElement('div')
  notice.append(title, list)
  const reaction = document.createElement('div')
  reaction.id = 'opening-reaction'
  reaction.textContent = lines.reaction
  reaction.hidden = true
  document.body.append(notice, reaction)
  const tasks = Object.values(lines.objects)
  const voice = createVoice({ sounds: journey.sounds, settings: { ...guide, voice: { ...guide.voice, hum: .26 } } })
  const source = { x: -room.width / 2 - .2, y: 1.1, z: door.z }
  let last, glow, count = opening.count, checked = 0
  // Keep the check mark on the task just finished before moving it down.
  function showTasks() {
    const current = checked > 0 ? count - 1 : count
    title.classList.toggle('current', checked <= 0)
    title.textContent = (checked > 0 ? '✓ ' : '') + tasks[current][0] + ' ' + (current + 1) + '/' + tasks.length
    list.replaceChildren(...tasks.slice(0, current).map(([task]) => {
      const row = document.createElement('div')
      row.className = 'checked'
      row.textContent = '✓ ' + task
      return row
    }))
  }
  return {
    pause(on) { voice.pause(on) },
    update(dt) {
      opening.update(dt, { focused: computer.focused, standing: !controls.resting(), away: journey.away, audible: voice.humming })
      reaction.hidden = !opening.reacting
      const phase = opening.phase
      if (count !== opening.count) {
        count = opening.count
        checked = morning.checked
        showTasks()
      } else if (checked > 0 && (checked -= dt) <= 0) {
        if (phase === 'look') showTasks()
        else list.replaceChildren()
      }
      if (phase !== last) {
        notice.hidden = false
        if (phase === 'pc') voice.prepare(undefined, ['hum'])
        if (phase === 'glitch') notice.hidden = true
        if (phase === 'noise') voice.hum(true)
        if (phase === 'door') glow = underDoor(scene)
        if (phase === 'done') {
          voice.stop()
          notice.remove()
          reaction.remove()
          if (glow) {
            glow.removeFromParent()
            glow.geometry.dispose()
            glow.material.map.dispose()
            glow.material.dispose()
          }
          return
        }
        last = phase
        if (phase === 'look') showTasks()
        if (phase === 'noise') title.textContent = lines.leave
        if (phase === 'door') title.textContent = lines.door
      }
      if (phase === 'pc' && checked <= 0) {
        const instruction = computer.focused ? (opening.watching ? '' : lines.watch) : lines.pc
        notice.hidden = !instruction
        if (title.textContent !== instruction) title.textContent = instruction
      }
      if (glow) glow.visible = !doorway.open
      if (phase === 'noise' || phase === 'door') voice.update(dt, source, camera.position, camera.rotation.y)
    },
  }
}
