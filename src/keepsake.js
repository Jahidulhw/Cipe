import { MathUtils } from 'three'
import { keepsake as spec } from './config.js'

const { damp, lerp, smoothstep } = MathUtils
const { sin } = Math

// How much it flickers with the clown this many metres away, from 0 to 1.
export const nearness = metres => smoothstep(-metres, -spec.flicker.far, -spec.flicker.near)

// Keep the story prop and its dedicated inventory icon lit together.
export function createKeepsake({ flower, showSlot }) {
  let level = spec.glow.dim, time = 0
  return {
    // on is whether the flower is in its slot, glow how bright it should be and near
    // how close the clown is, from 0 to 1.
    update(dt, { on, glow = spec.glow.dim, near = 0 }) {
      time += dt
      const beat = sin(time * 9.1) + sin(time * 14.3 + 1) + 0.6 * sin(time * 23.7)
      level = damp(level, lerp(glow, beat > 0.2 ? spec.flicker.high : spec.flicker.low, near), near ? 20 : 4, dt)
      flower.shine(level)
      showSlot(on, level)
    },
  }
}
