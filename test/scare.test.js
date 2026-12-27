import test from 'node:test'
import assert from 'node:assert/strict'
import { createScare } from '../src/story/scare.js'
import { escape, world } from '../src/config.js'
import { recipes, rate } from '../src/clown/synth.js'

const door = { x: 0, z: 0 }, far = { x: 0, z: 40 }

test('the initial view, heading home and a side glance are safe, then one look back triggers once', () => {
  let calls = 0
  const scare = createScare(() => calls++)
  const look = (yaw, dt = .05) => scare.update(dt, far, yaw, door)
  look(Math.PI)
  look(0)
  look(Math.PI / 2)
  look(Math.PI, 0)
  assert.equal(calls, 0)
  look(Math.PI)
  assert.ok(scare.active)
  look(0, .99)
  assert.ok(scare.active)
  look(Math.PI, .02)
  assert.ok(!scare.active)
  look(0)
  look(Math.PI)
  scare.update(.1, door, 0, door)
  assert.equal(calls, 1)
})

test('without a look back the scream fits in the last sprint to the door', () => {
  let calls = 0
  const scare = createScare(() => calls++)
  const approach = z => scare.update(.05, { x: 0, z }, 0, door)
  approach(20)
  assert.equal(calls, 0)
  approach(escape.scare.approach)
  assert.equal(calls, 1)
  assert.ok(scare.active)
  assert.ok(escape.scare.approach > world.sprint * escape.scare.duration)
  assert.equal(recipes.scream().length, rate)
})
