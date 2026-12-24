import { Vector3 } from 'three'
import { guide } from '../guide/settings.js'
import { createFlower } from '../models/flower.js'
import { createStones } from './stones.js'

// What her scenes need from the world: the stones he skips, her flower, the
// birds, and someone else. palms() is the group between her hands, music the
// map's, speaker plays sounds in 3D and actor is the clown.
export function createProps({ scene, sounds, place, palms, music = null, speaker = null, actor = null }) {
  const stones = createStones({ scene, sounds, place })
  const gift = createFlower({ toneMapped: false, height: 0.21 })
  gift.object.position.set(0, -0.17, 0.1)
  gift.object.scale.setScalar(1.45)
  const toward = new Vector3(), side = new Vector3()
  // Two trees full of birds, never far from him.
  let singing = true
  const trees = [[13, 6, -7], [-15, 7, 9]].map(([x, y, z]) => ({ x, y, z, at: { x: 0, y: 0, z: 0 }, song: null }))
  function sing(ear) {
    for (const { x, y, z, at, song } of trees) {
      Object.assign(at, { x: ear.x + x, y: ear.y + y, z: ear.z + z })
      if (singing && !song?.playing) trees.find(tree => tree.at === at).song = speaker?.play('birds', { at, loop: true, rise: 3 }) ?? null
    }
  }
  return {
    sounds, actor, sounds3d: speaker,
    // No birds and no music, from one moment to the next.
    hush() {
      singing = false
      for (const tree of trees) tree.song?.stop(0.04)
      music?.hush?.()
    },
    // Without her story, the day sounds as it always does.
    calm() {
      singing = false
      for (const tree of trees) tree.song?.stop(1)
      music?.hush?.(false)
    },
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
    update(dt, ear) {
      stones.update(dt)
      if (ear) sing(ear)
    },
    dispose: () => gift.dispose(),
  }
}
