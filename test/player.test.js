import test from 'node:test'
import assert from 'node:assert/strict'
import { door, furniture, player, room, windowCover } from '../src/config.js'
import { furnishings, walk } from '../src/player.js'

function near(value, target) {
  assert.ok(Math.abs(value - target) < 1e-8, `${value} should equal ${target}`)
}

test('walking follows yaw and diagonals have normal speed', () => {
  const p = { x: 0, z: 0 }
  walk(p, -Math.PI / 2, 0, 1, 1)
  near(p.x, 1)
  near(p.z, 0)
  walk(p, 0, -1, 1, 1)
  near(Math.hypot(p.x - 1, p.z), 1)
  assert.ok(p.z < 0 && p.x < 1)
})

test('both end walls stop the player and allow sideways sliding', () => {
  for (const side of [-1, 1]) {
    const p = { x: 0, z: 0 }
    walk(p, 0, 0, -side, 5)
    walk(p, 0, 1, -side, 0.1)
    near(p.z, side * (room.depth / 2 - player.radius - room.baseDepth))
    assert.ok(p.x > 0)
  }
})

test('the closed door and the curtain project into the playable area', () => {
  const p = { x: 0, z: door.z }
  walk(p, 0, -1, 0, 5)
  near(p.x, -room.width / 2 + door.casingDepth + player.radius)
  p.z = windowCover.z
  walk(p, 0, 1, 0, 5)
  near(p.x, room.width / 2 - windowCover.rodDepth - windowCover.foldDepth - player.radius)
})

test('the player can follow the entire curtain and clear its corner', () => {
  const p = { x: 0, z: windowCover.z }
  for (let i = 0; i < 120; i++) {
    walk(p, 0, 1, i > 40 ? 1 : 0, 0.05)
    const dx = room.width / 2 - p.x - windowCover.rodDepth - windowCover.foldDepth
    const dz = Math.max(0, Math.abs(p.z - windowCover.z) - windowCover.width / 2 - windowCover.overlap)
    assert.ok(Math.hypot(dx, dz) > player.radius - 1e-8)
  }
  near(p.x, room.width / 2 - room.baseDepth - player.radius)
  near(p.z, -room.depth / 2 + room.baseDepth + player.radius)
})

test('clear paths lead from the door to the bed, shelves and both ends of the desk', () => {
  function follow(...waypoints) {
    const p = { x: -room.width / 2 + player.startInset, z: door.z }
    for (const [x, z] of waypoints) {
      const dx = x - p.x, dz = z - p.z
      walk(p, 0, dx, -dz, Math.hypot(dx, dz), furnishings)
      near(p.x, x)
      near(p.z, z)
    }
    return p
  }
  const bedEdge = furniture.bed.z + furniture.bed.d / 2
  const bed = follow([-1.15, 0.1], [-1.15, bedEdge + player.radius + 0.05])
  // The shelves hang over the bed. Their door end is in arm's reach from
  // the aisle beside the bed.
  const shelves = follow([-1.6, bedEdge + player.radius + 0.01])
  const desk = follow([0.05, 0.53], [1.34, 0.53])
  follow([0.1, 0.02], [0.3, -0.755], [1.345, -0.755])

  walk(bed, 0, 0, 1, 0.3, furnishings)
  near(bed.z, bedEdge + player.radius)
  walk(shelves, 0, -1, 0, 0.3, furnishings)
  const shelfEnd = furniture.shelves.z + furniture.shelves.w / 2
  const shelfFront = furniture.shelves.x + furniture.shelves.d / 2
  assert.ok(Math.hypot(shelves.x - shelfFront, Math.max(0, shelves.z - shelfEnd)) < 0.3)
  walk(desk, 0, 1, 0, 0.3, furnishings)
  near(desk.x, furniture.desk.x - furniture.desk.d * furniture.desk.depthScale / 2 - player.radius)
})
