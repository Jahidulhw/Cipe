import { Vector3 } from 'three'
import { guide } from '../guide/settings.js'
import { createFlower } from '../models/flower.js'
import { createStones } from './stones.js'

// What her scenes need from the world: the stones he skips and her flower.
// palms() is the group between her hands.
export function createProps({ scene, sounds, place, palms }) {
  const stones = createStones({ scene, sounds, place })
  const gift = createFlower({ toneMapped: false, height: 0.21 })
  gift.object.position.set(0, -0.17, 0.1)
  gift.object.scale.setScalar(1.45)
  const toward = new Vector3(), side = new Vector3()
  return {
    sounds,
    // His go, the way he looks, or hers.
    throwStone(from, view) {
      const { height, speed } = guide.tour.stones
      if (!view) {
        const { x, z } = place.pebbles
        toward.set(x + 5 - from.x, 0, z - 30 - from.z).normalize()
        return stones.throw({ x: from.x + toward.x * 0.3, y: place.elevation(from.x, from.z) + 0.6, z: from.z + toward.z * 0.3 },
          { x: toward.x, y: 0.02, z: toward.z }, { speed: speed * 0.86, sure: true })
      }
      toward.set(view.dx, view.dy, view.dz)
      side.set(-view.dz, 0, view.dx).normalize()
      const y = place.elevation(from.x, from.z) + height
      return stones.throw({ x: from.x + toward.x * 0.4 + side.x * 0.24, y, z: from.z + toward.z * 0.4 + side.z * 0.24 }, toward)
    },
    flower: {
      show(on) {
        if (on) palms().add(gift.object)
        else gift.object.removeFromParent()
      },
      // From her hands into his.
      give() { gift.object.removeFromParent() },
    },
    update: dt => stones.update(dt),
    dispose: () => gift.dispose(),
  }
}
