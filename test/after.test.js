import assert from 'node:assert/strict'
import { readFile } from 'node:fs/promises'
import test from 'node:test'
import { Box3, PerspectiveCamera, Scene, Vector3 } from 'three'
import { furniture, player } from '../src/config.js'
import { guide } from '../src/guide/settings.js'
import { createPlace } from '../src/guide/place.js'
import { createItems } from '../src/items.js'
import { addKeepsake } from '../src/keepsake.js'
import { addDecoy } from '../src/models/decoy.js'
import { woodFinishes } from '../src/models/finishes.js'
import { batch } from '../src/models/kit.js'
import { addStorage } from '../src/models/storage.js'
import { createRoom } from '../src/room.js'
import { starts } from '../src/story/chapters.js'
import { createStory } from '../src/story/index.js'
import { parts } from '../src/story/replay.js'
import { createLayout } from '../src/world/layout.js'
import { createSave } from '../src/world/save.js'
import { worlds } from '../src/worlds/index.js'
import { aeroBay } from './bot.js'

// What is left when her story has been told.
const { dresser } = furniture
const file = await readFile(new URL('../public/light/dresser.bin', import.meta.url))
const dresserLight = file.buffer.slice(file.byteOffset, file.byteOffset + file.length)

function memory() {
  const store = new Map()
  return { getItem: k => store.get(k) ?? null, setItem: (k, v) => store.set(k, v) }
}

function atHome(kept) {
  const scene = new Scene()
  createRoom(scene)
  const { cabinet } = addStorage(scene, { ...woodFinishes(null), dresserLight })
  batch(cabinet)
  scene.updateMatrixWorld(true)
  const camera = new PerspectiveCamera(player.fov, 16 / 9, 0.02, 15)
  const items = createItems({ scene, camera, renderer: { shadowMap: {} }, ui: { hotbar() {}, prompt() {} }, icon: item => item.id })
  const decoy = addDecoy(items), flower = addKeepsake(items, { kept })
  scene.updateMatrixWorld(true) // as the first frame does
  return { items, flower, decoy, camera }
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
  assert.ok(parts.every(({ id }) => id in starts || ['start', 'home', 'finish'].includes(id)))
  assert.equal(new Set(parts.map(({ key }) => key)).size, parts.length)
})

test('he comes home with her flower in his hand, and it lives on the books from then on', () => {
  const { items, flower } = atHome(false)
  assert.equal(flower.state, 'stored', 'not there before')
  assert.ok(items.slots().every(slot => slot === null))
  assert.ok(items.take('flower'))
  assert.equal(items.holding, 'flower')
  // Put away and brought back, it lies on the books, not on the floor.
  items.reset()
  assert.equal(items.holding, null)
  assert.equal(flower.state, 'placed')
  const box = new Box3().setFromObject(flower.object, true)
  assert.ok(box.min.y > dresser.h && box.min.y < dresser.h + 0.4, `lies at ${box.min.y.toFixed(2)} m`)
  assert.ok(Math.abs(flower.object.position.x - dresser.x) < dresser.w / 2 && Math.abs(flower.object.position.z - dresser.z) < dresser.d / 2)

  // On later days it is there from the start, and can be picked up.
  const later = atHome(true)
  assert.equal(later.flower.state, 'placed')
  later.camera.position.set(later.flower.object.position.x, player.eyeHeight, -0.45)
  later.camera.lookAt(later.flower.object.position)
  assert.ok(later.items.interact())
  assert.equal(later.items.holding, 'flower')
})

test('with a full hotbar, something else goes back to its place to make room for her flower', () => {
  const { items, flower, decoy } = atHome(false)
  items.take('decoy')
  const guns = Array.from({ length: items.slots().length - 1 }, (_, i) => {
    const { object } = addDecoy({ add: spec => spec })
    return items.add({ id: `gun-${i}`, name: 'Gun', object })
  })
  for (const { id } of guns) assert.ok(items.give(id))
  assert.ok(items.slots().every(Boolean))
  assert.ok(items.take('flower'))
  assert.equal(items.holding, 'flower')
  assert.equal(decoy.state, 'placed')
  assert.equal(flower.state, 'held')
  assert.ok(guns.every(gun => items.slots().includes(gun.id)))
})

test('on later trips there is only a flower where she died, it hums, and the clown waits for his fight', async () => {
  const save = createSave(memory())
  save.tell('told')
  const story = createStory({ sounds: { ready: () => null }, save })
  const layout = createLayout(3, 0, aeroBay), scene = new Scene(), levels = []
  const bodies = {}, world = { built: { scene }, layout, sounds: { duck: level => levels.push(level) }, pause: async () => {}, bodies, trip: { list: [], door: layout.door } }
  assert.equal(await story.join({ ...world, map: worlds.find(map => map.id !== aeroBay.id) }), null)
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
