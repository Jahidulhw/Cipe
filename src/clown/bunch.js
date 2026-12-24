import { rayCapsule, nextStep } from '../world/space.js'
import { createBalloon } from './balloon.js'
import { clown } from './settings.js'

const { hypot } = Math

// His red balloons, tied up along a way. They are full of blood, and burst
// when Cipe comes near, or when he shoots one.
export function createBunch({ scene, ground, blood, speaker, count = clown.turn.balloons.count, spec = clown.turn.balloons }) {
  const all = Array.from({ length: count }, () => ({ balloon: createBalloon(), tied: { x: 0, y: -40, z: 0 }, up: false, wait: 0 }))
  let frames = 0
  for (const { balloon } of all) {
    scene.add(balloon.object)
    balloon.place(0, -40, 0)
  }
  function pop(one) {
    if (!one.up) return
    one.up = one.balloon.object.visible = false
    speaker?.play('pop', { at: { ...one.balloon.position } })
    blood?.burst(one.balloon.position, { size: spec.size, count: spec.drops })
  }
  return {
    get up() { return all.filter(one => one.up).length },
    // Tie them up here, [x, z] each.
    tie(places) {
      all.forEach((one, i) => {
        const place = places[i]
        one.up = one.balloon.object.visible = Boolean(place)
        if (!place) return
        const [x, z] = place, y = ground(x, z)
        Object.assign(one.tied, { x, y: y + 0.03, z })
        one.balloon.place(x, y + clown.balloon.string + clown.balloon.radius, z)
      })
    },
    update(dt, cipe) {
      if (frames < 4 && ++frames === 4) for (const one of all) one.balloon.object.visible = one.up
      for (const one of all) {
        if (!one.up && frames >= 4) continue
        one.balloon.update(dt, one.tied)
        const { x, z } = one.balloon.position
        if (one.up && cipe && hypot(x - cipe.x, z - cipe.z) < spec.near) pop(one)
      }
    },
    // For shots: how far along the ray one is, and what happens to it.
    rayDistance(origin, direction, limit) {
      let best = limit, hit = null
      for (const one of all) {
        if (!one.up) continue
        const t = rayCapsule(origin, direction, one.balloon.position, one.balloon.position, clown.balloon.radius * 1.2)
        if (t < best) {
          best = t
          hit = one
        }
      }
      this.aimed = hit
      return hit ? best : Infinity
    },
    aimed: null,
    hit() { if (this.aimed) pop(this.aimed) },
    clear() { for (const one of all) one.up = one.balloon.object.visible = false },
    dispose() { for (const { balloon } of all) balloon.dispose() },
  }
}

// Places along the shortest way from a point to the door: so many metres
// along it, and this far to one side and the other.
export function alongTheWay({ grid, reach }, from, metres, aside) {
  const places = []
  let { x, z } = from, walked = 0
  for (const goal of metres) {
    let dx = 0, dz = 0
    while (walked < goal) {
      const next = nextStep(grid, reach, x, z)
      if (!next || (next.x === x && next.z === z)) return places
      dx = next.x - x
      dz = next.z - z
      walked += hypot(dx, dz)
      x = next.x
      z = next.z
    }
    const d = hypot(dx, dz) || 1, side = places.length % 2 ? 1 : -1, p = [x - dz / d * aside * side, z + dx / d * aside * side]
    places.push(grid.blocked[grid.index(...p)] ? [x, z] : p)
  }
  return places
}
