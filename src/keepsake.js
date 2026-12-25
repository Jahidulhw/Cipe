import { MathUtils } from 'three'
import { keepsake as spec } from './config.js'

const { damp, lerp, smoothstep } = MathUtils
const { sin } = Math

// How much it flickers with the clown this many metres away, from 0 to 1.
export const nearness = metres => smoothstep(-metres, -spec.flicker.far, -spec.flicker.near)

// Pip's flower on Cipe: tucked under his collar for everyone else, and at the
// edge of his own view. Both share the materials of the one in his fist, so it
// is the same flower with the same light. chest is a frame on his body, and rig
// what he sees of his own hands.
export function createKeepsake({ flower, chest, rig }) {
  const pin = ({ at, turn, size = 1 }, parent) => {
    const object = flower.object.clone()
    object.position.set(...at)
    object.rotation.set(...turn)
    object.scale.setScalar(size)
    object.visible = false
    parent.add(object)
    return object
  }
  const worn = pin(spec.worn, chest), seen = pin(spec.view, rig)
  worn.traverse(node => node.layers.set(1))
  let level = spec.glow.dim, time = 0
  return {
    get shown() { return worn.visible },
    // on is whether he wears it, glow how bright it should be and near
    // how close the clown is, from 0 to 1.
    update(dt, { on, glow = spec.glow.dim, near = 0 }) {
      worn.visible = seen.visible = on
      time += dt
      const beat = sin(time * 9.1) + sin(time * 14.3 + 1) + 0.6 * sin(time * 23.7)
      level = damp(level, lerp(glow, beat > 0.2 ? spec.flicker.high : spec.flicker.low, near), near ? 20 : 4, dt)
      flower.shine(level)
    },
  }
}
