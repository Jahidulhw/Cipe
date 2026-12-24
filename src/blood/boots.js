import { MathUtils } from 'three'
import { blood } from './settings.js'

const { atan2, cos, hypot, max, sin } = Math

// Once Cipe has stepped in blood his boots leave prints, fainter with every
// step. elsewhere(x, z) is how much of it lies there that isn't a mark.
export function createBoots({ marks, elsewhere = () => 0, spec = blood.boots }) {
  let wet = 0, side = 1, last = null
  return {
    get wet() { return wet },
    // at is where he stands, speed how fast he goes, and air whether he is
    // off the ground.
    update(at, speed, air) {
      last ??= { x: at.x, z: at.z }
      const dx = at.x - last.x, dz = at.z - last.z, far = hypot(dx, dz)
      if (far < MathUtils.lerp(...spec.stride, MathUtils.smoothstep(speed, 3.6, 6.4))) return
      Object.assign(last, { x: at.x, z: at.z })
      if (air || far > 3) return
      const yaw = atan2(dx, dz)
      side = -side
      const x = at.x + cos(yaw) * side * spec.apart, z = at.z - sin(yaw) * side * spec.apart
      const here = marks.level.amount ? max(marks.under(x, z), elsewhere(x, z)) : 0
      if (here > spec.wet) wet = max(wet, here)
      else if (wet > spec.least) {
        marks.print('boot', side, x, z, yaw, { wide: spec.wide, long: spec.long, strength: wet })
        wet *= spec.keeps
      }
    },
    clean() { wet = 0 },
  }
}
