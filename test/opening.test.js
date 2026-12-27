import test from 'node:test'
import assert from 'node:assert/strict'
import { PerspectiveCamera } from 'three'
import { createOpening, lookingInMirror, roomTask } from '../src/opening.js'
import { opening as timing } from '../src/config.js'
import { createSave } from '../src/world/save.js'
import { doorSong } from '../src/truck/index.js'
import { door, room } from '../src/config.js'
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

test('both morning save formats resume with the light on and preserve task order', () => {
  for (const light of ['lights', 'light']) {
    const load = archive({ opened: false, inspected: [light, 'pillow'] })
    const opening = createOpening(load())
    assert.ok(opening.locked && opening.seen('light'))
    assert.equal(opening.count, 1)
    assert.equal(opening.next, 'mirror')
    assert.ok(opening.inspect('mirror'))
    assert.deepEqual(load().inspected, ['light', 'mirror'])
    assert.equal(createOpening(load()).next, 'pillow')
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

for (const playable of [true, false]) test('the glitch hits once, ' + (playable ? 'soon after the video starts playing' : 'even if the video never plays'), () => {
  const load = archive(), opening = createOpening(load())
  let running = true, playing = false, flickers = 0, glitches = 0, restored = 0
  const clip = { running: () => running, playing: () => playing,
    flicker() { flickers++ }, interrupt() { glitches++ }, restore() { restored++ } }
  const watch = (seconds, focused = true) => {
    for (let n = Math.round(seconds * 20); n > 0; n--) opening.update(.05, { focused, standing: false })
  }
  opening.watch(clip)
  watch(30)
  assert.equal(glitches, 0)
  inspectAll(opening)
  opening.watch(clip)
  watch(1)
  playing = playable
  // Nothing counts while the window is minimized or he is away from the PC.
  running = false
  watch(30)
  running = true
  watch(30, false)
  const left = playable ? timing.playing : timing.clicked - 1
  watch(left - timing.flickers[0] - .1)
  assert.equal(flickers, 0)
  watch(timing.flickers[0])
  assert.deepEqual([flickers, glitches], [timing.flickers.length, 0])
  watch(.2)
  assert.deepEqual([opening.phase, glitches], ['glitch', 1])
  assert.equal(createOpening(load()).phase, 'done', 'reloading during the glitch cannot replay it')
  assert.ok(opening.locked)
  // It ends on time even if he walks away or picks another video.
  opening.watch(clip)
  watch(timing.glitch - .3, false)
  assert.deepEqual([opening.phase, restored], ['glitch', 0])
  watch(.4, false)
  assert.deepEqual([opening.phase, restored, glitches], ['noise', 1, 1])
  opening.update(.02, { standing: true })
  assert.equal(opening.phase, 'door')
  assert.equal(opening.locked, false)
  assert.equal(createOpening(load()).phase, 'done')
  assert.equal(load().armory, false)
  opening.update(.02, { away: true })
  assert.equal(opening.phase, 'done')
})

test('a late start gets six seconds of playback even past ten seconds from the click', () => {
  const opening = createOpening(archive()())
  inspectAll(opening)
  let playing = false
  opening.watch({ running: () => true, playing: () => playing, flicker() {}, interrupt() {} })
  const advance = seconds => opening.update(seconds, { focused: true })
  advance(8)
  playing = true
  advance(5.99)
  assert.equal(opening.phase, 'pc')
  advance(.01)
  assert.equal(opening.phase, 'glitch')
})

test('a video that stalls still glitches ten seconds after the click', () => {
  const opening = createOpening(archive()())
  inspectAll(opening)
  let time = 0
  opening.watch({ running: () => true, playing: () => time > 3 && time < 5, flicker() {}, interrupt() {}, restore() {} })
  while (opening.phase === 'pc' && time < 60) { time += .05; opening.update(.05, { focused: true }) }
  assert.ok(Math.abs(time - 10) < .11)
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
  opening.watch({ running: () => true, playing: () => true, flicker() {}, interrupt() {}, restore() {} })
  opening.update(timing.playing, { focused: true })
  assert.equal(opening.phase, 'glitch')
  opening.update(timing.glitch, { focused: true })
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
  assert.equal(roomTask(save, false), 'Her song is playing outside...')
  assert.equal(roomTask(save, true), lines.enter)
  save.returnFromTruck()
  assert.equal(roomTask(save, false), lines.finale)
})

test('the truck chime comes through the shut door once and fades when it opens', () => {
  const calls = [], camera = new PerspectiveCamera()
  const outside = doorSong({
    pause() {}, update() {},
    play(name, options) {
      calls.push({ name, ...options })
      return { playing: true, stop() { this.playing = false; calls.push('stop') } }
    },
  })
  outside(false)
  outside(true, camera)
  outside(true, camera)
  const [song] = calls
  assert.equal(song.name, 'tune')
  assert.ok(song.at.x < -room.width / 2 && song.at.z === door.z)
  assert.ok(song.volume < .5 && song.below > 0 && song.below < 1000)
  outside(false)
  outside(true, camera)
  assert.deepEqual(calls, [song, 'stop'])
})
