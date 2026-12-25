import test from 'node:test'
import assert from 'node:assert/strict'
import { Box3, Scene, Vector3 } from 'three'
import { combat, monsters, player, world } from '../src/config.js'
import { createLayout } from '../src/world/layout.js'
import { createHorde } from '../src/world/monsters.js'
import { createMonsterBody } from '../src/world/scene.js'
import { createRandom } from '../src/world/random.js'
import { collide, rayBoxes } from '../src/world/space.js'
import { punchTargets, rayMonsters, stepCan } from '../src/world/combat.js'
import { worlds } from '../src/worlds/index.js'

for (const map of worlds) {
  test(`${map.id} seals the threshold from both sides and removes the same solid on victory`, () => {
    const layout = createLayout(37, 0, map)
    const { boxes, door, half } = layout
    const count = boxes.length
    layout.seal(true)
    layout.seal(true)
    assert.equal(boxes.length, count + 1)
    for (const sign of [-1,1]) {
      const p = { x: door.x, z: door.z + sign*0.1, y: 1 }
      assert.ok(collide(p, player.radius, boxes, half))
      assert.ok(sign*(p.z-door.z) >= player.radius)
      assert.ok(rayBoxes(boxes, p, { x: 0, y: 0, z: -sign }) < 1)
    }
    layout.seal(false)
    assert.equal(boxes.length, count)
    assert.equal(collide({ ...door }, player.radius, boxes, half), false)
  })

  test(`${map.id} each monster can approach a player standing against the seal`, () => {
    const layout = createLayout(37, 0, map)
    layout.seal(true)
    const target = { x: layout.door.x, z: layout.door.z - world.door.depth/2 - player.radius }
    const horde = createHorde({ layout, rng: createRandom(87) })
    for (const [type, spec] of Object.entries(horde.types)) {
      if (!Number.isFinite(spec.health)) continue // the unkillable stalker belongs to the story
      assert.equal(horde.spawn(target, () => true, type), null)
      const m = horde.spawn(target, () => true, type, true)
      assert.ok(m)
      let hurt = false
      for (let i=0; i<700 && !hurt; i++) {
        horde.update(0.05, { player: target, hurt: () => { hurt = true } })
      }
      assert.ok(hurt, type)
      horde.hit(m, m.health, 1, 0, 0)
    }
  })

  // The truck's Blender models have their own geometry and pose tests.
  if (map.skins) test(`${map.id} articulated monsters share geometry, flash independently and unload cleanly`, () => {
    const scene = new Scene()
    const layout = createLayout(22, 0, map)
    const makeBody = createMonsterBody(scene, map.skins, layout.terrain)
    const horde = createHorde({ layout, rng: createRandom(113), makeBody })
    const target = layout.spawn
    for (const [type,spec] of Object.entries(monsters.types)) {
      const m = horde.spawn(target, () => false, type)
      const other = horde.spawn(target, () => false, type)
      const [first, second] = scene.children.filter(node => node.name === 'monster')
      const jaw = first.getObjectByName('jaw')
      assert.equal(jaw.parent.name, 'head')
      assert.equal(jaw.geometry, second.getObjectByName('jaw').geometry)
      m.age = 2
      m.facing = 0
      m.body.sync(m)
      first.updateMatrixWorld()
      const bounds = new Box3()
      for (const part of first.children) if (part.name) bounds.expandByObject(part, true)
      const height = bounds.max.y - bounds.min.y
      assert.ok(Math.abs(height - spec.height) < spec.height * 0.1, type)
      if (type === 'boss') {
        const start = new Vector3(m.x+2.1,m.y+2.5,m.z+5)
        const direction = new Vector3(0,0,-1)
        assert.ok(2.1 > spec.radius)
        assert.equal(rayMonsters([m],start,direction,10)?.monster, m)
        assert.equal(rayMonsters([m],start,direction,1), null)
      }
      const angle = jaw.rotation.x
      horde.hit(m, 1, 0, 1, 0)
      m.winding = spec.windup / 2
      m.body.sync(m)
      assert.ok(jaw.rotation.x > angle)
      assert.ok(jaw.material.emissiveIntensity > 0)
      assert.equal(second.getObjectByName('jaw').material.emissiveIntensity, 0)
      horde.hit(m, m.health, 0, 1, 0)
      horde.hit(other, other.health, 0, 1, 0)
      assert.equal(scene.children.length, 0)
    }
    horde.clear()
  })
}

test('the boss winds up, misses outside its ring, recovers and hits only once per slam', () => {
  // Exercise the shared boss on flat ground, independent of the yard's roster.
  const { map, ...layout } = createLayout(3,0,worlds[1])
  const horde = createHorde({ layout, rng: createRandom(33) })
  const target = { x: -12, z: 10 }
  const boss = horde.spawn(target, () => false, 'boss')
  const { spec } = boss
  const hits = []
  const tick = dt => horde.update(dt, { player: target, hurt: damage => hits.push(damage) })
  Object.assign(boss, { age: 1, cooldown: 0, x: target.x, z: target.z - 2 })
  tick(0.05)
  assert.equal(boss.winding, spec.windup)
  tick(spec.windup*0.75)
  assert.deepEqual(hits, [])
  target.z = boss.z + spec.slam + 0.05
  tick(spec.windup*0.26)
  assert.deepEqual(hits, [])
  assert.ok(boss.impact > 0)
  target.z = boss.z + 2
  horde.hit(boss, spec.health * 0.6, 1, 0, 0)
  tick(spec.cooldown)
  assert.ok(boss.enraged)
  tick(spec.windup / spec.frenzy + 0.01)
  tick(0.05)
  assert.deepEqual(hits, [spec.damage])
  assert.ok(spec.height > 3 * player.eyeHeight)
  assert.ok(spec.health > 4 * monsters.types.brute.health)
})

test('the boss is vulnerable to fists, cans and gunfire at the correct terrain height', () => {
  const boss = { spec: monsters.types.boss, x: 0, y: 4, z: -2.5 }
  const eye = { x: 0, y: 4+player.eyeHeight, z: 0 }
  assert.deepEqual(punchTargets(eye,0,[boss],[]), [boss])
  assert.equal(rayMonsters([boss], eye, { x: 0, y: 0, z: -1 }, 10).monster, boss)
  const can = { ...eye, age: 0, vx: 0, vy: 0, vz: -combat.can.speed }
  assert.equal(stepCan(can, 0.1, [boss], []).monster, boss)
})
