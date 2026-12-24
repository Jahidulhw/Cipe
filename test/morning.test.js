import assert from 'node:assert/strict'
import test from 'node:test'
import { PerspectiveCamera, Scene, Vector3 } from 'three'
import { createCeilingLight } from '../src/lights.js'
import { startMorning } from '../src/morning.js'
import { createPlayer } from '../src/player.js'
import { createRoom } from '../src/room.js'
import { morning } from '../src/config.js'

test('solo starts asleep with the light off, pauses the alarm and wakes facing the switch', t => {
  const element = () => Object.assign(new EventTarget(), {
    style: {}, classList: { toggle() {}, add() {}, remove() {} }, querySelector: () => ({}),
  })
  const objective = element()
  objective.hidden = true
  globalThis.document = Object.assign(element(), {
    body: element(), querySelector: element, getElementById: id => id === 'objective' ? objective : element(),
  })
  globalThis.window = new EventTarget()
  t.after(() => { delete globalThis.document; delete globalThis.window })
  const scene = new Scene()
  createRoom(scene)
  const camera = new PerspectiveCamera()
  const ceilingLight = createCeilingLight(scene)
  const sounds = []
  const alarm = {
    start: () => sounds.push('start'), stop: () => sounds.push('stop'),
    pause: paused => sounds.push(paused ? 'pause' : 'resume'),
  }
  let intro
  const controls = createPlayer(camera, element(), {
    waking: () => intro.waking, onPause: paused => intro.pause(paused),
  })
  intro = startMorning({ camera, controls, scene, ceilingLight, alarm })
  controls.enter()
  const tick = () => {
    controls.update(1 / 60)
    if (controls.playing()) intro.update(1 / 60)
    return intro.cameraFor(camera)
  }
  tick()
  assert.equal(controls.restWeight, 1)
  assert.ok(controls.bedPose && intro.asleep && !controls.active())
  assert.ok(!ceilingLight.on && objective.hidden)
  document.dispatchEvent(Object.assign(new Event('keydown'), { code: 'Escape' }))
  for (let n = 0; n < 200; n++) tick()
  assert.ok(intro.asleep && !controls.playing())
  controls.enter()
  for (let n = 0; n < 60 * (morning.riseAt + morning.riseTime) + 5; n++) tick()
  assert.deepEqual(sounds, ['start', 'pause', 'resume', 'stop'])
  assert.ok(!controls.resting() && controls.active())
  assert.ok(ceilingLight.reachable(camera) && !ceilingLight.on && !objective.hidden)
  const spot = scene.getObjectByName('lightSwitch').getWorldPosition(new Vector3()).project(tick())
  assert.ok(Math.hypot(spot.x, spot.y) < 1e-6)
  ceilingLight.set(true)
  for (let n = 0; n < 60 * morning.pullBack; n++) tick()
  assert.ok(objective.hidden && intro.complete)
  assert.equal(tick(), camera)
  ceilingLight.set(false)
  tick()
  assert.ok(objective.hidden)
})
