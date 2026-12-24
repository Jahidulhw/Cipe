import { test } from 'node:test'
import assert from 'node:assert/strict'
import { Group } from 'three'
import { createPlace } from '../guide/place.js'
import { createBody } from '../guide/tour.js'
import { createVoice } from '../guide/voice.js'
import { siteOf } from '../story/ending.js'
import { createLayout } from '../world/layout.js'
import eco from '../worlds/aero-bay/index.js'
import { createFarewell } from './farewell.js'
import { createMemories } from './memories.js'

const place = createPlace(createLayout(16, 0, eco))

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
