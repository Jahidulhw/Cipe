import { bay } from '../../config.js'
import { coast, elevation, pathOffset, surface } from './terrain.js'

// Keep the figure and loose coins on dry land.
export const loot = {
  trailOffset: pathOffset,
  allowed: (x, z) => z >= coast(x) + 1,
  coinHeight(x, z) {
    const grass = surface(x, z) > 0 && z - coast(x) > 9
    return Math.max(bay.sea, elevation(x, z) + (grass ? 0.18 : 0.045))
  },
}
