import test from 'node:test'
import assert from 'node:assert/strict'
import { clown } from '../src/clown/settings.js'
import { gap, play } from './bot.js'

// The end of her story, part by part.
test('right before her favorite spot her humming stops, then the birds and the music, and a toy winds up behind him', async () => {
  const heard = [], toy = []
  let hummed = false, hushed = null, spoke = null, floated = null, nearest = Infinity, seen = false, last = 0
  const run = await play(undefined, { from: 'quiet', until: 'loss', stop: 60, each({ tour, her, cipe, voice, music, actor, time }) {
    if (tour.scene === 'walk' && voice.humming) hummed = true
    if (hushed === null && music.hushed) hushed = { time, humming: voice.humming }
    if (spoke === null && voice.caption?.id === 'hear') spoke = time
    if (actor.state.toy > 0) {
      toy.push(gap(actor.state, cipe))
      heard.push(time)
      // Behind him, for her.
      assert.ok(gap(actor.state, her) > gap(actor.state, cipe))
    }
    if (actor.flow) {
      floated ??= time
      nearest = Math.min(nearest, gap(actor.balloon.position, cipe))
    }
    seen ||= actor.shown
    last = gap(her, cipe)
  } })
  assert.ok(hummed && hushed && spoke !== null && heard.length && floated !== null)
  assert.ok(hushed.time < spoke && spoke < heard[0] && heard[0] < floated, 'one after the other')
  assert.ok(toy[0] > toy.at(-1) + 4, 'the toy comes nearer')
  assert.ok(nearest < 2.6, `the balloon passes him at ${nearest.toFixed(1)} m`)
  assert.ok(!seen, 'but he is not to be seen')
  assert.ok(last < clown.quiet.near + 0.6, 'she is close to Cipe')
  assert.deepEqual(run.ids, ['hear'])
})
