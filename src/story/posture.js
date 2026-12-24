import { MathUtils } from 'three'
import { player, seat as chair } from '../config.js'

const { lerp, smootherstep } = MathUtils
const { max, min, PI, sin, cos } = Math

// How he sits down, kneels and gets up in the world, always slowly. It moves
// his eyes, and says how far into each pose his body is.
export function createPosture({ sitTime = 0.9, kneelTime = 1.25, kneelEye = 0.98 } = {}) {
  let sit = 0, bow = 0, seat = null, spot = null, from = null
  const low = () => smootherstep(bow, 0, 1)
  return {
    get sit() { return smootherstep(sit, 0, 1) },
    get low() { return low() },
    get facing() { return (seat ?? spot)?.yaw + PI },
    // Not on his feet, so he can't walk.
    get busy() { return Boolean(seat || spot) },
    // Down on his knees at once, or on his feet.
    drop(to = 1) { bow = to },
    // Moves position's x and z while he sits down or kneels at a place.
    // Returns how high his eyes are above the ground, standing being the
    // usual.
    update(dt, body, position, elevation) {
      const here = () => ({ x: position.x, z: position.z })
      if (body.seat && !seat) {
        seat = body.seat
        from = here()
      }
      if (body.kneel && spot !== body.kneel) {
        spot = body.kneel
        from = { ...here(), bow: low() }
      }
      // He gets up in front of it.
      if (!body.seat && seat && sit === 1) from = { x: seat.x - 0.62 * sin(seat.yaw), z: seat.z - 0.62 * cos(seat.yaw) }
      sit = min(1, max(0, sit + (body.seat ? dt : -dt) / sitTime))
      const goal = body.kneel ? 1 : body.low
      bow = goal > bow ? min(goal, bow + dt / kneelTime) : max(goal, bow - dt / kneelTime)
      const standing = player.eyeHeight - low() * (player.eyeHeight - kneelEye)
      body.bowed = low()
      if (spot) {
        // Over to it on the way down. He gets up where he is.
        if (body.kneel) {
          const u = from.bow > 0.9 ? min(1, (from.time = (from.time ?? 0) + dt) / kneelTime) : bow
          const k = smootherstep(u, 0, 1)
          position.x = lerp(from.x, spot.x, k)
          position.z = lerp(from.z, spot.z, k)
        } else if (bow === 0) spot = null
        return standing
      }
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
      sit = bow = 0
      seat = spot = null
    },
  }
}
