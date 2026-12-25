import test from 'node:test'
import assert from 'node:assert/strict'
import { combat, journey, monsters, stamina as staminaSpec, trophies, world } from '../src/config.js'
import { createLayout, difficulty, navPad, sightHeight } from '../src/world/layout.js'
import { createRun } from '../src/world/run.js'
import { createHorde, hiddenFrom } from '../src/world/monsters.js'
import { createStamina, punchTargets, combatAction } from '../src/world/combat.js'
import { createRandom } from '../src/world/random.js'
import { collide, createGrid, flowField, segmentClear } from '../src/world/space.js'
import { createShelfRecord } from '../src/world/shelf.js'

const seeds = [1, 2, 3, 17, 99, 1234, 98765, 424242]

test('Aero Bay is 200 m square with buildings and trees, a clear door and a reachable hidden figure', () => {
  for (const seed of seeds) {
    const layout = createLayout(seed)
    assert.equal(world.size, 200)
    const cover = layout.boxes.filter(box => box.kind !== 'door')
    assert.ok(cover.length > 60, `seed ${seed}: only ${cover.length} pieces of cover`)
    assert.ok(cover.some(box => box.kind === 'pane') && cover.some(box => box.kind === 'trunk'))
    for (const box of cover) {
      const dx = Math.max(0, Math.abs(layout.door.x - box.x) - box.w / 2)
      const dz = Math.max(0, Math.abs(layout.door.z - box.z) - box.d / 2)
      assert.ok(Math.hypot(dx, dz) >= world.clear - 1e-9, `seed ${seed}: cover too close to the door`)
    }
    const { figure, door, spawn, grid } = layout
    assert.ok(Math.hypot(figure.x - door.x, figure.z - door.z) >= world.figureDistance)
    assert.ok(Number.isFinite(layout.reach[grid.index(figure.x, figure.z)]), `seed ${seed}: figure unreachable`)
    assert.ok(!segmentClear(layout.boxes, spawn.x, spawn.z, figure.x, figure.z, 0, sightHeight),
      `seed ${seed}: the figure can be seen from the door`)
  }
})

test('a seed rebuilds the same layout and the next door gets a new one', () => {
  assert.deepEqual(createLayout(5).boxes, createLayout(5).boxes)
  assert.notDeepEqual(createLayout(5).boxes, createLayout(6).boxes)
})

test('each door is slightly harder', () => {
  const [a, b, c] = [0, 1, 2].map(difficulty)
  assert.equal(a.quiet, journey.quiet)
  assert.ok(b.quiet < a.quiet && c.quiet < b.quiet)
  assert.ok(b.health > a.health && b.speed > a.speed && b.spawn < a.spawn)
  assert.equal(difficulty(100).quiet, journey.harder.minQuiet)
})

test('the door stays sealed through all waves, the breaks and the final boss', () => {
  const run = createRun(0)
  const sent = []
  const spawn = type => sent.push(type)
  assert.ok(run.locked)
  assert.deepEqual(run.update(journey.quiet - 1, 0, spawn), [])
  assert.equal(sent.length, 0)
  for (const [i, wave] of journey.waves.entries()) {
    assert.equal(run.wave, i + 1)
    assert.deepEqual(run.update(1, 0, spawn), ['wave'])
    // Clearing a partial pack cannot skip the rest of the wave.
    for (let j = 1; j < wave.length; j++) {
      assert.deepEqual(run.update(10, 0, spawn), [])
    }
    assert.deepEqual(sent.splice(0), wave)
    assert.deepEqual(run.update(200, 1, spawn), [])
    assert.ok(run.locked)
    assert.deepEqual(run.update(0.1, 0, spawn), ['break'])
    assert.deepEqual(run.update(journey.intermission - 1, 0, spawn), [])
    assert.ok(run.locked)
  }
  assert.deepEqual(run.update(1, 0, () => false), ['boss'])
  assert.ok(run.locked)
  run.update(1, 0, spawn)
  run.update(300, 1, spawn)
  assert.ok(run.locked)
  assert.deepEqual(run.update(0.1, 0, spawn), ['clear'])
  assert.equal(run.locked, false)
  assert.deepEqual(run.update(300, 0, spawn), [])
  assert.deepEqual(sent, ['boss'])
})

test('failed spawns retry without losing a monster, bursting or exceeding the live cap', () => {
  const run = createRun(0)
  const initial = run.pending
  const sent = []
  const trySpawn = (type, fallback) => fallback && sent.push(type)
  run.update(60, 0, trySpawn)
  assert.equal(run.pending, initial)
  for (let i = 0; i < 10 && !sent.length; i++) run.update(monsters.spawn.retry, 0, trySpawn)
  assert.equal(run.pending, initial - 1)
  run.update(60, monsters.max, () => assert.fail('live cap'))
  run.update(60, 0, type => sent.push(type))
  assert.deepEqual(sent, journey.waves[0].slice(0,2))
})

test('monsters get faster over the hunt', () => {
  const run = createRun(0)
  run.update(60, 0, () => true)
  const start = run.speed
  run.update(40, 1, () => true)
  assert.ok(run.speed > start)
  run.update(36, 1, () => true)
  assert.ok(Math.abs(run.speed - (1 + monsters.rampSpeed)) < 1e-9)
})

function wallLayout() {
  // A long wall between the monster and the player, open at the ends.
  const boxes = [{ x: 0, z: 0, w: 20, d: 0.6, h: 3 }]
  const grid = createGrid(boxes, 80, 1, navPad)
  return { boxes, grid, half: 40, reach: flowField(grid, 0, -5) }
}

test('monsters go around a wall to reach the player', () => {
  const layout = wallLayout()
  const horde = createHorde({ layout, rng: createRandom(3) })
  for (const type of Object.keys(monsters.types)) {
    horde.clear()
    const m = horde.spawn({ x: 0, z: 10 }, () => false, type)
    m.x = 0; m.z = 4
    let hurt = 0, crossed = false
    for (let i = 0; i < 60 * 30 && !hurt; i++) {
      horde.update(1 / 60, { player: { x: 0, z: -5 }, hurt: () => hurt++ })
      assert.ok(!(Math.abs(m.x) < 10 && Math.abs(m.z) < 0.3 + m.spec.radius - 0.01), `${type} went through the wall`)
      if (m.z < 0) crossed = true
    }
    assert.ok(crossed && hurt, `${type} never reached the player`)
  }
})

test('runners are fast and weak, brutes slow and tough', () => {
  const { runner, brute } = monsters.types
  assert.ok(runner.speed > brute.speed && runner.health < brute.health)
  assert.ok(runner.speed < world.sprint, 'sprinting outruns even a runner at first')
})

test('monsters only appear out of sight and out of reach of the player', () => {
  const layout = createLayout(7)
  const horde = createHorde({ layout, rng: createRandom(9) })
  const eye = { x: layout.spawn.x, z: layout.spawn.z }
  // A camera looking along -Z with a 90 degree view.
  const inView = (x, y, z) => z < eye.z && Math.abs(x - eye.x) < eye.z - z
  const visible = (x, z, h) => !hiddenFrom(eye, layout.boxes, inView, sightHeight)(x, z, h)
  for (let i = 0; i < 40; i++) {
    const m = horde.spawn(eye, visible)
    if (!m) continue
    const distance = Math.hypot(m.x - eye.x, m.z - eye.z)
    assert.ok(distance >= monsters.spawn.distance[0] - 1e-9)
    assert.ok(!visible(m.x, m.z, m.spec.height))
    assert.ok(!layout.grid.blocked[layout.grid.index(m.x, m.z)])
  }
  assert.ok(horde.list.length > 20)
})

test('hits knock monsters back, tough ones less, and kill them', () => {
  const layout = wallLayout()
  const horde = createHorde({ layout, rng: createRandom(1) })
  const runner = horde.spawn({ x: 0, z: 10 }, () => false, 'runner')
  const brute = horde.spawn({ x: 0, z: 10 }, () => false, 'brute')
  horde.hit(runner, 1, 1, 0, 10)
  horde.hit(brute, 1, 1, 0, 10)
  assert.ok(runner.pushX > brute.pushX && brute.pushX > 0)
  assert.equal(runner.flash, combat.flash)
  assert.equal(horde.hit(runner, 1000, 1, 0, 1), true)
  assert.ok(!horde.list.includes(runner))
})

test('a punch hits in front, not behind, out of reach or through walls', () => {
  const spec = monsters.types.runner
  const at = (x, z) => ({ x, z, spec })
  const ahead = at(0, -1.3), behind = at(0, 1.3), far = at(0, -5), walled = at(1.1, -1)
  const boxes = [{ x: 0.75, z: -0.7, w: 0.1, d: 1.4, h: 2 }]
  const hits = punchTargets({ x: 0, z: 0 }, 0, [ahead, behind, far, walled], boxes)
  assert.deepEqual(hits, [ahead])
})

test('empty hands and fists only punch, while guns shoot and aim', () => {
  for (const id of [null, 'fist']) {
    assert.equal(combatAction(id, 0), 'punch')
    assert.equal(combatAction(id, 2), null)
  }
  assert.equal(combatAction('vale', 0), 'shoot')
  assert.equal(combatAction('vale', 2), 'aim')
  assert.equal(combat.can, undefined)
})

test('sprint and dodge use stamina, which comes back after a rest', () => {
  const stamina = createStamina()
  assert.equal(stamina.update(1, true), true)
  assert.ok(Math.abs(stamina.value - (staminaSpec.max - staminaSpec.sprint)) < 1e-9)
  for (let i = 0; i < 10; i++) stamina.update(1, true)
  assert.equal(stamina.value, 0)
  assert.equal(stamina.update(0.1, true), false)
  assert.equal(stamina.spend(staminaSpec.dodge), false)
  for (let i = 0; i < 100; i++) stamina.update(0.1, false)
  assert.equal(stamina.value, staminaSpec.max)
  assert.equal(stamina.spend(staminaSpec.dodge), true)
})

test('the player is pushed out of cover and kept on the floor', () => {
  const p = { x: 0.1, z: 0 }
  collide(p, 0.3, [{ x: 0, z: 0, w: 2, d: 2, h: 1 }], 40)
  assert.ok(Math.abs(p.x - 1.3) < 1e-9)
  const q = { x: 50, z: -50 }
  collide(q, 0.3, [], 40)
  assert.deepEqual(q, { x: 39.7, z: -39.7 })
})

test('saved figures stay on the shelf across visits', () => {
  const store = new Map()
  const storage = { getItem: k => store.get(k) ?? null, setItem: (k, v) => store.set(k, v) }
  const shelf = createShelfRecord(storage)
  assert.equal(shelf.count, 0)
  assert.equal(shelf.add(), 0)
  assert.equal(shelf.add(), 1)
  assert.equal(createShelfRecord(storage).count, 2)
  for (let i = 2; i < trophies.total; i++) shelf.add()
  assert.equal(shelf.add(), -1)
  assert.ok(createShelfRecord(storage).full)
  assert.equal(createShelfRecord(null).count, 0)
})
