import assert from 'node:assert/strict'
import test from 'node:test'
import { Box3, Scene, Vector3 } from 'three'
import { guide } from '../src/guide/settings.js'
import { createPlace } from '../src/guide/place.js'
import { createKeepsake, nearness } from '../src/keepsake.js'
import { createFlower } from '../src/models/flower.js'
import { starts } from '../src/story/chapters.js'
import { createStory } from '../src/story/index.js'
import { parts } from '../src/story/replay.js'
import { createLayout } from '../src/world/layout.js'
import { createSave } from '../src/world/save.js'
import { worlds } from '../src/worlds/index.js'
import { aeroBay } from './bot.js'

// What is left when her story has been told.
function memory() {
  const store = new Map()
  return { getItem: k => store.get(k) ?? null, setItem: (k, v) => store.set(k, v) }
}

test('her story is told once in a save, and having her flower is never taken back', () => {
  const storage = memory(), save = createSave(storage)
  assert.equal(save.story, '')
  save.tell('skipped')
  assert.equal(createSave(storage).story, 'skipped', 'the save remembers it')
  save.tell('told')
  save.tell('skipped')
  assert.equal(createSave(storage).story, 'told')
  storage.setItem('cipe.save', JSON.stringify({ story: 'nonsense' }))
  assert.equal(createSave(storage).story, '')

  const fresh = createSave(memory()), sounds = { ready: () => null }
  const story = createStory({ sounds, save: fresh })
  assert.ok(story.waiting(guide.tour.map))
  assert.ok(worlds.every(map => map.id === guide.tour.map || !story.waiting(map.id)), 'only on her map')
  fresh.tell('skipped')
  assert.ok(!story.waiting(guide.tour.map))
  assert.ok(createStory({ sounds, save: fresh, search: '?tour' }).waiting(guide.tour.map), 'the address can ask for it again')
  // The list for testing can ask for any part of it, or for a later trip and
  // the fight at its end.
  const asked = createStory({ sounds, save: createSave(memory()) })
  for (const { id } of parts) {
    asked.next(id)
    assert.equal(asked.waiting(guide.tour.map), !['later', 'boss', 'finish'].includes(id), id)
  }
  assert.ok(parts.every(({ id }) => id in starts || ['start', 'home', 'finish', 'grab', 'plant'].includes(id)))
  assert.equal(new Set(parts.map(({ key }) => key)).size, parts.length)
})

test('her flower has its own slot until planting, and flickers when the clown is near', () => {
  const save = createSave(memory())
  assert.equal(save.carries, false)
  save.tell('told')
  assert.equal(save.carries, true)
  save.returnFromTruck()
  assert.equal(save.carries, true)
  save.finishStory()
  assert.ok(!save.carries && save.planted)

  const flower = createFlower(), levels = []
  let visible, brightness
  const shine = flower.shine
  flower.shine = level => { levels.push(level); shine(level) }
  const slot = createKeepsake({ flower, showSlot(on, level) { visible = on; brightness = level } })
  const run = (state, seconds = 4) => {
    levels.length = 0
    for (let t = 0; t < seconds; t += 1 / 60) slot.update(1 / 60, { on: true, ...state })
    return Math.max(...levels.slice(60)) - Math.min(...levels.slice(60))
  }
  assert.ok(run({}) < 0.02, 'dim and steady')
  assert.ok(levels.at(-1) < 0.3)
  assert.ok(visible)
  assert.equal(brightness, levels.at(-1))
  assert.equal(flower.object.parent, null)
  assert.ok(run({ near: nearness(5) }) > 0.5, 'he is close')
  assert.ok(run({ near: nearness(40) }) < 0.02, 'he is far away')
  slot.update(0, { on: false })
  assert.equal(visible, false)
})

test('where she died there is nothing before the ending, and after it her flower hums and the clown waits for his fight', async () => {
  const save = createSave(memory())
  save.tell('told')
  const story = createStory({ sounds: { ready: () => null }, save })
  const layout = createLayout(3, 0, aeroBay), scene = new Scene(), levels = []
  const bodies = {}, world = { built: { scene }, layout, sounds: { duck: level => levels.push(level) }, pause: async () => {}, bodies, trip: { list: [], door: layout.door } }
  assert.equal(await story.join({ ...world, map: worlds.find(map => map.id !== aeroBay.id) }), null)
  const before = await story.join({ ...world, map: aeroBay })
  assert.equal(before.bloom, null)
  assert.ok(scene.children.every(child => !child.getObjectByName('flower')))
  before.leave()
  save.returnFromTruck()
  save.finishStory()
  const visit = await story.join({ ...world, map: aeroBay })
  assert.equal(visit.start(), false, 'nobody waits for him')
  assert.equal(visit.touring, false)
  const place = createPlace(layout), { x, z } = place.loss
  const walk = (cipe, seconds) => { for (let t = 0; t < seconds; t += 1 / 60) visit.update(1 / 60, { cipe, yaw: 0, view: null }) }
  walk({ x: x + 2, y: place.elevation(x + 2, z) + 1.5, z }, 2)
  const { bloom } = visit
  assert.ok(bloom.grown && bloom.voice.humming)
  assert.ok(levels.at(-1) < 0.8, 'the music gives way to it')
  assert.ok(Math.hypot(bloom.at.x - x, bloom.at.z - z) < 0.1)
  const flower = new Box3()
  scene.traverseVisible(part => { if (part.isMesh && part.geometry.type !== 'PlaneGeometry') flower.expandByObject(part, true) })
  assert.ok(flower.getSize(new Vector3()).y < 0.8, 'it is only a flower')
  assert.ok(!visit.actor.shown && visit.boss.phase === null)
  assert.equal(bodies.boss, visit.boss.arrive, 'he is the last to come')
  visit.leave()
  assert.equal(scene.children.length, 0, 'and it leaves nothing behind')
})

test('slot 6 follows the gift, toggles during the tour and stays independent of the weapon slots', () => {
  const storage = memory(), save = createSave(storage)
  const flower = createFlower(), palm = flower.object.clone()
  let icon
  const slot = createKeepsake({ flower, showSlot: (on, level, held) => { icon = { on, level, held } } })
  const tick = state => slot.update(.1, { on: save.carries, ...state })
  tick()
  assert.equal(slot.handleKey('Digit6'), false)
  const gift = { inHand: true, glow: 1 }
  tick(gift)
  assert.ok(slot.held && icon.held && icon.on)
  assert.equal(slot.handleKey('Digit5'), false)
  assert.ok(slot.held)
  slot.handleKey('Digit6')
  tick(gift)
  assert.ok(!slot.held && !icon.held && icon.on)
  slot.handleKey('Digit6')
  assert.ok(slot.held)
  const lights = palm.children.find(o => o.isPoints)
  const positions = lights.geometry.attributes.position
  const before = positions.array.slice()
  for (let i = 0; i < 10; i++) tick(gift)
  assert.notDeepEqual(positions.array, before)
  const bright = flower.halo.material.opacity
  save.tell('told')
  for (let i = 0; i < 10; i++) tick()
  assert.ok(flower.halo.material.opacity < bright / 3)
  assert.ok(icon.on && !icon.held)
  slot.handleKey('Digit6')
  tick()
  assert.ok(slot.held && icon.held)
  slot.stow()
  tick()
  assert.ok(!slot.held && icon.on && createSave(storage).carries)
  assert.deepEqual(save.loadout, [])
  flower.dispose()
})
