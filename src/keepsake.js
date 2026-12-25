import { MathUtils } from 'three'
import { keepsake as spec } from './config.js'

const { damp, lerp, smoothstep } = MathUtils
const { sin } = Math

// How much it flickers with the clown this many metres away, from 0 to 1.
export const nearness = metres => smoothstep(-metres, -spec.flicker.far, -spec.flicker.near)

// Keep the story prop and its dedicated inventory icon lit together.
export function createKeepsake({ flower, showSlot }) {
  let level = spec.glow.dim, time = 0
  // The story can put it in his palm. Let him stow it without changing
  // the story or adding anything to the inventory of throwable items.
  let available = false, held = false, scripted = false
  return {
    get held() { return held },
    get time() { return time },
    handleKey(code) {
      if (code !== 'Digit6' || !available) return false
      held = !held
      return true
    },
    stow() { held = false },
    update(dt, { on, inHand = false, glow = spec.glow.dim, near = 0 }) {
      available = on || inHand
      if (!available || inHand !== scripted) held = inHand
      scripted = inHand
      time += dt
      const beat = sin(time * 9.1) + sin(time * 14.3 + 1) + 0.6 * sin(time * 23.7)
      level = damp(level, lerp(glow, beat > 0.2 ? spec.flicker.high : spec.flicker.low, near), near ? 20 : 4, dt)
      if (held) flower.update(dt)
      flower.shine(level)
      showSlot(available, level, held)
    },
  }
}
