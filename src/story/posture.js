import { MathUtils } from 'three'
import { player, seat as chair } from '../config.js'

const { damp, lerp, smootherstep } = MathUtils

// How he sits down, gets up and kneels in the world, always slowly. It moves
// his eyes, and says how far into each pose his body is.
export function createPosture({ sitTime = 0.9, kneelEye = 0.98 } = {}) {
  let sit = 0, low = 0, seat = null, from = null
  return {
    get sit() { return smootherstep(sit, 0, 1) },
    get low() { return low },
    get facing() { return seat ? seat.yaw + Math.PI : 0 },
    get busy() { return sit > 0 },
    // Moves position's x and z while he sits. Returns how high his eyes are
    // above the ground, standing being the usual.
    update(dt, body, position, elevation) {
      if (body.seat && !seat) {
        seat = body.seat
        from = { x: position.x, z: position.z }
      }
      // He gets up in front of it.
      if (!body.seat && seat && sit === 1) from = { x: seat.x - 0.62 * Math.sin(seat.yaw), z: seat.z - 0.62 * Math.cos(seat.yaw) }
      sit = Math.min(1, Math.max(0, sit + (body.seat ? dt : -dt) / sitTime))
      low = damp(low, body.low, 2.6, dt)
      if (Math.abs(low - body.low) < 0.002) low = body.low
      const standing = player.eyeHeight - low * (player.eyeHeight - kneelEye)
      if (!seat) return standing
      const u = smootherstep(sit, 0, 1)
      position.x = lerp(from.x, seat.x, u)
      position.z = lerp(from.z, seat.z, u)
      const floor = elevation(position.x, position.z)
      const eye = lerp(standing, seat.y + chair.eye - floor, u)
      if (!body.seat && sit === 0) seat = null
      return eye
    },
    reset() {
      sit = low = 0
      seat = null
    },
  }
}
