import { MathUtils, Vector3 } from 'three'
import { rayCapsule, segmentClear } from '../world/space.js'
import { clown } from './settings.js'

const { damp, lerp } = MathUtils
const { atan2, cos, hypot, max, min, sin } = Math

// Where shots can hit someone built like this: rods from one joint to
// another, and how thick they are. up and over are heights above the joint.
export function rodsOf({ bones, shape }, { limb: l, girth: g, belly: b, head: h }) {
  const top = shape.eyes - shape.parts.head.pivot.y
  return [
    { from: bones.head, up: top - 0.1 * h, to: bones.head, over: top + 0.12 * h, r: 0.16 * h },
    { from: bones.chest, to: bones.head, over: -(0.06 * g + 0.6 * b), r: 0.125 * g + 0.7 * b },
    ...[-1, 1].flatMap(s => [
      { from: bones['leg' + s], to: bones['foot' + s], r: 0.07 * l }, { from: bones['arm' + s], to: bones['fore' + s], r: 0.06 * l }, { from: bones['fore' + s], to: bones['fingers' + s], r: 0.06 * l },
    ]),
  ]
}
const a = new Vector3(), b = new Vector3()
export function rayRods(rods, origin, direction, limit) {
  let best = limit, hit = false
  for (const rod of rods) {
    const t = rayCapsule(origin, direction, rod.from.localToWorld(a.set(0, rod.up ?? 0, 0)), rod.to.localToWorld(b.set(0, rod.over ?? 0, 0)), rod.r)
    if (t >= best) continue
    best = t
    hit = true
  }
  return hit ? best : Infinity
}
// Does that ray go through the head?
export const onHead = ([head], origin, direction) => rayRods([head], origin, direction, 200) < 200

// The clown himself as one of the horde, so he finds his way and strikes like
// the rest. The actor draws him.
export function clownBody({ actor, turn = 3.4 }) {
  const { state, rig } = actor, rods = rodsOf(rig, clown.builds.tall)
  let age = 0
  return {
    sync(m) {
      const dt = max(0, min(0.1, m.age - age)), off = m.facing - state.yaw
      age = m.age
      state.yaw += atan2(sin(off), cos(off)) * (1 - Math.exp(-turn * dt))
      Object.assign(state, {
        x: m.x, z: m.z, speed: (m.walk ?? 0) * m.spec.speed,
        raise: m.winding > 0 ? 1 : 0, strike: m.impact > 0 ? 1 : 0, hunch: damp(state.hunch ?? 0, m.winding > 0 ? 0.5 : 0.12, 5, dt),
      })
    },
    rayDistance: (origin, direction, limit) => rayRods(rods, origin, direction, limit),
    isHead: (origin, direction) => onHead(rods, origin, direction),
    remove() {},
  }
}

// He walks after Cipe and never hurries. But when nobody has him in sight for
// a moment, he is nearer than he could be. m is him in the horde, eyes what
// can be seen, and blood is this world's.
export function createStalker({ m, actor, eyes, layout, blood, random = Math.random, spec = clown.turn.stalk }) {
  const { grid, reach, boxes, half, terrain } = layout, { state, rig } = actor
  const drop = new Vector3(), way = new Vector3()
  let unseen = 0, time = 0, drips = 0, trail = 0, jumps = 0, waits = 0
  const open = ({ x, z }) => Math.abs(x) < half - 2 && Math.abs(z) < half - 2 && !grid.blocked[grid.index(x, z)] && Number.isFinite(reach[grid.index(x, z)]) && terrain.elevation(x, z) > (layout.water ?? -Infinity) + 0.4
  const hidden = (view, p) => !eyes.framed(view, p, 2.9, 0.12) || eyes.covered(view.position, p)

  // Somewhere nobody is looking, this near to Cipe. ahead looks for a place he
  // can step out from, on the way home.
  function nearer(cipe, view, home) {
    const far = lerp(...spec.near, min(1, time / spec.closing)), heading = atan2(home.x - cipe.x, home.z - cipe.z)
    view.getWorldDirection(way)
    const back = atan2(-way.x, -way.z) // away from where he looks
    const ahead = jumps >= 2 && hypot(home.x - cipe.x, home.z - cipe.z) > 30 && random() < spec.ahead
    for (let i = 0; i < 24; i++) {
      const angle = ahead && i < 14 ? heading + (random() - 0.5) * 1.1 : back + (random() - 0.5) * (1 + i * 0.09)
      const d = ahead && i < 14 ? lerp(11, 19, random()) : far * lerp(0.85, 1.25, random())
      const p = { x: cipe.x + sin(angle) * d, z: cipe.z + cos(angle) * d }
      if (!open(p) || !segmentClear(boxes, p.x, p.z, cipe.x, cipe.z, 0.3) || !hidden(view, p)) continue
      waits = ahead && i < 14 ? 0.6 : 0
      return p
    }
    return null
  }

  // He is there now, if there is a place like that.
  function slip(cipe, view, home) {
    const p = nearer(cipe, view, home)
    if (!p) return false
    jumps++
    unseen = 0
    Object.assign(m, p, { y: terrain.elevation(p.x, p.z), facing: atan2(cipe.x - p.x, cipe.z - p.z), pushX: 0, pushZ: 0, winding: 0, held: waits })
    Object.assign(state, p, { yaw: m.facing })
    return true
  }

  // His shoes print, and he drips as he goes.
  actor.onStep = (side, x, y, z, yaw) => blood?.marks.print('shoe', side, x, z, yaw, { wide: 0.1, long: 0.235, strength: 0.95 })
  return {
    get jumps() { return jumps },
    get unseen() { return unseen },
    slip,
    update(dt, { cipe, view, home }) {
      time += dt
      const gap = hypot(m.x - cipe.x, m.z - cipe.z), seen = !hidden(view, m)
      unseen = seen ? 0 : unseen + dt
      if (unseen > spec.unseen && gap > spec.near[0] * 1.3 && !slip(cipe, view, home)) unseen -= 0.15
      if (!blood?.marks.level.amount) return
      drips -= dt
      if (drips < 0) {
        drips = lerp(0.08, 0.3, random())
        blood.spray?.drip(random() < 0.75 ? rig.fingertip(random() < 0.5 ? -1 : 1, drop) : rig.chin(drop), 1.1)
      }
      trail -= dt * state.speed
      if (trail < 0) {
        trail = lerp(0.25, 0.8, random())
        const side = random() < 0.5 ? -1 : 1, wide = lerp(0.035, 0.11, random() ** 2)
        blood.marks.add('drop', m.x + cos(state.yaw) * side * 0.3, m.z - sin(state.yaw) * side * 0.3, { wide, long: wide * 1.2 })
      }
    },
    leave() { actor.onStep = null },
  }
}
