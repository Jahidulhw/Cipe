import { test } from 'node:test'
import assert from 'node:assert/strict'
import { Group, Scene } from 'three'
import { guide } from '../guide/settings.js'
import { createStory } from '../story/index.js'
import { createLayout } from '../world/layout.js'
import { createSave } from '../world/save.js'
import eco from '../worlds/aero-bay/index.js'
import { createDue } from './due.js'

const sounds = { ready: () => null }

// The browser's storage with an earlier save in it. load() is a reload.
function stored(data) {
  let text = JSON.stringify(data)
  const storage = { getItem: () => text, setItem: (_, value) => { text = value } }
  return function load() {
    const save = createSave(storage), events = new EventTarget(), due = createDue({ events, save })
    const story = createStory({ sounds, save })
    return {
      save, due, story,
      finish: () => events.dispatchEvent(new Event('chaseFinished')),
      get eco() { return story.waiting(guide.tour.map) },
    }
  }
}

test('only coming home after the chase makes the last visit due, and then it stays due', () => {
  const load = stored({ story: 'told', coins: 12 })
  let game = load()
  assert.equal(game.due.home(), false, 'home without finishing it')
  game.finish()
  game.due.lost()
  assert.equal(game.due.home(), false, 'he never got home from that one')
  game.finish()
  assert.equal(game.eco, false, 'not before he is home')
  assert.equal(load().save.chapter, 'truck')
  assert.equal(game.due.home(), true)
  assert.equal(game.due.home(), false, 'once')
  assert.ok(game.eco)

  // Dying there, a reload, or one more chase changes nothing.
  game.due.lost()
  assert.equal(game.save.chapter, 'finale')
  game = load()
  assert.ok(game.eco)
  game.finish()
  assert.equal(game.due.home(), false)
  assert.equal(game.save.chapter, 'finale')

  // After the credits the maps take turns again, and he still has her flower.
  game.save.finishStory()
  game = load()
  game.finish()
  assert.equal(game.due.home(), false)
  assert.equal(game.save.chapter, 'free')
  assert.equal(game.eco, false)
  assert.equal(game.save.story, 'told')
  assert.equal(game.save.coins, 12)
})

test('a save from before the ending goes to the chase, without her tour', () => {
  for (const story of ['told', 'skipped']) {
    const { save, eco: waits } = stored({ story, coins: 5, owned: [] })()
    assert.equal(save.chapter, 'truck')
    assert.equal(waits, false)
  }
  assert.ok(stored({ coins: 5 })().eco, 'who never met her still does')
})

test('the test keys can put a save back to the chase or the finale', () => {
  const { save } = stored({ story: 'told', finale: 'complete' })()
  save.rewind()
  assert.equal(save.chapter, 'truck')
  save.rewind('ready')
  assert.equal(save.chapter, 'finale')
})

test('her map opens on the start of the last visit every time, until the credits', async () => {
  const load = stored({ story: 'told', finale: 'ready' }), layout = createLayout(16, 0, eco)
  const uniforms = { elapsed: { value: -1 }, storm: { value: 0 }, cracked: { value: 0 } }
  const open = async () => {
    const scene = new Scene()
    scene.fog = { clone() { return this } }
    const built = {
      scene, loot: [], takeFigure() {}, door: { root: new Group(), update() {} },
      look: { uniforms, corrupt() {}, update() {}, finishFrame() {} },
    }
    const visit = await load().story.join({
      map: eco, built, layout, renderer: {}, sounds: { hush() {}, duck() {} }, blood: null, bodies: {},
      trip: { list: [], targets: [], door: layout.door }, stain() {}, pause: async () => {},
    })
    const { finale = false, state } = visit
    visit.leave()
    return [finale, state?.phase]
  }
  globalThis.document = { body: { dataset: {} } }
  for (let tries = 0; tries < 3; tries++) assert.deepEqual(await open(), [true, 'walk'])
  load().save.finishStory()
  assert.deepEqual(await open(), [false, undefined])
})
