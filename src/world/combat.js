import { coins, combat, truckChase, stamina as spec } from '../config.js'
import { segmentClear } from './space.js'

// All hits share one clock. A grab can leave Cipe barely alive.
export function takeHit(state, damage, floor = 0) {
  if (state.hurtSafe > 0 || state.health <= 0) return false
  state.health = Math.max(floor, state.health - damage)
  state.hurtSafe = combat.hurtSafe
  return true
}

export function recover(state, dt) {
  state.hurtSafe -= dt
  const { delay, perSecond } = truckChase.regen
  const rested = combat.hurtSafe - state.hurtSafe - delay
  if (state.guest && state.health > 0 && rested > 0) {
    state.health = Math.min(combat.health, state.health + Math.min(rested, dt) * perSecond)
  }
}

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
    if (m.shielded) return false
    const dx = m.x - origin.x, dz = m.z - origin.z
    const distance = Math.hypot(dx, dz)
    if (distance - m.spec.radius > range) return false
    if (distance < m.spec.radius + 0.3) return true
    const angle = Math.acos(Math.max(-1, Math.min(1, (dx * fx + dz * fz) / distance)))
    return angle <= half + Math.atan(m.spec.radius / distance) &&
      segmentClear(boxes, origin.x, origin.z, m.x, m.z, 0, 0.3)
  })
}

// Award the kill before the outcome of the trip is known.
export function rewardKill(save, type) {
  const amount = coins.kill[type]
  save.deposit(amount)
  return amount
}

// An empty slot and raised fists both fight bare-handed.
export function combatAction(id, button) {
  const gun = id && id !== 'fist'
  if (button === 0) return gun ? 'shoot' : 'punch'
  return button === 2 && gun ? 'aim' : null
}

// The first monster a ray hits. Keep the forgiving torso cylinder, and
// include the articulated silhouette where it extends past that cylinder.
// Shields use the same silhouette to intercept shots on a separate target.
// Returns { monster, distance } or null.
export function rayMonsters(list, origin, direction, maxDistance, shielded = false) {
  let best = null
  for (const m of list) {
    if (Boolean(m.shielded) !== shielded) continue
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
