import { MathUtils } from 'three'
import { door, player, room, windowCover } from './config.js'

const halfWidth = room.width / 2
const halfDepth = room.depth / 2
const knobZ = door.z + door.width / 2 - door.knobInset

// In plan view each fixture is a box attached to its wall. The player's
// radius rounds the exposed corners so diagonal movement slides past them.
const obstacles = [
  { side: -1, z: door.z, width: door.width + 2 * door.casing, depth: door.casingDepth },
  { side: -1, z: knobZ, width: 0.06, depth: door.knobDepth },
  {
    side: 1, z: windowCover.z, width: windowCover.width + 2 * windowCover.overlap,
    depth: windowCover.rodDepth + windowCover.foldDepth,
  },
]

export function constrain(position) {
  const edge = room.baseDepth + player.radius
  position.x = MathUtils.clamp(position.x, -halfWidth + edge, halfWidth - edge)
  position.z = MathUtils.clamp(position.z, -halfDepth + edge, halfDepth - edge)

  for (const box of obstacles) {
    const dx = halfWidth - box.depth - position.x * box.side
    const dz = Math.max(0, Math.abs(position.z - box.z) - box.width / 2)
    const distance = Math.hypot(dx, dz)
    if (distance >= player.radius) continue

    const push = (player.radius - distance) / distance
    position.x -= box.side * dx * push
    position.z += Math.sign(position.z - box.z) * dz * push
  }
}

export function walk(position, yaw, right, forward, distance) {
  const length = Math.hypot(right, forward)
  if (!length) return
  const scale = distance / length
  position.x += (right * Math.cos(yaw) - forward * Math.sin(yaw)) * scale
  position.z -= (forward * Math.cos(yaw) + right * Math.sin(yaw)) * scale
  constrain(position)
}

export function createPlayer(camera, canvas) {
  camera.position.set(-halfWidth + player.startInset, player.eyeHeight, door.z)
  camera.rotation.set(player.pitch, player.yaw, 0, 'YXZ')

  const keys = new Set()
  const button = document.querySelector('#enter')
  const label = button.querySelector('span')
  label.textContent = 'Click to enter'
  button.disabled = false
  const active = () => document.pointerLockElement === canvas

  function enter() {
    if (!active()) canvas.requestPointerLock()?.catch(showRetry)
  }

  function showRetry() {
    label.textContent = 'Click to try again'
  }

  canvas.addEventListener('click', enter)
  button.addEventListener('click', enter)
  document.addEventListener('pointerlockerror', showRetry)
  document.addEventListener('pointerlockchange', () => {
    keys.clear()
    document.body.classList.toggle('playing', active())
    if (!active()) label.textContent = 'Click to resume'
  })
  window.addEventListener('blur', () => {
    keys.clear()
    if (active()) document.exitPointerLock()
  })
  document.addEventListener('mousemove', event => {
    if (!active()) return
    camera.rotation.y -= event.movementX * player.sensitivity
    camera.rotation.x = MathUtils.clamp(
      camera.rotation.x - event.movementY * player.sensitivity,
      -Math.PI / 2, Math.PI / 2,
    )
  })
  document.addEventListener('keydown', event => {
    if (!active()) return
    if (event.code === 'Escape') document.exitPointerLock()
    keys.add(event.code)
  })
  document.addEventListener('keyup', event => keys.delete(event.code))

  function update(dt) {
    if (!active()) return
    const low = keys.has('KeyC') || keys.has('ControlLeft') || keys.has('ControlRight')
    const height = low ? player.crouchHeight : player.eyeHeight
    camera.position.y = MathUtils.damp(camera.position.y, height, player.crouchEase, dt)

    walk(
      camera.position, camera.rotation.y,
      keys.has('KeyD') - keys.has('KeyA'),
      keys.has('KeyW') - keys.has('KeyS'),
      (low ? player.crouchSpeed : player.speed) * dt,
    )
  }

  return { update, active }
}
