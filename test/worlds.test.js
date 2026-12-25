import test from 'node:test'
import assert from 'node:assert/strict'
import { coins, player, world, yard } from '../src/config.js'
import { createLayout, sightHeight } from '../src/world/layout.js'
import { createRotation } from '../src/world/rotation.js'
import { createRandom } from '../src/world/random.js'
import { collide, segmentClear } from '../src/world/space.js'
import { createHorde } from '../src/world/monsters.js'
import { worlds } from '../src/worlds/index.js'
import schoolyard from '../src/worlds/schoolyard/index.js'
import aero from '../src/worlds/aero-bay/index.js'

const draft = { id: 'draft', finished: false }

test('random destinations exclude drafts and the previous visit, and previews stay put', () => {
  const maps = [aero, draft, schoolyard, { id: 'third', finished: true }]
  const rotation = createRotation(maps, createRandom(515))
  const seen = new Set()
  let previous
  for (let i = 0; i < 100; i++) {
    const next = rotation.next()
    assert.equal(next.finished, true)
    assert.notEqual(next.id, previous)
    assert.equal(next, rotation.next())
    seen.add(next.id)
    rotation.entered(next)
    previous = next.id
  }
  assert.equal(seen.size, 3)
})

test('a single finished world repeats, and invalid registries fail early', () => {
  const rotation = createRotation([draft, aero])
  rotation.entered(rotation.next())
  assert.equal(rotation.next(), aero)
  assert.throws(() => createRotation([draft]), /playable/)
  assert.throws(() => createRotation([aero, { ...aero }]), /Duplicate/)
})

test('developer cycling wins over a preview, then normal rotation resumes on entry', () => {
  const rotation = createRotation([aero, draft, schoolyard], () => 0)
  assert.equal(rotation.next(), aero)
  assert.equal(rotation.cycle(), schoolyard)
  assert.equal(rotation.next(), schoolyard)
  rotation.entered(schoolyard)
  assert.equal(rotation.next(), aero)
  assert.equal(rotation.cycle(), schoolyard)
  rotation.entered(schoolyard)
  assert.equal(rotation.next(), aero)
})

test('finished worlds load their own scenery and hunt cues', async () => {
  assert.ok(worlds.includes(aero) && worlds.includes(schoolyard))
  for (const map of worlds.filter(m => m.finished)) {
    assert.equal(typeof (await map.loadLook()).buildLook, 'function')
    if (map === schoolyard) assert.equal(map.skins, undefined)
    else for (const type of ['runner','brute']) assert.ok(map.skins[type].color)
  }
  const cues = []
  const effects = { tone: () => cues.push('bell'), hiss() {} }
  const look = { corrupt: () => cues.push('corrupt'), dusk: () => cues.push('dusk') }
  aero.turn({ look, sounds: { hunt: () => cues.push('chase') } })
  assert.deepEqual(cues,['chase','corrupt'])
  cues.length = 0
  schoolyard.turn({ look, sounds: schoolyard.createSounds(effects) })
  assert.ok(cues.includes('bell') && cues.includes('dusk'))
  assert.ok(!cues.includes('corrupt'))
})

test('the gate is open and the full track and infield are clear and reachable on foot', () => {
  const { door, spawn, boxes, terrain, grid, reach } = createLayout(2, 0, schoolyard)
  const { x, z, w, d } = yard.track
  assert.ok(segmentClear(boxes,door.x,door.z,spawn.x,spawn.z,player.radius))
  assert.ok(segmentClear(boxes,spawn.x,spawn.z,x,z,player.radius))
  assert.ok(!segmentClear(boxes,door.x+6,door.z,spawn.x+6,spawn.z,player.radius))
  for (let i = x-w/2; i <= x+w/2; i += .5) {
    assert.ok(segmentClear(boxes,i,z-d/2,i,z+d/2,player.radius))
    for (let j = z-d/2; j <= z+d/2; j += .5) {
      assert.ok(Number.isFinite(reach[grid.index(i,j)]))
      assert.equal(terrain.elevation(i,j),0)
      assert.ok(!schoolyard.loot.allowed(i,j))
    }
  }
  const p = { x: yard.west-1, z: yard.south+1 }
  terrain.limit(p,player.radius)
  assert.ok(terrain.edge(p.x,p.z) >= player.radius-1e-9)
  assert.equal(terrain.groundRay({ y: 2 },{ y: -.5 },10),4)
  assert.equal(terrain.groundRay({ y: 2 },{ y: 1 },10),10)
})

test('yard loot is reachable, the figure is hidden behind solid cover, and no pile blocks the field', () => {
  const sites = new Set()
  for (const seed of [1,2,3,11,59,112,705,666009]) {
    const { boxes, door, figure, grid, half, loot, opaque, reach, spawn } = createLayout(seed, 0, schoolyard)
    assert.equal(loot.length, coins.piles)
    assert.ok(Math.hypot(door.x-figure.x,door.z-figure.z) >= world.figureDistance)
    assert.ok(!segmentClear(boxes.filter(opaque),spawn.x,spawn.z,figure.x,figure.z,0,sightHeight))
    for (const p of [...loot,figure]) {
      assert.ok(schoolyard.loot.allowed(p.x,p.z))
      assert.ok(Number.isFinite(reach[grid.index(p.x,p.z)]))
      assert.ok(!collide({ ...p },player.radius,boxes,half))
    }
    sites.add(grid.index(figure.x,figure.z))
  }
  assert.ok(sites.size > 1)
})

test('every truck passenger can reach a player on the infield', () => {
  const layout = createLayout(27, 0, schoolyard)
  for (const type of Object.keys(schoolyard.monsters)) {
    const horde = createHorde({ layout, rng: createRandom(84) })
    const player = { x: yard.track.x, z: yard.track.z }
    const m = horde.spawn(player, () => false, type)
    assert.ok(m)
    let reached = false
    for (let i = 0; i < 60*24 && !reached; i++) horde.update(1/60, { player, hurt: () => { reached = true } })
    assert.ok(reached, type)
  }
})
