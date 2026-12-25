import { MathUtils } from 'three'
import { createEyes } from '../clown/eyes.js'
import { bay, world } from '../config.js'
import { collide } from '../world/space.js'
import { coast, wallLine } from '../worlds/aero-bay/terrain.js'

const { asin, atan2, cos, hypot, sin } = Math
const wrap = angle => atan2(sin(angle), cos(angle))

// What the guide knows about the map she shows him: where the door is, how
// the ground runs, and the sights. Each sight is an upright cylinder.
export function createPlace(layout) {
  const { door, terrain, boxes, half } = layout, eyes = createEyes(layout)
  const { plaza, garden, hall, turbines, skyline, sea, cottage, bench } = bay
  const upright = (x, z, r, low, high, look = (low + high) / 2) => ({ x, z, r, low, high, y: look })
  const sights = {
    garden: [upright(garden.x, garden.z, garden.radius + 1, garden.y, garden.y + 22)],
    hall: [upright(hall.x, hall.z, hall.w / 2 + 1, hall.y, hall.y + hall.height + 2)],
    // The part of a turbine that turns.
    wind: turbines.map(([x, z, h]) => upright(x, z, h * 0.4, terrain.elevation(x, z) + h * 0.55, terrain.elevation(x, z) + h * 1.4)),
    tower: [upright(skyline.x, skyline.z, skyline.radius * 1.6, 0, skyline.height)],
    globe: [upright(plaza.x, plaza.z, 4.4, plaza.y + 1, plaza.y + 10.5, plaza.y + 6)],
    door: [upright(door.x, door.z, world.door.width / 2 + world.door.frame, 0, world.door.height)],
    spot: [upright(cottage.x, cottage.z, cottage.radius + 0.6, terrain.elevation(cottage.x, cottage.z), terrain.elevation(cottage.x, cottage.z) + 4)],
  }
  let point = null

  return {
    door, edge: world.door.width / 2 + world.door.frame, thick: 0.12,
    elevation: terrain.elevation,
    globe: { x: plaza.x, y: plaza.y + 6, z: plaza.z },
    sea, coast,
    pebbles: bay.pebbles,
    // Places past the globe. A point on the sea wall, so far up the beach
    // from its middle, and one by the bench, across it and out in front.
    wall: (x, inland = 0) => ({ x, y: terrain.elevation(x, wallLine(x)) + 0.4, z: wallLine(x) + inland }),
    bench: {
      ...bench, y: terrain.elevation(bench.x, bench.z),
      at: (across, ahead) => ({
        x: bench.x + across * cos(bench.yaw) - ahead * sin(bench.yaw),
        z: bench.z - across * sin(bench.yaw) - ahead * cos(bench.yaw),
      }),
    },
    loss: bay.tour.loss, cottage,
    // Which way from p there is more room to be pushed, along side (1) or
    // against it (-1).
    openSide(p, side, far) {
      const stuck = way => {
        const goal = { x: p.x + side.x * way * far, z: p.z + side.z * way * far }, moved = { ...goal }
        collide(moved, 0.3, boxes, half)
        return hypot(moved.x - goal.x, moved.z - goal.z)
      }
      return stuck(-1) < stuck(1) - 0.05 ? -1 : 1
    },
    clear(p) {
      collide(p, 0.2, boxes, half)
      terrain.limit(p, 0.2)
    },
    // Does something hide this point from there?
    hides: (from, p) => eyes.covered(from, p, p.y - terrain.elevation(p.x, p.z), 1),
    // The sight at the middle of a view, or null. view is a place to look
    // from and a direction, as { x, y, z, dx, dy, dz }.
    sightAt(view) {
      const heading = atan2(view.dx, view.dz), pitch = asin(MathUtils.clamp(view.dy, -1, 1))
      const ray = [view, { x: view.dx, y: view.dy, z: view.dz }]
      // Of those he might mean, the one he looks most nearly at the middle of.
      let best = null, least = 1, nearest = 0
      for (const [name, all] of Object.entries(sights)) for (const s of all) {
        const dx = s.x - view.x, dz = s.z - view.z, d = hypot(dx, dz)
        if (d < s.r + 1.5) continue
        const low = atan2(s.low - view.y, d), high = atan2(s.high - view.y, d)
        const aside = Math.abs(wrap(atan2(dx, dz) - heading)) / (atan2(s.r, d) + 0.035)
        const above = Math.abs(pitch - (low + high) / 2) / ((high - low) / 2 + 0.035)
        const off = Math.max(aside, above)
        if (off > least) continue
        best = name
        least = off
        nearest = d
        point = s
      }
      // Hidden by a hill in between, he is only looking at the hill.
      const { groundRay } = terrain
      if (best && groundRay(...ray, nearest - point.r) >= nearest - point.r - 1) return best
      if (!best && pitch > 0.4) {
        point = { x: view.x + view.dx * 60, y: view.y + view.dy * 60, z: view.z + view.dz * 60 }
        return 'sky'
      }
      if (view.dy < -0.01) {
        const reach = (sea - view.y) / view.dy
        const x = view.x + view.dx * reach, z = view.z + view.dz * reach
        if (reach < 260 && z < coast(x) - 3 && groundRay(...ray, reach) >= reach - 1) {
          point = { x, y: sea, z }
          return 'sea'
        }
      }
      return null
    },
    // Where that last sight is.
    get sight() { return point },
  }
}
