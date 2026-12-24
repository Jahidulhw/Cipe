import { test } from 'node:test'
import assert from 'node:assert/strict'
import { EqualStencilFunc, Group } from 'three'
import { bay, journey } from '../config.js'
import { createPlace } from '../guide/place.js'
import { createBody } from '../guide/tour.js'
import { createVoice } from '../guide/voice.js'
import { siteOf } from '../story/ending.js'
import { createLayout } from '../world/layout.js'
import eco from '../worlds/aero-bay/index.js'
import { breakBay } from './bay.js'
import { createFarewell } from './farewell.js'
import { createMemories } from './memories.js'

const place = createPlace(createLayout(16, 0, eco))

test('the final visit is off without the development preview or story progression', () => {
  assert.equal(journey.finalVisit, false)
})

test('the doorway shows broken Eco in grey and the flower keeps its colour after entry', () => {
  const garden = new Group(), passes = []
  const uniforms = { elapsed: { value: -1 }, cracked: { value: 0 } }
  const look = {
    uniforms,
    corrupt() { uniforms.elapsed.value = 0 },
    update() {
      assert.equal(uniforms.cracked.value, 1)
      assert.ok(uniforms.elapsed.value >= bay.corruption.rain[1] + bay.corruption.skylineFall)
      this.broken = true
    },
    finishFrame() {},
    restore() { this.broken = false },
  }
  const built = { look }
  const renderer = {
    autoClear: true,
    getDrawingBufferSize: size => size.set(1, 1),
    copyFramebufferToTexture() {},
    render({ material }) {
      assert.equal(this.autoClear, false)
      assert.equal(material.stencilWrite, true)
      assert.equal(material.stencilFunc, EqualStencilFunc)
      passes.push([material.stencilRef, material.uniforms.flower.value])
    },
  }
  const visit = breakBay(built, renderer, garden)
  assert.ok(look.broken)
  assert.equal(garden.visible, false)
  visit.preview()
  assert.deepEqual(passes, [[1, false]])
  assert.equal(renderer.autoClear, true)
  passes.length = 0
  built.finishFrame()
  assert.deepEqual(passes, [[0, false], [1, true]])
  visit.restore()
  assert.equal(look.broken, false)
  assert.equal(built.finishFrame, look.finishFrame)
  visit.dispose()
})

test('rushing from the ledge to the stones queues the second line and backtracking never repeats it', () => {
  const voice = createVoice()
  const memories = createMemories(place, voice)
  const lines = []
  function at(p, seconds) {
    const ear = { ...p, y: place.elevation(p.x, p.z) + 1.5 }
    for (let t = 0; t < seconds; t += 0.05) {
      memories.update(0.05, ear, 0)
      if (voice.caption && lines.at(-1) !== voice.caption.id) lines.push(voice.caption.id)
    }
  }
  const ledge = memories.next
  at(place.bench, 1)
  at(ledge, 1)
  at(place.pebbles, 0.5)
  at(ledge, 6)
  assert.equal(memories.ready, false)
  at(place.bench, 7)
  at(place.pebbles, 4)
  assert.equal(memories.ready, true)
  assert.deepEqual(lines, ['ledge-ask', 'skip-some', 'doze'])
  assert.equal(memories.next.x, place.loss.x)
})

test('sitting has no timeout, then the door leads to credits, one giggle and black', () => {
  const body = createBody(), root = new Group(), phases = [], heard = []
  const voice = createVoice()
  const say = voice.say
  voice.say = id => { heard.push(id); return say(id) }
  let locked, silent = false
  const built = { door: { root, update(time, sealed) { locked = sealed } } }
  const farewell = createFarewell({
    place, site: siteOf(place), body, built, voice,
    speaker: { silence() { silent = true } }, change: phase => phases.push(phase),
  })
  const hud = { update() {}, credits: () => true }
  const flower = { ...place.loss, y: 1 }
  const tick = (t, position = flower) => farewell.update(phases.at(-1), t, 0.05, position, null, hud, flower)
  farewell.sit(flower)
  tick(3600)
  assert.ok(body.seat)
  assert.equal(root.visible, false)
  assert.deepEqual(phases, ['sit'])
  body.seat = null
  tick(3601)
  assert.equal(root.visible, true)
  farewell.draw('door', 0, 1, flower)
  assert.equal(locked, false)
  tick(2, farewell.door)
  tick(2)
  tick(16)
  assert.ok(silent)
  for (let t = 0; t < 20; t += 0.05) tick(t)
  assert.deepEqual(phases, ['sit', 'door', 'leave', 'credits', 'flower', 'black'])
  assert.deepEqual(heard, ['giggle-1'])
  assert.equal(body.dark, 1)
})
