import { combat, monsters, player as playerSpec } from '../config.js'
import { collide, createGrid, flowField, nextStep, segmentClear } from './space.js'

// Wider creatures need routes with more clearance. Reuse one field per size,
// and only refresh it when something actually needs to go around cover.
export function navigation(layout, solid, radius) {
  const { half, terrain, grid: base } = layout
  const pad = Math.max(radius, base.cell * 0.51)
  const grid = createGrid(solid, half * 2, base.cell, pad)
  if (terrain) for (let i = 0; i < grid.blocked.length; i++) {
    const { x, z } = grid.centre(i)
    if (terrain.edge(x, z) < radius) grid.blocked[i] = 1
  }
  let field, target, last
  return {
    grid,
    route(player, time) {
      const cell = grid.index(player.x, player.z)
      if (!field || (target !== cell && time - last >= monsters.path)) {
        field = flowField(grid, player.x, player.z)
        target = cell
        last = time
      }
      return field
    },
  }
}

export function createHorde({ layout, rng, health = 1, makeBody = () => null }) {
  const list = []
  const { boxes, half, terrain } = layout
  // While sealed the panel itself blocks movement. Keeping an additional
  // empty zone there would let a player stand safely against the lock.
  let solid
  const routes = new Map()
  function fence() {
    solid = layout.keepOut && !boxes.some(box => box.kind === 'seal') ? [...boxes, layout.keepOut] : boxes
    routes.clear()
  }
  fence()
  let time = 0
  // A map with its own cast need not admit the default creatures.
  const types = layout.map?.monsters ?? monsters.types
  const kinds = Object.entries(types).filter(([, type]) => type.share > 0)

  function routesFor({ type, spec }) {
    if (!routes.has(type)) routes.set(type, navigation(layout, solid, spec.radius))
    return routes.get(type)
  }
  function chooseType() {
    if (!kinds.length) return null
    let roll = rng()
    for (const [name, type] of kinds) {
      if ((roll -= type.share) < 0) return name
    }
    return kinds[0][0]
  }

  // Prefer hidden ground. If a player faces out of a blind corner for a
  // long time, allow a distant, visible emergence instead of stalling.
  function spawn(from, visible = () => false, type = chooseType(), fallback = false) {
    const spec = types[type]
    if (!spec) return null
    const [near, far] = monsters.spawn.distance
    const nav = routesFor({ type, spec })
    const field = nav.route(from, time)
    let site
    for (let i = 0; i < monsters.spawn.tries; i++) {
      const angle = rng() * Math.PI * 2, distance = near + rng() * (far - near)
      const point = nav.grid.centre(nav.grid.index(from.x + Math.cos(angle) * distance, from.z + Math.sin(angle) * distance))
      const { x, z } = point
      const d = Math.hypot(x - from.x, z - from.z)
      if (d < near || d > far || !Number.isFinite(field[nav.grid.index(x, z)])) continue
      if (!Number.isFinite(layout.reach[layout.grid.index(x, z)])) continue
      if (list.some(m => Math.hypot(x - m.x, z - m.z) < m.spec.radius + spec.radius)) continue
      if (visible(x, z, spec.height)) {
        if (fallback && !site) site = point
        continue
      }
      site = point
      break
    }
    return site ? place(type, site, from) : null
  }

  // One of them, right here, facing that way. body is how it is drawn, and how
  // is anything else about it. While it is led, that moves it: led(dt).
  function place(type, { x, z }, from, body = null, how = {}) {
    // A scripted guest can bring its own cast without changing the map's pool.
    const spec = how.spec ?? types[type]
    const monster = {
      type, spec, x, z, y: terrain?.elevation(x, z) ?? 0, facing: Math.atan2(from.x - x, from.z - z),
      health: spec.health * health, maxHealth: spec.health * health,
      cooldown: spec.cooldown * 0.5, flash: 0, pushX: 0, pushZ: 0, dead: false,
      age: 0, stride: 0, winding: 0, impact: 0, enraged: false, ...how,
    }
    monster.body = body ?? makeBody(type, monster)
    list.push(monster)
    monster.body?.sync(monster)
    return monster
  }

  function update(dt, { player, speed = 1, hurt = () => {} }) {
    time += dt
    makeBody.update?.(dt, player)
    for (const m of list) {
      const { spec } = m
      m.age += dt
      m.cooldown -= dt
      m.flash = Math.max(0, m.flash - dt)
      m.impact = Math.max(0, m.impact - dt)
      if (m.led) m.led(dt)
      if (m.led || m.down) { // on its way in, or beaten but not dead yet
        m.body?.sync(m)
        continue
      }
      // A scripted destination uses the same obstacle routing, without
      // directing the monster's ordinary blows at the player.
      if (m.winding && m.leader?.travel) {
        m.body.advanceAttack(m, Math.max(0, m.winding - dt))
        collide(m, spec.radius, solid, half)
        terrain?.limit(m, spec.radius)
      }
      const goal = m.goal ?? player
      let dx = goal.x - m.x, dz = goal.z - m.z
      const distance = Math.hypot(dx, dz)
      const reach = spec.radius + playerSpec.radius + spec.reach
      const clear = !m.goal && distance <= (spec.slam ?? reach) && segmentClear(boxes, m.x, m.z, player.x, player.z)
      m.enraged = Boolean(spec.slam && m.health <= spec.enrage * m.maxHealth)
      const haste = m.enraged ? spec.frenzy : 1
      if (m.winding > 0) {
        m.winding = Math.max(0, m.winding - dt * haste)
        if (!m.winding) {
          m.impact = spec.recovery ?? spec.windup
          m.cooldown = spec.cooldown / haste
          if (clear && (m.body?.reaches?.(m, player) ?? true)) hurt(spec.damage, m)
        }
      } else if (clear && distance <= reach && m.cooldown <= 0 && (!m.canAttack || m.canAttack())) {
        m.winding = spec.windup
        m.body?.aim?.(m, player)
      }

      const recovering = (spec.slam || m.leader) && m.impact > 0
      if (m.held > 0) m.held -= dt // told to wait where it is
      const moving = m.age >= monsters.spawn.rise && !m.winding && !recovering && !(m.held > 0) && (!clear || distance > reach * 0.8)
      if (moving && (!segmentClear(solid, m.x, m.z, goal.x, goal.z, spec.radius) ||
        (terrain && terrain.edge(m.x, m.z) < spec.radius + layout.grid.cell))) {
        const nav = routesFor(m)
        const field = nav.route(goal, time)
        // The player can be closer to a tree than the centre of the
        // nearest walkable cell. Take the final step toward the player.
        const step = field[nav.grid.index(m.x, m.z)] > 0 && nextStep(nav.grid, field, m.x, m.z)
        if (step) { dx = step.x - m.x; dz = step.z - m.z }
      } else if (moving && m.flank && distance > reach) {
        // Arc around the player only in open space. In a bottleneck keep
        // following the common route until the side path is clear again.
        const side = m.flank * Math.min(1, spec.spread / distance)
        const x = goal.x + dz * side, z = goal.z - dx * side
        if ((!terrain || terrain.edge(x, z) >= spec.radius) &&
            segmentClear(solid, m.x, m.z, x, z, spec.radius) &&
            segmentClear(solid, x, z, goal.x, goal.z, spec.radius)) {
          dx = x - m.x
          dz = z - m.z
        }
      }
      let length = Math.hypot(dx, dz) || 1
      let mx = dx / length, mz = dz / length
      // Spread out instead of stacking into one blob.
      for (const other of list) {
        if (other === m) continue
        const ox = m.x - other.x, oz = m.z - other.z
        const apart = Math.hypot(ox, oz)
        const room = (spec.radius + other.spec.radius) * (spec.separation ?? monsters.separation) + 0.2
        if (apart > 1e-6 && apart < room) {
          mx += ox / apart * (1 - apart / room) * 1.5
          mz += oz / apart * (1 - apart / room) * 1.5
        }
      }
      length = Math.hypot(mx, mz) || 1
      const pace = moving ? spec.speed * (spec.steady ? 1 : speed) * haste : 0
      const oldX = m.x, oldZ = m.z
      m.x += (mx / length * pace + m.pushX) * dt
      m.z += (mz / length * pace + m.pushZ) * dt
      const fade = Math.exp(-combat.pushDecay * dt)
      m.pushX *= fade
      m.pushZ *= fade
      collide(m, spec.radius, solid, half)
      if (terrain) {
        terrain.limit(m, spec.radius)
        m.y = terrain.elevation(m.x, m.z) + (m.leader ? m.up : 0)
      }
      const step = Math.hypot(m.x - oldX, m.z - oldZ)
      m.stride += step * 2 * Math.PI / spec.stride
      m.walk = Math.min(1, step / (spec.speed * dt || 1))
      const target = moving && step > 0 ? Math.atan2(mx, mz) : Math.atan2(goal.x - m.x, goal.z - m.z)
      const turn = target - m.facing
      if (!m.fixed) m.facing += Math.atan2(Math.sin(turn), Math.cos(turn)) * Math.min(1, dt * 12)
      m.body?.sync(m)
    }
  }

  function hit(m, damage, dx, dz, push) {
    if (m.dead || m.shielded) return false
    const length = Math.hypot(dx, dz) || 1
    // A planted slam stays centred on its warning ring.
    const weight = m.spec.weight ?? (m.spec.slam && m.winding ? 0 : monsters.types.runner.radius / m.spec.radius)
    m.pushX += dx / length * push * weight
    m.pushZ += dz / length * push * weight
    m.flash = combat.flash
    m.health = Math.max(m.healthFloor ?? -Infinity, m.health - damage)
    if (m.health > 0 || m.body?.holds?.(m)) return false
    remove(m)
    return true
  }
  // Gone from the fight.
  function remove(m) {
    m.dead = true
    list.splice(list.indexOf(m), 1)
    m.body?.remove(m)
  }

  function clear() {
    for (const m of list) m.body?.remove(m)
    list.length = 0
    routes.clear()
    makeBody.dispose?.()
  }

  // fence: the seal has gone, so keep them off the threshold.
  return { list, types, spawn, place, update, hit, remove, clear, chooseType, fence }
}

// Whether a point is hidden from the eye by tall cover or out of the view.
export function hiddenFrom(eye, boxes, inView, sightHeight) {
  return (x, z, height = 1) =>
    !inView(x, height / 2, z) || !segmentClear(boxes, eye.x, eye.z, x, z, 0, sightHeight)
}
