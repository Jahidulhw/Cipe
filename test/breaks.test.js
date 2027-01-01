import test from 'node:test'
import assert from 'node:assert/strict'
import { recover, takeHit } from '../src/world/combat.js'

test('hits and grabs share a second of safety, then health slowly returns in the yard', () => {
  const player = { guest: true, health: 100, hurtSafe: 0 }
  assert.ok(takeHit(player, 10))
  recover(player, .99)
  assert.ok(!takeHit(player, 20, 1))
  recover(player, .02)
  assert.ok(takeHit(player, 20, 1))
  assert.ok(!takeHit(player, 10))
  recover(player, 3)
  assert.equal(player.health, 70)
  recover(player, 1)
  assert.equal(player.health, 71)
  recover(player, 40)
  assert.equal(player.health, 100)
  player.health = 0
  recover(player, 5)
  assert.equal(player.health, 0)
})
