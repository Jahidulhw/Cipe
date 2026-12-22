import { MathUtils } from 'three'
import { door, furniture, player, room, windowCover } from './config.js'

const halfWidth = room.width / 2
const halfDepth = room.depth / 2
const knobZ = door.z + door.width / 2 - door.knobInset
// Convert each model's local dimensions to a world footprint after rotation.
export function footprint({ x, z, w, d, yaw = 0, depthScale = 1, scale = 1 }) {
  const c = Math.abs(Math.cos(yaw)), s = Math.abs(Math.sin(yaw))
  w *= scale
  d *= depthScale * scale
  return { x, z, w: w*c + d*s, d: w*s + d*c }
}

const shelves = footprint(furniture.shelves)
const bed = footprint(furniture.bed)
const coats = { x: -halfWidth + 0.165, z: door.z, w: 0.33, d: door.width }

// Distances along the open side are measured from the headboard. Using
// separate boxes keeps the tucked-in end by the switch accessible.
function bedsideSolids() {
  const { drape, drawerInset, pullDepth, pullInset, pullRadius } = furniture.bed
  function projection(from, to, depth) {
    return { x: bed.x - bed.w / 2 + (from + to) / 2, z: bed.z + (bed.d + depth) / 2,
      w: to - from, d: depth }
  }
  const drawer = bed.w / 4 + drawerInset / 2
  const solids = [
    // The foot drawer's pulls are already covered by the hanging quilt.
    ...[drawer - pullInset, drawer + pullInset].map(x => projection(x - pullRadius, x + pullRadius, pullDepth)),
    projection(drape.start, drape.end, drape.overhang),
  ]
  // The gap under the shelf is narrower than the player's diameter. Close
  // it at the point where the player touches the bed and coat corner at
  // once, so resolving one collision can't push them through the other.
  const gap = coats.z - coats.d / 2 - (bed.z + bed.d / 2)
  if (gap > 0 && gap < 2 * player.radius) {
    const dx = Math.sqrt(player.radius ** 2 - (gap - player.radius) ** 2)
    solids.push(projection(0, coats.w + dx - player.radius, gap))
  }
  return solids
}

export const floorSolids = [
  bed, ...bedsideSolids(),
  ...[furniture.desk, furniture.chair, furniture.basket,
    furniture.dresser, furniture.vanity, furniture.hardCase, furniture.lockbox].map(footprint),
  coats,
]
export const furnishings = [...floorSolids, shelves]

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

export function constrain(position, solids = []) {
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
  for (const { x, z, w, d } of solids) {
    const dx = position.x - MathUtils.clamp(position.x, x - w / 2, x + w / 2)
    const dz = position.z - MathUtils.clamp(position.z, z - d / 2, z + d / 2)
    const length = Math.hypot(dx, dz)
    if (length >= player.radius) continue
    if (!length) {
      // Recover a spawn inside a solid by finding its nearest face.
      const gapX = w / 2 - Math.abs(position.x - x)
      const gapZ = d / 2 - Math.abs(position.z - z)
      if (gapX < gapZ) position.x += (Math.sign(position.x - x) || 1) * (gapX + player.radius)
      else position.z += (Math.sign(position.z - z) || 1) * (gapZ + player.radius)
    } else {
      position.x += dx * (player.radius / length - 1)
      position.z += dz * (player.radius / length - 1)
    }
  }
}

export function walk(position, yaw, right, forward, distance, solids) {
  const length = Math.hypot(right, forward)
  if (!length) return
  const steps = Math.max(1, Math.ceil(distance / (player.radius * 0.5)))
  const scale = distance / (length * steps)
  for (let i = 0; i < steps; i++) {
    position.x += (right * Math.cos(yaw) - forward * Math.sin(yaw)) * scale
    position.z -= (forward * Math.cos(yaw) + right * Math.sin(yaw)) * scale
    constrain(position, solids)
  }
}

export function createPlayer(camera, canvas) {
  camera.position.set(-halfWidth + player.startInset, player.eyeHeight, door.z)
  camera.rotation.set(player.pitch, player.yaw, 0, 'YXZ')

  const keys = new Set()
  const button = document.querySelector('#enter')
  const label = button.querySelector('span')
  label.textContent = 'Click to enter'
  button.disabled = false
  const locked = () => document.pointerLockElement === canvas
  let playing = false
  let drag = null
  const active = () => playing

  function setPlaying(value) {
    playing = value
    keys.clear()
    drag = null
    document.body.classList.toggle('playing', playing)
    document.body.classList.toggle('drag-look', playing && !locked())
    if (!playing) label.textContent = 'Click to resume'
  }

  function enter() {
    if (playing) return
    // Keep the room usable even when the browser denies mouse capture.
    setPlaying(true)
    try {
      canvas.requestPointerLock?.()?.catch(() => {})
    } catch {
      // Some browsers throw synchronously when embedded.
    }
  }

  function pause() {
    setPlaying(false)
    if (locked()) document.exitPointerLock()
  }

  canvas.addEventListener('click', enter)
  button.addEventListener('click', enter)
  document.addEventListener('pointerlockchange', () => {
    if (locked() && !playing) document.exitPointerLock()
    else setPlaying(locked())
  })
  window.addEventListener('blur', () => {
    if (playing) pause()
  })

  function look(dx, dy) {
    camera.rotation.y -= dx * player.sensitivity
    camera.rotation.x = MathUtils.clamp(
      camera.rotation.x - dy * player.sensitivity,
      -Math.PI / 2, Math.PI / 2,
    )
  }

  document.addEventListener('mousemove', event => {
    if (playing && locked()) look(event.movementX || 0, event.movementY || 0)
  })
  canvas.addEventListener('pointerdown', event => {
    if (!playing || locked() || event.button !== 0) return
    canvas.setPointerCapture(event.pointerId)
    drag = event
  })
  canvas.addEventListener('pointermove', event => {
    if (locked() || event.pointerId !== drag?.pointerId) return
    look(event.clientX - drag.clientX, event.clientY - drag.clientY)
    drag = event
  })
  canvas.addEventListener('lostpointercapture', () => { drag = null })

  document.addEventListener('keydown', event => {
    if (!active()) return
    if (event.code === 'Escape') return pause()
    if (event.code.startsWith('Arrow')) event.preventDefault()
    keys.add(event.code)
  })
  document.addEventListener('keyup', event => keys.delete(event.code))

  function update(dt) {
    if (!active()) return
    const turn = player.keyboardLookSpeed * dt / player.sensitivity
    look((keys.has('ArrowRight') - keys.has('ArrowLeft')) * turn,
      (keys.has('ArrowDown') - keys.has('ArrowUp')) * turn)
    const crouch = keys.has('KeyC') || keys.has('ControlLeft') || keys.has('ControlRight')
    // Stay low until the player has cleared the overhanging end of the shelves.
    const dx = Math.max(0, Math.abs(camera.position.x - shelves.x) - shelves.w / 2)
    const dz = Math.max(0, Math.abs(camera.position.z - shelves.z) - shelves.d / 2)
    const low = crouch || Math.hypot(dx, dz) < player.radius - 1e-6
    const height = low ? player.crouchHeight : player.eyeHeight
    camera.position.y = MathUtils.damp(camera.position.y, height, player.crouchEase, dt)

    walk(
      camera.position, camera.rotation.y,
      keys.has('KeyD') - keys.has('KeyA'),
      keys.has('KeyW') - keys.has('KeyS'),
      (low ? player.crouchSpeed : player.speed) * dt,
      camera.position.y < furniture.shelves.bottom ? floorSolids : furnishings,
    )
  }

  return { update, active }
}
