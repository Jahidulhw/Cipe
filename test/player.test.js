import test from 'node:test'
import assert from 'node:assert/strict'
import { door, player, room, windowCover } from '../src/config.js'
import { walk } from '../src/player.js'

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
