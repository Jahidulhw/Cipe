import { test } from 'node:test'
import assert from 'node:assert/strict'
import { createHorde } from '../world/monsters.js'
import { createLayout } from '../world/layout.js'
import eco from '../worlds/aero-bay/index.js'
import { combat } from '../config.js'
import { protectFlower } from './protect.js'

function attempt() {
  const layout = createLayout(21, 0, eco)
  const cipe = { x: 47, z: -12 }, flower = { x: 47.6, z: -20 }
  const horde = createHorde({ layout })
  const m = horde.place('boss', { x: 47, z: -14 }, cipe)
  m.spec = { ...m.spec }
  const actor = { state: {}, rig: { startle() {} }, watch() {} }
  const defense = protectFlower({ actor, speaker: { play() {} }, flower, body: {} })
  defense.begin(m)
  const hit = damage => horde.hit(m, damage, 0, 1, 0)
  hit(2 * m.health)
  assert.equal(m.health, m.maxHealth / 2)
  const step = (at = cipe) => {
    defense.update(0.05, m, at)
    horde.update(0.05, { player: at })
  }
  step()
  return { step, m, defense, flower, hit }
}

test('at half health he leaves Cipe to walk to the flower and can miss the reward', () => {
  const { step, m, defense, flower } = attempt()
  const speed = m.spec.speed
  assert.equal(defense.active, true)
  for (let i = 0; i < 200 && defense.active; i++) step()
  assert.equal(defense.result, 'missed')
  assert.ok(Math.hypot(m.x - flower.x, m.z - flower.z) < 1.2)
  assert.equal(m.spec.speed, speed)
  assert.equal(m.goal, null)
})

test('standing guard or interrupting him earns the same lasting weakness, once', () => {
  for (const guard of [true, false]) {
    const { step, m, defense, flower, hit } = attempt()
    const speed = m.spec.speed
    if (guard) for (let i = 0; i < 12; i++) step(flower)
    else {
      hit(2 * combat.punch.damage)
      step()
    }
    assert.equal(defense.result, 'saved')
    assert.ok(m.spec.speed < speed)
    assert.ok(m.health < m.maxHealth * 0.4)
    assert.equal(m.goal, null)
    const health = m.health
    for (let i = 0; i < 120; i++) step()
    assert.equal(m.health, health)
  }
})
