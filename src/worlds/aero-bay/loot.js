import { bay } from '../../config.js'
import { coast, elevation, surface } from './terrain.js'

// The original site rules for the figure and loose piles. Monster drops
// can still land in the shallows.
export const loot = {
  allowed: (x, z) => z >= coast(x) + 1,
  coinHeight(x, z) {
    const grass = surface(x, z) > 0 && z - coast(x) > 9
    return Math.max(bay.sea, elevation(x, z) + (grass ? 0.18 : 0.045))
  },
}
