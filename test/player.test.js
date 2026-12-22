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

test('a path at least 0.6 wide runs from the door to the desk', () => {
  const clearance = 0.3
  const start = { x: -room.width / 2 + player.startInset, z: door.z }
  const desk = furniture.desk
  const front = desk.x - desk.d * desk.depthScale / 2
  const lane = furniture.chair.z + furniture.chair.d / 2 + clearance + 0.02
  const route = [[start.x, start.z], [furniture.chair.x - 0.55, lane], [front - clearance - 0.01, lane]]
  const wall = { x: room.width / 2 - room.baseDepth, z: room.depth / 2 - room.baseDepth }
  for (let i = 1; i < route.length; i++) {
    const [ax, az] = route[i - 1], [bx, bz] = route[i]
    for (let t = 0; t <= 1; t += 0.02) {
      const x = ax + (bx - ax) * t, z = az + (bz - az) * t
      assert.ok(wall.x - Math.abs(x) >= clearance && wall.z - Math.abs(z) >= clearance, `wall at ${x}, ${z}`)
      for (const box of furnishings) {
        const dx = Math.max(0, Math.abs(x - box.x) - box.w / 2)
        const dz = Math.max(0, Math.abs(z - box.z) - box.d / 2)
        assert.ok(Math.hypot(dx, dz) >= clearance - 1e-9, `furniture at ${x.toFixed(2)}, ${z.toFixed(2)}`)
      }
    }
  }
  // The player can walk it and step up to the front of the desk.
  const p = { ...start }
  for (const [x, z] of route.slice(1)) {
    const dx = x - p.x, dz = z - p.z
    walk(p, 0, dx, -dz, Math.hypot(dx, dz), furnishings)
    near(p.x, x)
    near(p.z, z)
  }
  walk(p, 0, 1, 0, 0.5, furnishings)
  near(p.x, furniture.desk.x - furniture.desk.d * furniture.desk.depthScale / 2 - player.radius)
})

test('the open side of the bed and the door end of the shelves are in reach', () => {
  const bedEdge = furniture.bed.z + furniture.bed.d / 2
  const p = { x: -room.width / 2 + player.startInset, z: door.z }
  walk(p, 0, 0, 1, 1, furnishings) // yaw 0 faces -Z
  near(p.z, bedEdge + player.radius)
  const shelfEnd = furniture.shelves.z + furniture.shelves.w / 2
  const shelfFront = furniture.shelves.x + furniture.shelves.d / 2
  assert.ok(Math.hypot(p.x - shelfFront, Math.max(0, p.z - shelfEnd)) < 0.5)
})
