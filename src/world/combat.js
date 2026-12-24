import { combat, stamina as spec } from '../config.js'
import { segmentClear } from './space.js'

// Sprinting drains stamina continuously, a dodge takes a lump. It comes back
// after a short rest.
export function createStamina() {
  let value = spec.max
  let rest = 0
  return {
    get value() { return value },
    // Returns whether the player may sprint this frame.
    update(dt, wantsSprint) {
      const sprinting = wantsSprint && value > 0
      if (sprinting) {
        value = Math.max(0, value - spec.sprint * dt)
        rest = 0
      } else if ((rest += dt) >= spec.delay) value = Math.min(spec.max, value + spec.regen * dt)
      return sprinting
    },
    spend(amount) {
      if (value < amount) return false
      value -= amount
      rest = 0
      return true
    },
    reset() { value = spec.max; rest = 0 },
  }
}

// Monsters within a punch's range and arc in front of (x, z), facing
// along yaw (Cipe's camera convention: yaw 0 looks towards -Z), with
// nothing tall in between.
export function punchTargets(origin, yaw, list, boxes) {
  const { range, arc } = combat.punch
  const fx = -Math.sin(yaw), fz = -Math.cos(yaw)
  const half = arc * Math.PI / 360
  return list.filter(m => {
    const dx = m.x - origin.x, dz = m.z - origin.z
    const distance = Math.hypot(dx, dz)
    if (distance - m.spec.radius > range) return false
    if (distance < m.spec.radius + 0.3) return true
    const angle = Math.acos(Math.max(-1, Math.min(1, (dx * fx + dz * fz) / distance)))
    return angle <= half + Math.atan(m.spec.radius / distance) &&
      segmentClear(boxes, origin.x, origin.z, m.x, m.z, 0, 0.3)
  })
}

// One thrown can: { x, y, z, vx, vy, vz, age }. Moves it, and returns
// { monster } or { box: true } or { ground: true } when it hits something,
// else null. Gone when age passes its life.
export function stepCan(can, dt, list, boxes, ground = () => 0) {
  const { gravity, radius, life } = combat.can
  can.age += dt
  can.vy -= gravity * dt
  const steps = Math.max(1, Math.ceil(Math.hypot(can.vx, can.vy, can.vz) * dt / radius))
  for (let i = 0; i < steps; i++) {
    can.x += can.vx * dt / steps
    can.y += can.vy * dt / steps
    can.z += can.vz * dt / steps
    for (const m of list) {
      if (can.y < (m.y ?? 0) || can.y > (m.y ?? 0) + m.spec.height + radius) continue
      if (Math.hypot(can.x - m.x, can.z - m.z) < m.spec.radius + radius) return { monster: m }
    }
    for (const box of boxes) {
      if (can.y < (box.y ?? 0) + box.h + radius && Math.abs(can.x - box.x) < box.w / 2 + radius &&
        Math.abs(can.z - box.z) < box.d / 2 + radius) return { box: true }
    }
    if (can.y <= ground(can.x, can.z) + radius) return { ground: true }
  }
  return can.age > life ? { ground: true } : null
}

// The first monster a ray hits. Keep the forgiving torso cylinder, and
// include the articulated silhouette where it extends past that cylinder.
// Returns { monster, distance } or null.
export function rayMonsters(list, origin, direction, maxDistance) {
  let best = null
  for (const m of list) {
    if (m.body?.rayDistance) {
      const distance = m.body.rayDistance(origin, direction, best?.distance ?? maxDistance)
      if (Number.isFinite(distance)) best = { monster: m, distance }
    }
    const ox = origin.x - m.x, oz = origin.z - m.z
    const a = direction.x ** 2 + direction.z ** 2
    if (a < 1e-12) continue
    const b = 2 * (ox * direction.x + oz * direction.z)
    const c = ox ** 2 + oz ** 2 - m.spec.radius ** 2
    const disc = b * b - 4 * a * c
    if (disc < 0) continue
    const t = (-b - Math.sqrt(disc)) / (2 * a)
    const at = t < 0 ? 0 : t
    if (at > maxDistance || (best && at >= best.distance)) continue
    if (c > 0 && t < 0) continue
    const y = origin.y + direction.y * at
    if (y < (m.y ?? 0) || y > (m.y ?? 0) + m.spec.height) continue
    best = { monster: m, distance: at }
  }
  return best
}
