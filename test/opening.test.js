import test from 'node:test'
import assert from 'node:assert/strict'
import { PerspectiveCamera } from 'three'
import { createOpening, lookingInMirror, roomTask } from '../src/opening.js'
import { createSave } from '../src/world/save.js'
import { lines } from '../src/opening-lines.js'

function archive(value) {
  let text = JSON.stringify(value)
  return () => createSave({ getItem: () => text, setItem: (_, next) => { text = next } })
}
function inspectAll(opening) {
  for (const id of ['light', 'mirror', 'pillow']) assert.ok(opening.inspect(id))
  assert.equal(opening.phase, 'pc')
}

test('the room requires lights, mirror and pillow in order across reloads', () => {
  const load = archive()
  let opening = createOpening(load())
  assert.equal(opening.inspect('mirror'), false)
  assert.ok(opening.inspect('light'))
  assert.equal(opening.inspect('pillow'), false)
  opening = createOpening(load())
  assert.equal(opening.next, 'mirror')
  assert.ok(opening.inspect('mirror'))
  assert.equal(opening.inspect('mirror'), false)
  assert.ok(opening.inspect('pillow'))
  assert.equal(createOpening(load()).phase, 'pc')
  assert.equal(load().armory, false)
  assert.ok(opening.locked)
})

test('legacy saves and multiplayer bypass the opening without marking a fresh solo game complete', () => {
  for (const data of [{}, { coins: 29 }, { story: 'skipped' }, { finale: 'ready' }]) {
    assert.equal(createOpening(archive(data)()).locked, false)
  }
  const save = createSave()
  assert.equal(createOpening(save, true).phase, 'done')
  assert.equal(createOpening(save).phase, 'look')
})

test('holding X cannot bypass inspections or finish the opening at the PC', () => {
  const load = archive(), opening = createOpening(load())
  assert.equal(lines.skip, undefined)
  opening.update(5, { skip: true })
  assert.equal(opening.phase, 'look')
  assert.ok(opening.locked)
  inspectAll(opening)
  opening.update(5, { skip: true, focused: true })
  assert.equal(opening.phase, 'pc')
  assert.equal(load().opened, false)
})

for (const playable of [true, false]) test('interrupt once after 20 seconds with ' + (playable ? 'a playable video' : 'an unavailable embed'), () => {
  const load = archive(), opening = createOpening(load())
  let running = true, started = false, glitches = 0
  const clip = { running: () => running && (!playable || started), interrupt() { glitches++ } }
  const watch = seconds => opening.update(seconds, { focused: true, standing: false })
  opening.watch(clip)
  watch(30)
  assert.equal(glitches, 0)
  inspectAll(opening)
  opening.watch(clip)
  if (playable) {
    watch(4)
    started = true
  }
  watch(8)
  running = false
  watch(30)
  running = true
  opening.update(40, { focused: false })
  watch(11.9)
  assert.equal(glitches, 0)
  watch(.2)
  assert.equal(glitches, 1)
  assert.ok(opening.locked)
  opening.watch(clip)
  watch(25)
  assert.equal(glitches, 1)
  opening.update(.02, { standing: true })
  assert.equal(opening.phase, 'door')
  assert.equal(opening.locked, false)
  assert.equal(createOpening(load()).phase, 'done')
  assert.equal(load().armory, false)
  opening.update(.02, { away: true })
  assert.equal(opening.phase, 'done')
})

test('the mirror must be nearby and in the reticle', () => {
  const camera = new PerspectiveCamera()
  camera.position.set(.7, 1.5, -.1)
  camera.lookAt(1.2, 1.4, -1.3)
  assert.ok(lookingInMirror(camera))
  camera.lookAt(-2, 1.5, 0)
  assert.equal(lookingInMirror(camera), false)
  camera.position.set(1.2, 1.5, 1.3)
  camera.lookAt(1.2, 1.4, -1.3)
  assert.equal(lookingInMirror(camera), false)
})

test('sitting at the PC without a video cannot unlock Eco, and Cipe reacts once after the hum starts', () => {
  const load = archive(), opening = createOpening(load())
  inspectAll(opening)
  opening.update(60, { focused: true })
  opening.update(60, { standing: true })
  assert.ok(opening.locked)
  assert.equal(load().opened, false)
  opening.watch({ running: () => true, interrupt() {} })
  opening.update(20, { focused: true })
  assert.equal(opening.phase, 'noise')
  opening.update(2, { audible: false })
  assert.equal(opening.reacting, false)
  opening.update(1, { audible: true })
  assert.ok(opening.reacting)
  opening.update(3, { standing: true, audible: true })
  assert.equal(opening.reacting, false)
  assert.equal(opening.locked, false)
})

test('returning players see a room objective appropriate to their progress', () => {
  const save = archive({ coins: 0 })()
  assert.equal(roomTask(save, false), lines.eco)
  save.tell('told')
  assert.equal(roomTask(save, false), lines.install)
  save.updateArmory(0)
  save.updateArmory(10000)
  assert.equal(roomTask(save, false), lines.equip)
  save.buy('vale')
  assert.equal(roomTask(save, false), lines.chase)
  assert.equal(roomTask(save, true), lines.enter)
  save.returnFromTruck()
  assert.equal(roomTask(save, false), lines.finale)
})
