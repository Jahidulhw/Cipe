import { Group, MathUtils, Vector3 } from 'three'
import { createClown } from '../clown/rig.js'
import { clown } from '../clown/settings.js'
import { onHead, rayRods, rodsOf } from '../clown/stalker.js'
import { build } from './model.js'
import { truck } from './settings.js'

const { clamp, damp, lerp, smoothstep } = MathUtils
const { asin, atan2, max, min, sin } = Math

// The clown at the wheel. He folds himself into the cab, hangs one long arm
// out of the window and never takes his eyes off Cipe. Nothing hurts him.
export function createDriver({ vehicle, seed = 5, random = Math.random }) {
  const { seat: spec } = truck
  const seat = new Group(), rig = createClown({ build: 'tall', seed }), rods = rodsOf(rig, clown.builds.tall)
  const [x, y, z] = build.seat, long = 0.74 // from his shoulder to his elbow
  rig.paint.hide.alphaHash = rig.paint.glow.alphaHash = true
  seat.add(rig.root)
  vehicle.body.add(seat)
  // His legs are somewhere under the dashboard.
  for (const side of [-1, 1]) rig.bones['leg' + side].visible = false
  rig.root.children.at(-1).visible = false // and his shadow
  // What is on his gloves and his grin is hers.
  rig.paint.uniforms.blood.value = spec.stained
  const look = new Vector3(0, 1.8, 40), there = new Vector3()
  const state = { x: 0, z: 0, yaw: 0, kneel: 1, slump: 1, hunch: 1, look, drape: 1, drive: 1, hail: 0, bang: 0, sill: [1.9, 0, -0.4], knock: [0, 0, 0], wound: 0.5 }
  let out = spec.out[0], hail = 0, bangs = 0, knocked = 0

  // Up from his shoulder and over the edge of the door, and down from there.
  function reach() {
    const [edge, high] = spec.sill, at = vehicle.local(rig.bones['arm-1'].getWorldPosition(there))
    const up = clamp(atan2(edge + at.x, at.y - high), 1.65, 2.3), elbow = at.x - long * sin(up)
    state.sill = [up + out, out + 0.06, out - asin(clamp((-elbow - edge) / (long * 1.15), 0, 0.9))]
  }

  return {
    rig, seat, state,
    appear(amount) {
      seat.visible = amount > 0
      rig.paint.hide.opacity = rig.paint.glow.opacity = amount
    },
    get out() { return out },
    get knocked() { return knocked > 0 },
    // He waves for this long.
    wave(seconds) { hail = max(hail, seconds) },
    // He bangs on the door once.
    bang() { bangs = 0.13 },
    // A shot or a can: his head snaps round, and comes back just the same.
    knock(side) {
      knocked = truck.hits.head
      state.knock = [-0.35 - 0.3 * random(), side * lerp(0.5, 0.9, random()), side * lerp(0.35, 0.7, random())]
      rig.startle()
    },
    rayDistance: (origin, direction, limit) => seat.visible ? rayRods(rods, origin, direction, limit) : Infinity,
    isHead: (origin, direction) => onHead(rods, origin, direction),
    // cipe is where Cipe's eyes are, and near how close he is to him, from 0
    // to 1: he leans out further to see.
    update(dt, { cipe, near = 0, wound = 0.5 }) {
      hail -= dt
      bangs -= dt
      knocked -= dt
      out = damp(out, lerp(...spec.out, near), 2.2, dt)
      seat.position.set(x, y, z)
      seat.rotation.set(0, -spec.turn * smoothstep(near, 0, 1), out)
      seat.updateMatrixWorld(true)
      seat.worldToLocal(look.copy(cipe))
      reach()
      Object.assign(state, { hail: hail > 0 ? 1 : 0, bang: bangs > 0 ? 1 : 0, sharp: bangs > -0.1 && bangs < 0.13, wound })
      // Held there for a moment, and then he looks up again a jerk at a time.
      const held = min(1, max(0, knocked) / (truck.hits.head * 0.6)), left = dt > 0 && knocked < truck.hits.head * 0.6 ? Math.ceil(held * 5) / 5 : 1
      const [nod, spin, roll] = state.knock
      const shiver = knocked > 0 ? 0.05 * sin(knocked * 90) * left : 0
      rig.update(dt, { ...state, knock: knocked > 0 ? [nod * left, spin * left + shiver, roll * left] : [0, 0, 0] })
    },
    dispose() {
      seat.removeFromParent()
      rig.dispose()
    },
  }
}
