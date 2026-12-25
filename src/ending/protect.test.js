import { test } from 'node:test'
import assert from 'node:assert/strict'
import { createHorde } from '../world/monsters.js'
import { createLayout } from '../world/layout.js'
import eco from '../worlds/aero-bay/index.js'
import { combat } from '../config.js'
import { protectFlower } from './protect.js'

function attempt() {
  const layout = createLayout(21, 0, eco)
  const cipe = { x: 47, y: 1.5, z: -8 }
  const horde = createHorde({ layout })
  const m = horde.place('boss', { x: 47, z: -14 }, cipe)
  m.spec = { ...m.spec }
  const actor = { state: {}, chest: {}, rig: { startle() {} }, watch() {} }
  const defense = protectFlower({ actor, speaker: { play() {} }, body: {} })
  defense.begin(m)
  const hit = damage => horde.hit(m, damage, 0, 1, 0)
  hit(2 * m.health)
  assert.equal(m.health, m.maxHealth / 2)
  const step = (at = cipe) => {
    defense.update(0.05, m, at)
    horde.update(0.05, { player: at })
  }
  step()
  return { step, m, defense, cipe, hit }
}

test('at half health he comes for the flower on Cipe, wherever Cipe goes, and can get his hands on it', () => {
  const { step, m, defense, cipe } = attempt()
  const speed = m.spec.speed
  assert.equal(defense.active, true)
  for (let i = 0; i < 40; i++) step()
  Object.assign(cipe, { x: 43, z: -12 })
  for (let i = 0; i < 400 && defense.active; i++) step()
  assert.equal(defense.result, 'missed')
  assert.ok(Math.hypot(m.x - cipe.x, m.z - cipe.z) < 1.6)
  assert.equal(m.spec.speed, speed)
  assert.equal(m.goal, null)
})

test('two punches stop him, and her light weakens him once and for good', () => {
  const { step, m, defense, hit } = attempt()
  const speed = m.spec.speed
  hit(combat.punch.damage)
  step()
  assert.equal(defense.active, true)
  hit(combat.punch.damage)
  step()
  assert.equal(defense.result, 'saved')
  assert.ok(m.spec.speed < speed)
  assert.ok(m.health < m.maxHealth * 0.4)
  assert.equal(m.goal, null)
  const health = m.health
  for (let i = 0; i < 120; i++) step()
  assert.equal(m.health, health)
})
