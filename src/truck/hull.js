import { Vector3 } from 'three'
import { rayCapsule } from '../world/space.js'
import { build, stuff } from './model.js'
import { truck } from './settings.js'

const { abs, cos, hypot, max, min, sin, sqrt } = Math

// How far along a ray one of these triangles is, from either side.
export function rayTriangles(points, o, d, limit = Infinity) {
  let best = limit
  for (let i = 0; i < points.length; i += 9) {
    const ax = points[i], ay = points[i + 1], az = points[i + 2]
    const ux = points[i + 3] - ax, uy = points[i + 4] - ay, uz = points[i + 5] - az, vx = points[i + 6] - ax, vy = points[i + 7] - ay, vz = points[i + 8] - az
    const px = d.y * vz - d.z * vy, py = d.z * vx - d.x * vz, pz = d.x * vy - d.y * vx, det = ux * px + uy * py + uz * pz
    if (abs(det) < 1e-9) continue
    const tx = o.x - ax, ty = o.y - ay, tz = o.z - az, u = (tx * px + ty * py + tz * pz) / det
    if (u < 0 || u > 1) continue
    const qx = ty * uz - tz * uy, qy = tz * ux - tx * uz, qz = tx * uy - ty * ux, v = (d.x * qx + d.y * qy + d.z * qz) / det
    if (v < 0 || u + v > 1) continue
    const t = (vx * qx + vy * qy + vz * qz) / det
    if (t >= 0 && t < best) best = t
  }
  return best
}
// And how far a box is, given two of its corners, or a ball that may be
// squashed: r is its size along x, y and z.
export function rayBox([low, high], o, d, limit = Infinity) {
  let near = 0, far = limit
  for (const [i, axis] of ['x', 'y', 'z'].entries()) {
    if (abs(d[axis]) < 1e-12) {
      if (o[axis] < low[i] || o[axis] > high[i]) return Infinity
      continue
    }
    const a = (low[i] - o[axis]) / d[axis], b = (high[i] - o[axis]) / d[axis]
    near = max(near, min(a, b))
    far = min(far, max(a, b))
    if (near > far) return Infinity
  }
  return near
}
export function rayBall({ x, y, z }, [rx, ry, rz], o, d) {
  const ox = (o.x - x) / rx, oy = (o.y - y) / ry, oz = (o.z - z) / rz, dx = d.x / rx, dy = d.y / ry, dz = d.z / rz
  const a = dx * dx + dy * dy + dz * dz, b = ox * dx + oy * dy + oz * dz, under = b * b - a * (ox * ox + oy * oy + oz * oz - 1)
  if (under < 0) return Infinity
  const t = (-b - sqrt(under)) / a
  return t >= 0 ? t : Infinity
}
// How near a ray passes to a point, and how far along it that is.
function passes(p, o, d) {
  const x = p.x - o.x, y = p.y - o.y, z = p.z - o.z, along = x * d.x + y * d.y + z * d.z
  return { along, off: hypot(x - d.x * along, y - d.y * along, z - d.z * along) }
}

const same = (a, b) => ({ x: a[0], y: a[1], z: a[2], ...b })
const nose = same(build.nose), key = { x: build.key[0], y: build.key[1] + 0.46, z: build.key[2] }, scoop = same(build.scoop)
const cone = [{ x: scoop.x + 0.03, y: scoop.y + 0.24, z: scoop.z }, { x: scoop.x + 0.11, y: scoop.y + 0.68, z: scoop.z - 0.07 }]
const leaves = [1, -1].map(side => ({ side, box: [[side > 0 ? 0.01 : -build.doors.wide, build.doors.low, build.doors.z - 0.03], [side > 0 ? build.doors.wide : -0.01, build.doors.high, build.doors.z + 0.025]] }))

// What a shot or a fist hits of the truck. o and d are the ray as the truck
// sees it. Small things count as a little bigger than they are. Returns null,
// or how far it is, what it is (one of the names below), which one, and the
// point with the doors shut, for the dent.
export function strikeTruck({ hull, lamps, bulbs }, { open = [0, 0], tires, broken, out }, o, d, limit = Infinity) {
  if (rayBox(build.bounds, o, d, limit) === Infinity) return null
  const { hits } = truck
  let best = { t: limit, what: null, i: 0, at: null }
  const found = (t, what, i = 0, at = null) => { if (t < best.t) best = { t, what, i, at } }
  for (const { kind, points } of hull) found(rayTriangles(points, o, d, best.t), kind === stuff.cloth ? 'cloth' : kind === stuff.lamp ? 'glass' : 'shell')
  for (const box of build.boxes) found(rayBox(box, o, d, best.t), 'shell')
  // The doors, each turned the way it hangs now.
  leaves.forEach(({ side, box }, i) => {
    const turn = -side * open[i], c = cos(turn), s = sin(turn), px = side * (build.doors.wide + 0.02), pz = build.doors.z
    // Back to where it would be if it were shut.
    const back = ({ x, z, y }, move) => {
      const dx = x - (move ? px : 0), dz = z - (move ? pz : 0)
      return { x: dx * c - dz * s + (move ? px : 0), y, z: dx * s + dz * c + (move ? pz : 0) }
    }
    const from = back(o, true), way = back(d, false), t = rayBox(box, from, way, best.t)
    if (t < best.t) found(t, 'door', i, new Vector3(from.x + way.x * t, from.y + way.y * t, from.z + way.z * t))
  })
  found(rayBall(scoop, [0.34, 0.31, 0.34], o, d), 'icing')
  found(rayCapsule(o, d, cone[0], cone[1], 0.13), 'icing', 1)
  found(rayBall(key, [hits.key, hits.key, 0.09], o, d), 'key')
  found(rayBall(nose, [hits.nose, hits.nose, hits.nose], o, d), 'nose')
  tires.forEach((tire, i) => found(rayBall({ x: tire.x, y: build.tire, z: tire.z }, [hits.tire.wide, hits.tire.r, hits.tire.r], o, d), 'tire', i))
  // A lamp or a bulb wins over the metal around it.
  let close = 1
  const small = (list, gone, what, size) => list.forEach((one, i) => {
    if (gone[i]) return
    const { along, off } = passes(one.at, o, d), r = size(one, along)
    if (along < 0 || along > limit || along > best.t + 0.3 || off > r * close) return
    close = off / r
    small.found = { t: max(0, along - 0.03), what, i, at: one.at.clone() }
  })
  small.found = null
  small(lamps, broken, 'lamp', (one, far) => one.r * hits.lamp.r + far * hits.lamp.far)
  small(bulbs, out, 'bulb', (_, far) => hits.bulb.r + far * hits.bulb.far)
  if (small.found) best = small.found
  if (!best.what) return null
  best.at ??= new Vector3(o.x + d.x * best.t, o.y + d.y * best.t, o.z + d.z * best.t)
  // The rounded edge of the roof is all icing.
  if (best.what === 'shell' && best.at.y > 2.47) best.what = 'icing'
  return best
}
