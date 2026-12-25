import test from 'node:test'
import assert from 'node:assert/strict'
import { Box3, PerspectiveCamera, Vector3 } from 'three'
import { createOpening, inspectionTarget, roomTask } from '../src/opening.js'
import { createSave } from '../src/world/save.js'
import { lines } from '../src/opening-lines.js'

function archive(value) {
  let text = JSON.stringify(value)
  return () => createSave({ getItem: () => text, setItem: (_, next) => { text = next } })
}
function inspectAll(opening) {
  for (const id of ['mirror', 'pillow', 'shelf']) assert.ok(opening.inspect(id))
  assert.equal(opening.phase, 'pc')
}

test('a new player must inspect three different objects, in any order, even across reloads', () => {
  for (const first of Object.keys(lines.objects)) {
    const load = archive()
    let opening = createOpening(load())
    assert.ok(opening.locked)
    assert.equal(opening.inspect('door'), false)
    assert.ok(opening.inspect(first))
    opening = createOpening(load())
    assert.equal(opening.inspect(first), false)
    assert.equal(opening.phase, 'look')
    for (const id of Object.keys(lines.objects)) if (first !== id) opening.inspect(id)
    assert.equal(createOpening(load()).phase, 'pc')
    assert.equal(load().armory, false)
    assert.ok(opening.locked)
  }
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
  const clip = { running: () => running, playing: () => started, interrupt() { glitches++ } }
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

test('the reticle finds the shelf, mirror and pillow but not a distant or already checked object', () => {
  const opening = createOpening(createSave())
  const camera = new PerspectiveCamera()
  const pillow = new Box3().setFromCenterAndSize(new Vector3(-1,.82,-1.2), new Vector3(1.5,.25,.4))
  for (const [id, x, y, z] of [['shelf',-2,1.7,-.6], ['mirror',1.2,1.4,-1.3], ['pillow',-1,.8,-1.2]]) {
    camera.position.set(0,1.5,6)
    camera.lookAt(x,y,z)
    assert.equal(inspectionTarget(camera, pillow, opening), null)
    camera.position.set(x / 2,1.5,.1)
    camera.lookAt(x,y,z)
    assert.equal(inspectionTarget(camera, pillow, opening), id)
    opening.inspect(id)
    assert.equal(inspectionTarget(camera, pillow, opening), null)
  }
})

test('the notification permits a direct door visit or leaving the PC without watching YouTube', () => {
  for (const seated of [true, false]) {
    const load = archive(), opening = createOpening(load())
    opening.approachDoor()
    assert.ok(opening.locked)
    inspectAll(opening)
    if (seated) {
      opening.leavePC()
      assert.equal(opening.phase, 'noise')
      opening.update(.02, { standing: true })
    } else opening.approachDoor()
    assert.equal(opening.phase, 'door')
    assert.equal(opening.locked, false)
    assert.ok(load().opened)
    assert.equal(load().armory, false)
    assert.equal(load().chapter, 'tour')
  }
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
