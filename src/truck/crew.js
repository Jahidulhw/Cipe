import { MathUtils, Vector3 } from 'three'
import { player as playerSpec, truckChase } from '../config.js'
import { truck } from './settings.js'

const { clamp, lerp, smoothstep } = MathUtils
const { atan2, hypot, max, sin } = Math

// The first notes of the guide's tune, one for each.
const notes = [-5, 0, 2, 4, 0, -3]

// Who is in the back of the truck: first their eyes, and then all of them,
// one after another. trip puts them into the fight.
export function createCrew({ vehicle, trip, bodies, speaker, bits, horn, spots, ground, crew, assisted = false, random = Math.random }) {
  const { hop, dens, exit, stop } = truck
  const { attackers, flanks, retry } = truckChase
  const inside = crew.map((type, i) => ({ type, i, den: dens[i % dens.length], lit: 0, blink: 1 + 2 * random() })), out = []
  const edge = new Vector3(), deep = new Vector3(), here = new Vector3()
  const taken = []

  // Reserve a place from the first warning through the end of the strike.
  function canAttack() {
    let active = 0
    for (const m of out) if (!m.dead && (m.winding || m.impact)) active++
    return active < attackers
  }

  // The best place to land that nobody is standing on, and never on Cipe. The
  // ones that were used longest ago come first.
  function choose(player) {
    const far = ([x, z]) => hypot(x - player.x, z - player.z), clear = spots.filter(spot => far(spot) > hop.clear)
    clear.sort((a, b) => taken.lastIndexOf(a) - taken.lastIndexOf(b))
    const free = spot => !taken.slice(-2).includes(spot) && !trip.list.some(m => !m.led && hypot(spot[0] - m.x, spot[1] - m.z) < hop.apart * 0.8)
    const spot = clear.find(free) ?? clear[0] ?? spots.reduce((a, b) => far(b) > far(a) ? b : a)
    taken.push(spot)
    return spot
  }
  const wake = (m, player) => {
    m.led = null
    Object.assign(m, { up: 0, kneel: 0, raise: 0, hunch: undefined, shade: 1, held: 0.12, cooldown: m.spec.cooldown * 0.4, facing: atan2(player.x - m.x, player.z - m.z) })
  }
  function dust(x, z, much = 1) {
    for (let i = 0; i < 4 * much; i++) bits.puff(here.set(x + (random() - 0.5) * 0.7 * much, ground(x, z) + 0.08, z + (random() - 0.5) * 0.7 * much), { up: 0.12, size: 0.2 * much, grows: 2, life: 0.9, tone: 0xb3aca0, thick: 0.34, slows: 3 })
  }

  // One of them, step by step: up to the edge, down on its heels, through the
  // air and onto its feet. big gets stuck in the doorway on the way.
  function lead(m, spot, player, big) {
    const { floor, steps, crouch, flies, lands, high } = hop, from = m.den
    const landing = ground(...spot)
    const walk = big ? 0.55 : steps, wedged = big ? stop.stuck : 0, air = big ? flies * 1.25 : flies
    let t = 0, pushes = 0, gone = false
    return dt => {
      t += dt
      const yaw = vehicle.root.rotation.y + Math.PI
      vehicle.world(edge.set(from[0] * (big ? 0 : 0.8), floor, big ? exit.stuck : exit.edge), edge)
      vehicle.world(deep.set(from[0], floor, exit.inside), deep)
      const ready = walk + wedged + crouch, share = clamp((t - ready) / air, 0, 1)
      if (t < ready) {
        const k = smoothstep(t, 0, walk), squeeze = big ? clamp((t - walk) / wedged, 0, 1) : 0
        here.lerpVectors(deep, edge, k)
        if (big && squeeze > 0 && squeeze < 1) {
          // Out as far as its belly, three times, and back.
          const heave = max(0, sin(squeeze * Math.PI * 3)), n = Math.floor(squeeze * 3)
          vehicle.world(here.set(0, floor, exit.stuck - 0.22 * heave - 0.08 * n), here)
          if (n >= pushes) {
            pushes = n + 1
            speaker.play('strain', { at: { x: here.x, y: 1.6, z: here.z }, plain: true, speed: 0.85 + 0.17 * n })
            speaker.play('creak', { at: { x: here.x, y: 1, z: here.z }, plain: true, volume: 0.8 })
            vehicle.kick((n % 2 ? 1 : -1) * 0.5, 0.16, -0.3)
          }
          m.facing = yaw + 0.3 * sin(t * 19) * heave
        } else m.facing = yaw
        Object.assign(m, {
          x: here.x, z: here.z, y: here.y, walk: t < walk ? 0.45 : 0, raise: big && squeeze > 0 ? 0.35 : 0,
          kneel: big ? 0.75 : 0.62 * smoothstep(t, walk, ready), hunch: big ? 1 : 0.55, shade: lerp(0.03, big ? 0.6 : 0.5, k),
        })
      } else if (share < 1) {
        if (!gone) {
          gone = true
          speaker.play(big ? 'cork' : 'squeak', { at: { x: edge.x, y: 1.4, z: edge.z }, plain: true, speed: big ? 0.9 : 1.2 + 0.3 * random() })
          speaker.play('whoosh', { at: { x: edge.x, y: 1.4, z: edge.z }, plain: true, volume: 0.6 })
          vehicle.kick((random() - 0.5) * 0.4, big ? -0.3 : -0.07, big ? 1.3 : 0.45)
          m.leaves = { x: edge.x, y: edge.y, z: edge.z }
        }
        const { x, y, z } = m.leaves
        Object.assign(m, {
          x: lerp(x, spot[0], share), z: lerp(z, spot[1], share), y: lerp(y, landing, share ** 1.6) + high * (big ? 1.5 : 1) * 4 * share * (1 - share),
          facing: atan2(spot[0] - x, spot[1] - z), walk: 0, raise: 1, kneel: 0.35 * (1 - share), hunch: 0.1, shade: lerp(big ? 0.6 : 0.5, 1, smoothstep(share, 0, 0.35)),
        })
      } else {
        if (m.shielded) {
          m.shielded = false // feet down, even while still settling
          dust(spot[0], spot[1], big ? 2.2 : 1)
          const at = { x: spot[0], y: landing + 0.1, z: spot[1] }
          speaker.play('land', { at, plain: true, speed: big ? 0.7 : 1.1, volume: big ? 1.5 : 0.9 })
          if (!big) speaker.play('squeak', { at, plain: true, speed: 1.5 })
        }
        const settle = clamp((t - ready - air) / (lands * (big ? 1.7 : 1)), 0, 1)
        Object.assign(m, { x: spot[0], z: spot[1], y: landing, raise: 0, kneel: 0.7 * (1 - settle) ** 2, hunch: lerp(1, 0.3, settle), shade: 1, facing: atan2(player.x - spot[0], player.z - spot[1]) })
        if (settle === 1) wake(m, player)
      }
      m.up = max(0, m.y - ground(m.x, m.z))
    }
  }

  return {
    inside, out,
    // How many of them are still fighting.
    get left() { return out.filter(m => !m.dead).length },
    // The next pair of eyes opens, with a note. Returns whether there was one.
    look() {
      const one = inside.find(({ lit }) => !lit)
      if (!one) return false
      one.lit = 0.001
      speaker.play('note', { at: horn, speed: 2 ** (notes[one.i % notes.length] / 12), volume: 0.8 })
      return true
    },
    // The next one comes out.
    send(player) {
      const one = inside.shift()
      if (!one) return null
      const big = one.type === 'jack', spot = choose(player)
      const at = vehicle.world(here.set(one.den[0], hop.floor, exit.inside))
      const base = truck.monsters[one.type]
      const leader = one.i === 0 ? truckChase.leaders[one.type] : null
      const spec = leader || assisted ? { ...base } : base
      if (assisted) {
        spec.speed *= retry
        spec.damage *= retry
      }
      if (leader) {
        spec.windup = leader.windup
        spec.reach = leader.range - spec.radius - playerSpec.radius
        spec.cooldown += truckChase.leaderPause
      }
      const m = trip.place(one.type, at, bodies(one.type), {
        spec, leader, shielded: true, canAttack, flank: flanks[one.i % flanks.length],
        age: 5, up: at.y - ground(at.x, at.z), y: at.y, shade: 0.03, den: one.den,
      })
      m.led = lead(m, spot, player, big)
      out.push(m)
      vehicle.stares[one.i * 2].on = vehicle.stares[one.i * 2 + 1].on = 0
      return m
    },
    // Two small lights each, that blink.
    update(dt) {
      for (const one of inside) {
        const [x, y, z] = one.den
        if (one.lit) one.lit = Math.min(1, one.lit + dt * 5)
        one.blink -= dt
        if (one.blink < -0.12) one.blink = 0.6 + 2.6 * random()
        const on = one.lit * (one.blink < 0 ? 0 : 1) * (0.86 + 0.14 * sin(one.blink * 40))
        for (const k of [0, 1]) {
          const eye = vehicle.stares[one.i * 2 + k], wide = one.type === 'jack' ? 0.085 : 0.058
          eye.color = truck.monsters[one.type].eyes
          eye.at.set(x + (k ? wide : -wide), y + 0.012 * sin(one.blink * 5 + one.i), z)
          eye.on = on
        }
      }
    },
  }
}
