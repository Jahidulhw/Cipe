import { door, portal } from '../config.js'

// The bedroom doorway and the world's door are one opening. Each end has a
// frame: a point on the floor at the middle of the opening and the
// direction its front faces. Stepping through the doorway from the room
// comes out of the front of the world's door, and back again.
export const roomEnd = { x: portal.plane, z: door.z, yaw: -Math.PI / 2 } // faces +X, into the room
export const opening = { width: door.width, height: door.height }

// After the hold, either open the door or return the duration of the shake.
export function tryDoor(save, ready, doorway, sounds, hud) {
  if (save.needsGun || !ready) {
    sounds.rattle()
    hud.say(save.needsGun ? 'I need a gun first.' : 'The handle rattles. Not yet…', 1.5)
    return portal.rattle
  }
  doorway.toggle()
  sounds.door()
  return 0
}

// Frames use the camera convention: yaw 0 faces -Z.
const front = ({ yaw }) => ({ x: -Math.sin(yaw), z: -Math.cos(yaw) })

export function createLink(worldEnd, roomFrame = roomEnd) {
  // Turn by theta so the room's front points out of the back of the world's door.
  const theta = worldEnd.yaw - roomFrame.yaw + Math.PI
  const c = Math.cos(theta), s = Math.sin(theta)
  // Rotation about +Y: (x, z) -> (x c + z s, -x s + z c).
  function move(p, from, to, angle) {
    const ca = Math.cos(angle), sa = Math.sin(angle)
    const dx = p.x - from.x, dz = p.z - from.z
    return { x: to.x + dx * ca + dz * sa, y: p.y, z: to.z - dx * sa + dz * ca }
  }
  return {
    room: roomFrame, world: worldEnd, theta,
    toWorld: p => move(p, roomFrame, worldEnd, theta),
    toRoom: p => move(p, worldEnd, roomFrame, -theta),
    // The rotation as a column-major 4x4 matrix (for Three.js), room to world.
    matrix(inverse = false) {
      const angle = inverse ? -theta : theta
      const ca = Math.cos(angle), sa = Math.sin(angle)
      const [from, to] = inverse ? [worldEnd, roomFrame] : [roomFrame, worldEnd]
      const tx = to.x - (from.x * ca + from.z * sa)
      const tz = to.z - (-from.x * sa + from.z * ca)
      return [ca, 0, -sa, 0, 0, 1, 0, 0, sa, 0, ca, 0, tx, 0, tz, 1]
    },
    c, s,
  }
}

// Signed distance in front of an end, and the offset across it.
export function local(frame, p) {
  const f = front(frame)
  const dx = p.x - frame.x, dz = p.z - frame.z
  return { ahead: dx * f.x + dz * f.z, across: dx * -f.z + dz * f.x }
}

// Whether a step from a to b goes in through the front of an end, inside the opening.
export function crossedIn(frame, a, b, margin = 0) {
  const from = local(frame, a), to = local(frame, b)
  if (!(from.ahead >= 0 && to.ahead < 0)) return false
  const k = from.ahead / (from.ahead - to.ahead)
  const across = from.across + (to.across - from.across) * k
  return Math.abs(across) <= opening.width / 2 + margin
}

export { front }
