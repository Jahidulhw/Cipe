import { yard } from '../../config.js'

const { west, east, north, south, entrance, fence, gateWidth, court, plaza } = yard
const solid = box => !['fence', 'gate', 'net'].includes(box.kind)
const edge = (x, z) => Math.min(x - west, east - x, z - north, south - z)
const clamp = (x, a, b) => Math.min(b, Math.max(a, x))

const terrain = {
  edge,
  elevation: () => 0,
  speedAt: () => 1,
  limit(p, r) {
    p.x = clamp(p.x, west + r, east - r)
    p.z = clamp(p.z, north + r, south - r)
  },
  groundRay(origin, direction, distance) {
    if (direction.y >= 0) return distance
    return Math.min(distance, Math.max(0, -origin.y / direction.y))
  },
}

export function layout() {
  const boxes = []
  function box(kind, x, z, w, d, h) {
    boxes.push({ kind, x, z, w, d, h })
  }
  // The same segments drive the visible railings and the collision grid.
  const gap = gateWidth / 2
  const left = entrance.x - gap, right = entrance.x + gap
  box('fence', (west + left) / 2, fence, left - west, 0.1, 2.05)
  box('fence', (east + right) / 2, fence, east - right, 0.1, 2.05)
  for (const x of [left, right]) box('gate', x, fence - gap / 2, 0.1, gap, 2.05)
  box('net', west, (north + fence) / 2, 0.1, fence - north, 5)
  box('fence', (west - 1) / 2, north, -1 - west, 0.1, 2.05)
  box('school', 11, north - 5, 24, 10, 15.8)
  box('school', east + 6, 0, 12, 68, 15.8)
  boxes.push({ kind: 'handball', ...yard.wall })

  const hoops = [
    [court.z + court.d / 2 + 0.8, -1],
    [court.z - court.d / 2 - 0.8, 1],
    [court.z - court.d / 2 - court.gap + 0.8, -1],
  ]
  for (const [z] of hoops) box('post', court.x, z, 0.21, 0.21, 3.9)
  for (const [x, z] of yard.lamps) box('lamp', x, z, 0.32, 0.32, 8)
  for (const [x, z, s] of yard.trees) box('trunk', x, z, s * 0.52, s * 0.52, 5)
  for (const [x, z] of yard.benches) box('bench', x, z, 0.65, 3.2, 0.84)

  // A curved two-tier seat around the paved circle at the back.
  const seats = []
  for (let i = 0; i <= 16; i++) {
    const a = -0.46 + i * 0.13
    const x = plaza.x + Math.sin(a) * plaza.radius
    const z = plaza.z - Math.cos(a) * plaza.radius
    seats.push([x, z, -a])
    box('seat', x, z, 1.35, 1.35, 0.84)
  }
  for (let x = west + 1; x < east; x += 3) {
    if (Math.abs(x - entrance.x) > 3) box('bollard', x, south - 0.4, 0.27, 0.27, 0.85)
  }
  return {
    size: yard.size, cell: yard.cell, door: { ...entrance }, terrain, boxes, hoops, seats, street: yard.street,
    opaque: solid,
    // Bullets go between the railings and through the net.
    stops: solid,
  }
}
