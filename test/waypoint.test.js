import test from 'node:test'
import assert from 'node:assert/strict'
import { PerspectiveCamera } from 'three'
import { homeMarker } from '../src/world/waypoint.js'

const door = { x: 0, z: 0, yaw: 0 }
const player = { x: 0, z: -10 }

test('the home pin follows the lens while distance follows the player', () => {
  const view = new PerspectiveCamera(60, 1.6, 0.1, 500)
  view.position.set(0, 1.5, -10)
  view.rotation.y = Math.PI
  const pin = () => homeMarker(view, player, door, 1280, 800)
  assert.ok(Math.abs(pin().x - 640) < 0.01)
  assert.ok(pin().y < 400)
  assert.equal(pin().angle, null)
  view.position.set(1, 2, -14)
  assert.ok(pin().x > 640)
  assert.equal(pin().metres, 10)
})

test('the direction wraps around the lower edge and clears at the entrance', () => {
  const view = new PerspectiveCamera(60, 1.6, 0.1, 500)
  view.position.set(0, 1.5, -10)
  const pin = (p = player) => homeMarker(view, p, door, 1280, 800)
  assert.equal(pin().angle, Math.PI)
  assert.ok(pin().y > 400)
  for (const side of [-1, 1]) {
    view.rotation.y = -side * Math.PI / 2
    assert.equal(Math.sign(pin().x - 640), side)
    assert.ok(Math.abs(Math.sin(pin().angle) - side) < 0.001)
  }
  assert.equal(pin({ x: 0, z: -1 }), null)
  assert.equal(pin({ x: 0, z: 1 }).label, 'Other side')
})
