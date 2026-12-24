import { bay, world } from '../../config.js'
import { edge, footing, groundRay, limit, scenery, speedAt } from './terrain.js'

export function layout(seed) {
  return {
    ...scenery(seed),
    size: world.size, cell: world.cell, door: { ...bay.entrance },
    terrain: { edge, elevation: footing, groundRay, limit, speedAt }, water: bay.sea,
    opaque: box => box.kind !== 'pane',
  }
}
