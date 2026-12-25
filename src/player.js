import { Euler, MathUtils, Matrix4, Quaternion, Vector3 } from 'three'
import { door, furniture, player, portal, room, seat, sleep, windowCover } from './config.js'

const halfWidth = room.width / 2
const halfDepth = room.depth / 2
// Convert each model's local dimensions to a world footprint after rotation.
export function footprint({ x, z, w, d, yaw = 0, depthScale = 1, scale = 1 }) {
  const c = Math.abs(Math.cos(yaw)), s = Math.abs(Math.sin(yaw))
  w *= scale
  d *= depthScale * scale
  return { x, z, w: w*c + d*s, d: w*s + d*c }
}

const shelves = footprint(furniture.shelves)
const bed = footprint(furniture.bed)
// The door with its coats: a box that turns about Y (angle) as the door
// opens. Closed it covers the coats along the wall. The door moves it.
const coats = { x: -halfWidth + 0.165, z: door.z, w: 0.33, d: door.width, angle: 0 }
export const doorSolid = coats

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
    furniture.dresser, furniture.hardCase, furniture.lockbox].map(footprint),
  coats,
]
export const furnishings = [...floorSolids, shelves]

// The extended keyboard tray sits below the camera but above the knees.
const { desk } = furniture
const tray = {
  x: desk.x - (desk.d * desk.depthScale + desk.tray.extension) / 2,
  z: desk.z + desk.tray.x, w: desk.tray.extension, d: desk.tray.w,
}
const standing = [...furnishings, tray]
const crouching = [...floorSolids, tray]

// In plan view each fixture is a box attached to its wall. The player's
// radius rounds the exposed corners so diagonal movement slides past them.
const obstacles = [
  { side: -1, z: door.z, width: door.width + 2 * door.casing, depth: door.casingDepth },
  {
    side: 1, z: windowCover.z, width: windowCover.width + 2 * windowCover.overlap,
    depth: windowCover.rodDepth + windowCover.foldDepth,
  },
]

// While the door stands open the wall has a gap: the doorway, with the
// jambs either side, out to the far face of the wall where the world begins.
let doorwayOpen = false
export function setDoorway(open) { doorwayOpen = open }
const gap = { from: door.z - door.width / 2, to: door.z + door.width / 2 }

function throughDoorway(position, radius) {
  const face = -halfWidth + room.baseDepth
  if (position.x >= face + radius) return false
  if (position.x < face) {
    // In the opening: the jambs hold the sides.
    position.z = MathUtils.clamp(position.z, gap.from + radius, gap.to - radius)
    return true
  }
  if (position.z < gap.from || position.z > gap.to) return false
  // Round the corners of the opening.
  for (const z of [gap.from, gap.to]) {
    const dx = position.x - face, dz = position.z - z
    const distance = Math.hypot(dx, dz)
    if (distance < radius && distance > 1e-9) {
      position.x = face + dx * radius / distance
      position.z = z + dz * radius / distance
    }
  }
  return true
}

export function constrain(position, solids = [], radius = player.radius) {
  if (doorwayOpen && position.x < -halfWidth + portal.squeezeZone &&
    position.z > gap.from - portal.squeezeZone / 2 && position.z < gap.to + portal.squeezeZone / 2) {
    radius = Math.min(radius, portal.squeeze)
  }
  const edge = room.baseDepth + radius
  const open = doorwayOpen && throughDoorway(position, radius)
  position.x = MathUtils.clamp(position.x, open ? portal.plane - 1 : -halfWidth + edge, halfWidth - edge)
  position.z = MathUtils.clamp(position.z, -halfDepth + edge, halfDepth - edge)

  for (const box of obstacles) {
    // The casing only stands either side of an open doorway.
    if (box.side < 0 && doorwayOpen && position.z > gap.from && position.z < gap.to) continue
    const dx = halfWidth - box.depth - position.x * box.side
    const dz = Math.max(0, Math.abs(position.z - box.z) - box.width / 2)
    const distance = Math.hypot(dx, dz)
    if (distance >= radius) continue

    const push = (radius - distance) / distance
    position.x -= box.side * dx * push
    position.z += Math.sign(position.z - box.z) * dz * push
  }
  for (const { x, z, w, d, angle = 0 } of solids) {
    // Work in the box's own axes, so a turned box (the open door) pushes too.
    const c = Math.cos(angle), s = Math.sin(angle)
    const rx = position.x - x, rz = position.z - z
    const lx = rx * c + rz * s, lz = -rx * s + rz * c
    const dx = lx - MathUtils.clamp(lx, -w / 2, w / 2)
    const dz = lz - MathUtils.clamp(lz, -d / 2, d / 2)
    const length = Math.hypot(dx, dz)
    if (length >= radius) continue
    let px = 0, pz = 0
    if (!length) {
      // Recover a spawn inside a solid by finding its nearest face.
      const gapX = w / 2 - Math.abs(lx)
      const gapZ = d / 2 - Math.abs(lz)
      if (gapX < gapZ) px = (Math.sign(lx) || 1) * (gapX + radius)
      else pz = (Math.sign(lz) || 1) * (gapZ + radius)
    } else {
      px = dx * (radius / length - 1)
      pz = dz * (radius / length - 1)
    }
    position.x += px * c - pz * s
    position.z += px * s + pz * c
  }
}

// Lying on the back, head towards the headboard (-X): turn rolls the head
// towards the open side (+Z) or the wall, chin lifts it towards the feet.
// At rest the eyes face straight up with the headboard at the top of the view.
const along = new Vector3(1, 0, 0)
export function lyingQuaternion(turn = 0, chin = 0) {
  const forward = new Vector3(Math.sin(chin), Math.cos(chin), 0).applyAxisAngle(along, turn)
  const top = new Vector3(-Math.cos(chin), Math.sin(chin), 0).applyAxisAngle(along, turn)
  return new Quaternion().setFromRotationMatrix(new Matrix4().lookAt(new Vector3(), forward, top))
}

// Where the head goes on the bed, before lifting it clear of the bedding.
export function headSpot() {
  return { x: bed.x - bed.w / 2 + sleep.along, z: bed.z + sleep.out }
}

// Whether the view falls on the bed within reach.
export function bedInView(position, direction) {
  if (direction.y > -0.05) return false
  const height = furniture.bed.h + 0.1
  const t = (height - position.y) / direction.y
  if (t <= 0) return false
  const x = position.x + direction.x * t, z = position.z + direction.z * t
  const inset = 0.05
  return Math.abs(x - bed.x) < bed.w / 2 - inset && Math.abs(z - bed.z) < bed.d / 2 - inset &&
    Math.hypot(x - position.x, height - position.y, z - position.z) < sleep.reach
}

// Whether the view falls on the desk chair within reach.
const chair = footprint(furniture.chair)
export function chairInView(position, direction) {
  let near = 0, far = seat.reach
  const low = [chair.x - chair.w / 2, 0, chair.z - chair.d / 2]
  const high = [chair.x + chair.w / 2, furniture.chair.h, chair.z + chair.d / 2]
  const from = [position.x, position.y, position.z], along = [direction.x, direction.y, direction.z]
  for (let i = 0; i < 3; i++) {
    if (Math.abs(along[i]) < 1e-9) {
      if (from[i] < low[i] || from[i] > high[i]) return false
      continue
    }
    const a = (low[i] - from[i]) / along[i], b = (high[i] - from[i]) / along[i]
    near = Math.max(near, Math.min(a, b))
    far = Math.min(far, Math.max(a, b))
  }
  return near <= far
}

// Seated in the chair: eyes over the hips at a seated height above the
// cushion top, facing the point look (the middle of the main monitor).
export function seatedPose(cushion, look = seat.look) {
  const { x, z, yaw } = furniture.chair
  const facing = new Vector3(Math.sin(yaw), 0, Math.cos(yaw))
  const eye = new Vector3(x, cushion + seat.eye, z).addScaledVector(facing, -seat.back)
  const to = new Vector3(...look).sub(eye)
  return { eye, yaw: Math.atan2(-to.x, -to.z), pitch: Math.atan2(to.y, Math.hypot(to.x, to.z)) }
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

// surfaceAt(x, z) gives the top of whatever lies on the bed there, so the
// eyes never end up inside the bedding or a pillow.
export function createPlayer(camera, canvas, { surfaceAt = () => furniture.bed.h, computer, onPause, waking } = {}) {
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
  const active = () => playing && !computer?.active && !waking?.()

  function setPlaying(value) {
    playing = value
    keys.clear()
    drag = null
    document.body.classList.toggle('playing', playing)
    document.body.classList.toggle('drag-look', playing && !locked() && !computer?.using)
    if (!playing) label.textContent = 'Resume'
    onPause?.(!playing)
  }

  function captureMouse() {
    if (locked() || computer?.using) return
    try {
      canvas.requestPointerLock?.()?.catch(() => {})
    } catch {
      // Some browsers throw synchronously when embedded.
    }
  }

  function enter() {
    if (!playing) setPlaying(true)
    captureMouse()
  }

  function switchMouse() {
    setPlaying(playing)
    if (computer.using) {
      if (locked()) document.exitPointerLock()
    } else if (playing) captureMouse()
  }

  function pause() {
    setPlaying(false)
    if (locked()) document.exitPointerLock()
  }

  canvas.addEventListener('click', enter)
  button.addEventListener('click', enter)
  document.addEventListener('pointerlockchange', () => {
    if (locked() && (!playing || computer?.using)) document.exitPointerLock()
    else if (!computer?.active || locked()) setPlaying(locked())
  })
  window.addEventListener('blur', () => {
    // Clicking YouTube moves focus to a child browsing context. Keep the keys
    // with the game once the click has reached the cross-origin player.
    if (document.activeElement?.tagName === 'IFRAME' && document.hasFocus()) {
      const frame = document.activeElement
      setTimeout(() => frame.blur(), 0)
      return
    }
    if (playing) pause()
  })
  document.addEventListener('visibilitychange', () => {
    if (document.hidden && playing) pause()
  })

  // Lying down or sitting: where the eyes are, how the head is turned in
  // bed, and the standing pose to return to. move eases between them.
  // kind is 'bed' or 'chair'.
  let lying = null
  // A hop: air is how far above standing height the eyes are.
  let air = 0, rise = 0, jumpQueued = false
  let move = null
  let restWeight = 0

  function ease(toPosition, toQuaternion, done, toWeight = 1, duration = sleep.ease) {
    move = {
      fromPosition: camera.position.clone(), fromQuaternion: camera.quaternion.clone(),
      toPosition, toQuaternion, time: 0, done, fromWeight: restWeight,
      toWeight, duration,
    }
  }

  // The eyes just above whatever is under and around the head right now.
  function eyeInBed() {
    const { x, z } = headSpot()
    let top = 0
    for (const [dx, dz] of [[0, 0], [1, 0], [-1, 0], [0, 1], [0, -1]]) {
      top = Math.max(top, surfaceAt(x + dx * sleep.around, z + dz * sleep.around))
    }
    return new Vector3(x, top + sleep.headroom, z)
  }

  function lieDown(immediate = false) {
    air = rise = 0
    if (lying || move) return false
    lying = {
      kind: 'bed', eye: eyeInBed(), turn: 0, chin: 0,
      stand: { position: camera.position.clone(), yaw: camera.rotation.y, pitch: camera.rotation.x },
    }
    keys.clear()
    if (immediate) {
      camera.position.copy(lying.eye)
      camera.quaternion.copy(lyingQuaternion())
      restWeight = 1
    } else ease(lying.eye.clone(), lyingQuaternion(), null)
    return true
  }

  // look is the point to face, the middle of the main monitor.
  function sitDown(look) {
    if (lying || move) return false
    const { x, z } = furniture.chair
    const { eye, yaw, pitch } = seatedPose(surfaceAt(x, z), look)
    lying = {
      kind: 'chair', eye,
      stand: { position: camera.position.clone(), yaw: camera.rotation.y, pitch: camera.rotation.x },
    }
    keys.clear()
    ease(eye.clone(), new Quaternion().setFromEuler(new Euler(pitch, yaw, 0, 'YXZ')), () => {
      camera.rotation.set(pitch, yaw, 0, 'YXZ')
    })
    return true
  }

  // Something landed by the head or was taken from under it: rest on what is there now.
  function settleHead() {
    if (lying?.kind !== 'bed' || move) return
    lying.eye = eyeInBed()
    if (lying.eye.distanceTo(camera.position) > 1e-3) ease(lying.eye.clone(), camera.quaternion.clone(), null)
  }

  function getUp(duration) {
    if (!lying || move) return false
    const { stand } = lying
    const quaternion = new Quaternion().setFromEuler(new Euler(stand.pitch, stand.yaw, 0, 'YXZ'))
    ease(stand.position.clone(), quaternion, () => {
      lying = null
      camera.rotation.set(stand.pitch, stand.yaw, 0, 'YXZ')
    }, 0, duration)
    return true
  }

  function look(dx, dy) {
    if (move) return
    if (lying?.kind === 'bed') {
      lying.turn = MathUtils.clamp(lying.turn + dx * player.sensitivity, -sleep.turn, sleep.turn)
      lying.chin = MathUtils.clamp(lying.chin + dy * player.sensitivity, 0, sleep.chin)
      camera.quaternion.copy(lyingQuaternion(lying.turn, lying.chin))
      return
    }
    camera.rotation.y -= dx * player.sensitivity
    camera.rotation.x = MathUtils.clamp(
      camera.rotation.x - dy * player.sensitivity,
      -Math.PI / 2, Math.PI / 2,
    )
  }

  document.addEventListener('mousemove', event => {
    if (active() && locked()) look(event.movementX || 0, event.movementY || 0)
  })
  canvas.addEventListener('pointerdown', event => {
    if (!active() || locked() || event.button !== 0) return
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
    if (playing && !computer?.active && event.code === 'Escape' && !event.repeat) return pause()
    if (!active() || event.repeat) return
    if (event.code.startsWith('Arrow')) event.preventDefault()
    if (event.code === 'Space') {
      event.preventDefault()
      jumpQueued = true
    }
    keys.add(event.code)
  })
  document.addEventListener('keyup', event => keys.delete(event.code))

  function update(dt) {
    if (!playing || computer?.active || (!move && !active())) return
    const jump = jumpQueued
    jumpQueued = false
    if (move) {
      move.time = Math.min(1, move.time + dt / move.duration)
      const k = MathUtils.smootherstep(move.time, 0, 1)
      restWeight = MathUtils.lerp(move.fromWeight, move.toWeight, k)
      camera.position.lerpVectors(move.fromPosition, move.toPosition, k)
      if (lying.kind === 'chair') {
        // Step around the backrest on the approach and reverse the same arc getting up.
        const from = lying.stand.position
        const side = Math.sign(from.z - chair.z) || 1
        const around = Math.max(0, 0.61 - Math.abs(from.z - chair.z) * 0.5)
        camera.position.z += side * around * Math.sin(Math.PI * restWeight)
      }
      camera.quaternion.slerpQuaternions(move.fromQuaternion, move.toQuaternion, k)
      if (move.time === 1) { const { done } = move; move = null; done?.() }
      return
    }
    const turn = player.keyboardLookSpeed * dt / player.sensitivity
    look((keys.has('ArrowRight') - keys.has('ArrowLeft')) * turn,
      (keys.has('ArrowDown') - keys.has('ArrowUp')) * turn)
    // In bed or the chair the body stays put: no walking or crouching until getting up.
    if (lying) return
    const crouch = keys.has('KeyC') || keys.has('ControlLeft') || keys.has('ControlRight')
    // Only keep a crouch that has already taken us under the shelves.
    // The narrower doorway collision radius lets a standing player brush
    // past the shelf corner without needing to duck.
    const belowShelf = camera.position.y - air < furniture.shelves.bottom
    const dx = Math.max(0, Math.abs(camera.position.x - shelves.x) - shelves.w / 2)
    const dz = Math.max(0, Math.abs(camera.position.z - shelves.z) - shelves.d / 2)
    const low = crouch || (belowShelf && Math.hypot(dx, dz) < player.radius - 1e-6)
    const height = low ? player.crouchHeight : player.eyeHeight
    const standHeight = MathUtils.damp(camera.position.y - air, height, player.crouchEase, dt)
    if (jump && !low && !air) rise = player.jump.speed
    if (air > 0 || rise > 0) {
      rise -= player.jump.gravity * dt
      air = Math.max(0, air + rise * dt)
      if (!air) rise = 0
    }
    camera.position.y = standHeight + air

    const solids = standHeight < furniture.shelves.bottom ? crouching : standing
    walk(
      camera.position, camera.rotation.y,
      keys.has('KeyD') - keys.has('KeyA'),
      keys.has('KeyW') - keys.has('KeyS'),
      (low ? player.crouchSpeed : player.speed) * dt,
      solids,
    )
    // A swinging door can move into a stationary player.
    constrain(camera.position, solids)
  }

  return {
    update, active, enter, lieDown, sitDown, getUp, settleHead, switchMouse, playing: () => playing,
    // In bed or the chair, or on the way in or out.
    resting: () => Boolean(lying || move),
    seated: () => lying?.kind === 'chair',
    get changingPose() { return Boolean(move) },
    get air() { return air },
    get rise() { return rise },
    resumeRoom(height, velocity) {
      air = height
      rise = velocity
      // Space and C were already handled as jump and dodge outside.
      jumpQueued = false
      keys.delete('KeyC')
    },
    // Straight onto his feet, while nobody can see.
    stand() {
      lying = move = null
      restWeight = 0
    },
    get restWeight() { return restWeight },
    get standPose() { return lying?.stand },
    get bedPose() { return lying?.kind === 'bed' ? lying : null },
    // Whether E on the bed would lie down now.
    canLieDown: () => !lying && !move && bedInView(camera.position, camera.getWorldDirection(new Vector3())),
    canSit: () => !lying && !move && chairInView(camera.position, camera.getWorldDirection(new Vector3())),
  }
}
