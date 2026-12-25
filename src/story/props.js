import { Vector3 } from 'three'
import { keepsake as carried } from '../config.js'
import { guide } from '../guide/settings.js'
import { createFlower } from '../models/flower.js'
import { createLight } from './light.js'
import { createStones } from './stones.js'

// What her scenes need from the world: the stones he skips, her flower, the
// birds, and someone else. palms() is the group between her hands, music the
// map's, speaker plays sounds in 3D and actor is the clown. blood is this
// world's, look its lights, keepsake the flower in his hand, and stain() puts
// blood on his own hands.
export function createProps({ scene, sounds, place, palms, music = null, speaker = null, actor = null, eyes = null, blood = null, look = null, keepsake = null, stain = () => {} }) {
  const stones = createStones({ scene, sounds, place })
  const gift = createFlower({ toneMapped: false, height: carried.height, daylight: carried.daylight, bloody: true })
  const light = createLight({ scene })
  gift.object.position.set(0, -0.17, 0.1)
  gift.object.scale.setScalar(1.45)
  // In the world from the start, so it is ready to be drawn.
  gift.object.visible = false
  scene.add(gift.object)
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
    sounds, actor, blood, light, eyes, sounds3d: speaker,
    held: 0, // how far up in his arms she is
    trip: null, bunch: null, // what the game can do for her story, and the balloons on the way home
    camera: null, // what he sees with
    her: null, // her rig
    framed(spot) { return this.camera && eyes ? eyes.framed(this.camera, spot, 2.9, 0.08) : false },
    // A shadow over her, and her colours going, from 0 to 1.
    shade(level) { if (this.her) this.her.shade.value = level },
    fade(level) { if (this.her) this.her.fade.value = level },
    // The day gets darker, from 0 to 1.
    gloom: level => look?.gloom?.(level),
    // She has been hit: a little blood in the grass beside her and on the
    // flower he dropped. at(ahead, across) is a place around her.
    wound(at) {
      const { marks } = blood, side = Math.atan2(at(0, 1).x - at(0).x, at(0, 1).z - at(0).z)
      const lie = at(0, -0.02), fell = at(-0.72, 0.3), near = at(-0.3, -0.86)
      marks.press(lie.x, lie.z, { yaw: side, wide: 0.42, long: 0.8, keep: true })
      marks.press(fell.x, fell.z, { yaw: side, wide: 0.26, long: 0.3, keep: true })
      marks.add('splat', near.x, near.z, { wide: 0.34, keep: true, yaw: side + 2.6, strength: 0.95 })
      marks.add('splat', fell.x, fell.z, { wide: 0.2, keep: true, yaw: side - 0.8, strength: 0.9 })
      for (const [a, r, wide] of [[-0.62, -0.5, 0.05], [-0.95, -0.2, 0.04], [-0.98, 0.42, 0.045], [-1.3, 0.06, 0.032], [-0.5, -1.3, 0.05], [0.42, -0.95, 0.045], [-1.62, -0.24, 0.03]]) {
        const spot = at(a, r)
        marks.add('drop', spot.x, spot.z, { wide, keep: true })
      }
      gift.object.position.set(fell.x, place.elevation(fell.x, fell.z) + 0.035, fell.z)
      gift.object.rotation.set(0, side + 0.5, 1.36, 'YXZ')
      gift.stain(0.62)
      gift.object.visible = true
      scene.add(gift.object)
    },
    // And after: it has spread through the grass, over the flower, and up
    // his sleeves.
    after(at) {
      const { marks } = blood, side = Math.atan2(at(0, 1).x - at(0).x, at(0, 1).z - at(0).z)
      const under = at(0.06, -0.16)
      marks.pool(under.x, under.z, { size: 0.95, seconds: 15, keep: true, yaw: side })
      for (const [a, r, wide] of [[0.3, -1.0, 0.5], [-0.55, 0.62, 0.42], [-0.2, -1.5, 0.36]]) {
        const spot = at(a, r)
        marks.add('splat', spot.x, spot.z, { wide, keep: true, from: 0.5, grow: 9, strength: 0.95 })
      }
      gift.stain(1)
      gift.shine(carried.glow.dim)
      keepsake?.stain(1)
      stain(1)
    },
    // No birds and no music, from one moment to the next.
    hush() {
      singing = false
      for (const tree of trees) tree.song?.stop(0.04)
      music?.hush?.()
    },
    // Without her story it is a day like any other, and nothing is left of
    // the clown or of what he did.
    clear() {
      singing = false
      for (const tree of trees) tree.song?.stop(1)
      music?.hush?.(false)
      actor?.vanish()
      actor?.take()
      actor?.watch(null)
      light.out()
      gift.object.visible = false
      this.shade(0)
      this.fade(0)
      this.gloom(0)
      blood?.shade?.(null)
      blood?.clear?.()
      keepsake?.stain(0)
      stain(0)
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
      get lies() { return gift.object.visible },
      show(on) {
        gift.object.visible = on
        if (on) palms().add(gift.object)
      },
      // From her hands into his.
      give() { gift.object.visible = false },
    },
    update(dt, ear) {
      if (gift.object.visible) gift.update(dt)
      stones.update(dt)
      this.bunch?.update(dt, ear)
      if (ear) sing(ear)
    },
    dispose() {
      this.bunch?.dispose()
      gift.object.removeFromParent()
      gift.dispose()
      light.dispose()
    },
  }
}
