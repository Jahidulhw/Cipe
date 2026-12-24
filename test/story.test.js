import test from 'node:test'
import assert from 'node:assert/strict'
import { clown } from '../src/clown/settings.js'
import { guide } from '../src/guide/settings.js'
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

// What happens in the loss, one thing after another.
async function loss(plan, options) {
  const at = {}, first = (name, is, time) => { if (is) at[name] ??= time }
  const seen = { near: Infinity, apart: 0, up: 0, voices: 0, black: 0 }
  let before = null
  const run = await play(plan, { from: 'loss', until: 'turn', stop: 90, ...options, each(now) {
    const { tour, her, cipe, voice, body, actor, props, time, marks, his } = now
    first('steps out', actor.shown, time)
    first('scream', voice.caption?.id === 'scream', time)
    first('black', body.dark === 1, time)
    first('asked', body.ask === 'Hold her', time)
    first('held', body.hands === 'her' && body.bowed > 0.9, time)
    first('home', voice.caption?.id === 'home', time)
    first('hum', voice.caption?.id === 'last-hum', time)
    first('gone', tour.scene === 'gone', time)
    if (!at.scream) before = { x: cipe.x, z: cipe.z }
    else if (!at.black) seen.apart = gap(cipe, before)
    if (!at['steps out']) assert.ok(!marks.list.length, 'not a drop before')
    if (body.dark === 1) {
      seen.black += 1 / 60
      if (seen.black > 0.05) assert.ok(!actor.shown, 'he is gone when it is over')
    } else if (at.black && her.lie !== 1) assert.fail('she is on the ground')
    if (at.gone && voice.speaking) seen.voices++
    if (actor.shown) seen.near = Math.min(seen.near, gap(actor.state, cipe))
    Object.assign(seen, { light: props.light.level, fade: props.her.fade.value, his: his.stains, kinds: marks.list.map(mark => mark.kind), end: time, hushed: now.music.hushed })
    options?.watch?.(now, at)
  } })
  return { run, at, seen }
}

test('he steps out behind Cipe, she shoves Cipe away, and it is her he takes', async () => {
  const { run, at, seen } = await loss()
  const order = ['steps out', 'scream', 'black', 'asked', 'held', 'home', 'hum', 'gone'].map(name => at[name])
  assert.ok(order.every(Number.isFinite), JSON.stringify(at))
  assert.deepEqual(order, [...order].sort((a, b) => a - b), JSON.stringify(at))
  assert.ok(seen.near < 1.5, `he comes within ${seen.near.toFixed(1)} m`)
  assert.ok(seen.apart > 1.6, `shoved ${seen.apart.toFixed(1)} m`)
  assert.ok(Math.abs(seen.black - clown.loss.black) < 0.3, `${seen.black.toFixed(1)} s of black`)
  assert.deepEqual(run.ids.filter(id => id in guide.lines), ['scream', 'home', 'last-hum'])
  // Her light goes out, and then there is nothing to hear for ten seconds.
  assert.equal(seen.light, 0)
  assert.equal(seen.fade, 1)
  assert.equal(seen.voices, 0)
  assert.ok(seen.hushed)
  assert.ok(seen.end - at.gone >= clown.loss.silent - 0.2, `${(seen.end - at.gone).toFixed(1)} s of silence`)
  assert.equal(seen.his, 1)
  assert.ok(seen.kinds.includes('pool') && seen.kinds.filter(kind => kind === 'splat').length > 3)
})

test('with blood off there is none, and the grass still lies flat', async () => {
  const { seen } = await loss(undefined, { gore: 'off' })
  assert.deepEqual([...new Set(seen.kinds)], ['press'])
  assert.equal(seen.his, 0)
})

test('it goes on even if he never kneels, or if he stands up again', async () => {
  const { at } = await loss(() => ({ obey: false }))
  assert.ok(at.home && at.gone && !at.held, JSON.stringify(at))
  let stood = null
  const again = await loss(({ time }) => ({ obey: stood === null || time > stood + 3 }), { watch({ body, time }, seen) {
    if (stood === null && seen.held && time > seen.held + 1) {
      stood = time
      body.kneel = null
    }
  } })
  assert.ok(stood && again.at.gone, 'he can put her down and come back')
})
