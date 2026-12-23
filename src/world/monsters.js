import { combat, monsters, player as playerSpec } from '../config.js'
import { collide, flowField, nextStep, segmentClear } from './space.js'

// The monsters of one world. makeBody(type) gives each one an optional
// look with sync(monster) and remove(); the logic runs without it in tests.
export function createHorde({ layout, rng, health = 1, makeBody = () => null }) {
  const list = []
  const { grid, boxes, half, terrain } = layout
  // Monsters also keep out of the doorway home.
  const solid = layout.keepOut ? [...boxes, layout.keepOut] : boxes
  let field = null
  let fieldCell = -1
  let fieldAge = Infinity
  const kinds = Object.entries(monsters.types)

  function chooseType() {
    let roll = rng()
    for (const [name, type] of kinds) {
      if ((roll -= type.share) < 0) return name
    }
    return kinds[0][0]
  }

  // A free, reachable spot at the right distance that visible(x, z) says
  // the player cannot see. Returns the new monster, or null.
  function spawn(from, visible = () => false, type = chooseType()) {
    const spec = monsters.types[type]
    const [near, far] = monsters.spawn.distance
    for (let i = 0; i < monsters.spawn.tries; i++) {
      const angle = rng() * Math.PI * 2, distance = near + rng() * (far - near)
      const x = from.x + Math.cos(angle) * distance, z = from.z + Math.sin(angle) * distance
      if (Math.abs(x) > half - 2 || Math.abs(z) > half - 2) continue
      const cell = grid.index(x, z)
      if (grid.blocked[cell] || !Number.isFinite(layout.reach[cell])) continue
      if (terrain && terrain.edge(x, z) < spec.radius) continue
      if (visible(x, z, spec.height)) continue
      const monster = {
        type, spec, x, z, y: terrain?.elevation(x, z) ?? 0, facing: angle + Math.PI,
        health: spec.health * health, maxHealth: spec.health * health,
        cooldown: spec.cooldown * 0.5, flash: 0, pushX: 0, pushZ: 0, dead: false,
      }
      monster.body = makeBody(type, monster)
      list.push(monster)
      monster.body?.sync(monster)
      return monster
    }
    return null
  }

  // Chase the player at the given share of each monster's speed. hurt is
  // called with (damage, monster) when one reaches the player.
  function update(dt, { player, speed = 1, hurt = () => {} }) {
    const cell = grid.index(player.x, player.z)
    fieldAge += dt
    if (list.length && (cell !== fieldCell || fieldAge > monsters.path)) {
      field = flowField(grid, player.x, player.z)
      fieldCell = cell
      fieldAge = 0
    }
    for (const m of list) {
      m.cooldown -= dt
      m.flash = Math.max(0, m.flash - dt)
      let dx = player.x - m.x, dz = player.z - m.z
      const distance = Math.hypot(dx, dz)
      // Straight at the player when nothing is in the way, else follow the path.
      if (!segmentClear(boxes, m.x, m.z, player.x, player.z, m.spec.radius * 0.9) && field) {
        const step = nextStep(grid, field, m.x, m.z)
        if (step) { dx = step.x - m.x; dz = step.z - m.z }
      }
      let length = Math.hypot(dx, dz) || 1
      let mx = dx / length, mz = dz / length
      // Spread out instead of stacking into one blob.
      for (const other of list) {
        if (other === m) continue
        const ox = m.x - other.x, oz = m.z - other.z
        const apart = Math.hypot(ox, oz)
        const room = (m.spec.radius + other.spec.radius) * monsters.separation + 0.2
        if (apart > 1e-6 && apart < room) {
          mx += ox / apart * (1 - apart / room) * 1.5
          mz += oz / apart * (1 - apart / room) * 1.5
        }
      }
      length = Math.hypot(mx, mz) || 1
      const reach = m.spec.radius + playerSpec.radius + m.spec.reach
      const pace = distance > reach * 0.8 ? m.spec.speed * speed : 0
      m.x += (mx / length * pace + m.pushX) * dt
      m.z += (mz / length * pace + m.pushZ) * dt
      const fade = Math.exp(-combat.pushDecay * dt)
      m.pushX *= fade
      m.pushZ *= fade
      collide(m, m.spec.radius, solid, half)
      if (terrain) {
        terrain.limit(m, m.spec.radius)
        m.y = terrain.elevation(m.x, m.z)
      }
      if (distance > 1e-6) m.facing = Math.atan2(player.x - m.x, player.z - m.z)
      if (distance < reach && m.cooldown <= 0) {
        m.cooldown = m.spec.cooldown
        hurt(m.spec.damage, m)
      }
      m.body?.sync(m)
    }
  }

  // Damage a monster and knock it away along (dx, dz). Returns true if it died.
  function hit(m, damage, dx, dz, push) {
    if (m.dead) return false
    const length = Math.hypot(dx, dz) || 1
    // Tough monsters are knocked back less.
    const weight = monsters.types.runner.radius / m.spec.radius
    m.pushX += dx / length * push * weight
    m.pushZ += dz / length * push * weight
    m.flash = combat.flash
    m.health -= damage
    if (m.health > 0) return false
    m.dead = true
    list.splice(list.indexOf(m), 1)
    m.body?.remove(m)
    return true
  }

  function clear() {
    for (const m of list) m.body?.remove(m)
    list.length = 0
  }

  return { list, spawn, update, hit, clear, chooseType }
}

// Whether a point is hidden from the eye by tall cover or out of the view.
// inView(x, y, z) tells whether a point is inside the camera's frustum.
export function hiddenFrom(eye, boxes, inView, sightHeight) {
  return (x, z, height = 1) =>
    !inView(x, height / 2, z) || !segmentClear(boxes, eye.x, eye.z, x, z, 0, sightHeight)
}

