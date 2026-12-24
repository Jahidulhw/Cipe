import test from 'node:test'
import assert from 'node:assert/strict'
import { Group, PerspectiveCamera, Vector3 } from 'three'
import { createEyes } from '../src/clown/eyes.js'
import { createHints } from '../src/clown/hints.js'
import { clown } from '../src/clown/settings.js'
import { clownShape, createClown } from '../src/clown/rig.js'
import { rate, recipes } from '../src/clown/synth.js'
import { createBalloon } from '../src/clown/balloon.js'
import { createBody } from '../src/guide/tour.js'
import { createLayout } from '../src/world/layout.js'
import { aeroBay, gap, play } from './bot.js'

test('he is very tall and thin, with arms that reach past his knees', () => {
  const tall = clownShape('tall'), small = clownShape('small'), stout = clownShape('stout')
  assert.ok(tall.height > 2.7 && tall.height < 3.2 && small.height < 1.5 && stout.height > 1.7 && stout.height < 2.4)
  assert.ok(tall.shoulder - tall.upper - tall.lower < tall.knee, 'his wrists hang below his knees')
  let widest = 0
  const p = tall.parts.chest.flesh.attributes.position
  for (let i = 0; i < p.count; i++) widest = Math.max(widest, Math.abs(p.getX(i)))
  assert.ok(widest < tall.height * 0.09, `${widest.toFixed(2)} m to each side`)
  for (const { parts } of [tall, small, stout]) for (const [name, { flesh }] of Object.entries(parts)) {
    const { position, tag, rest } = flesh.attributes
    assert.ok(tag.count === position.count && rest.count === position.count && position.array.every(Number.isFinite), name)
  }
})

test('he walks with his boots planted, one squeak for each step', () => {
  for (const [build, speed] of [['tall', clown.walk.speed], ['small', 3.4], ['stout', 1.9]]) {
    const landed = []
    const rig = createClown({ build, seed: 3, step: (side, x, z) => landed.push({ side, x, z }) })
    const spot = new Vector3(), last = {}
    let z = 0, slid = 0, planted = 0
    for (let t = 0; t < 6; t += 1 / 60) {
      z += speed / 60
      rig.update(1 / 60, { x: 0, z, yaw: 0, speed })
      // Between coming down and lifting off, a boot must not slide.
      if (t > 1.5) [-1, 1].forEach((side, i) => {
        const at = rig.bones['foot' + side].getWorldPosition(spot).z, p = (rig.cycle + i / 2) % 1
        if (side in last && p > 0.1 && p < 0.33) {
          planted++
          slid = Math.max(slid, Math.abs(at - last[side]) * 60)
        }
        last[side] = at
      })
    }
    assert.ok(planted > 60 && slid < 0.05 * speed, `${build}: ${slid.toFixed(2)} m/s in ${planted} frames`)
    assert.ok(landed.length > 4 && landed.every((step, i) => !i || step.side !== landed[i - 1].side), `${build}: left, right, left`)
    const strides = landed.slice(2).map((step, i) => step.z - landed[i + 1].z)
    assert.ok(Math.max(...strides) - Math.min(...strides) < 0.12, build)
  }
})

test('he looks at whoever he is told to, tilts his head and twitches', () => {
  const rig = createClown({ seed: 8 }), look = new Vector3(3, 1.5, 3), nose = new Vector3(), middle = new Vector3()
  let tilted = 0, jerks = 0, was = false, off = 0
  for (let t = 0; t < 30; t += 1 / 60) {
    rig.update(1 / 60, { x: 0, z: 0, look })
    const { head } = rig.bones
    tilted = Math.max(tilted, Math.abs(head.rotation.z))
    if (rig.twitching && !was) jerks++
    was = rig.twitching
    if (was || t < 1) continue
    head.localToWorld(nose.set(0, 0, 1)).sub(head.getWorldPosition(middle))
    off = Math.max(off, nose.angleTo(look.clone().sub(middle)))
  }
  assert.ok(tilted > 0.3 && jerks > 6, `${tilted.toFixed(2)} rad, ${jerks} jerks`)
  assert.ok(off < 0.35, `his eyes were ${off.toFixed(2)} rad off`)
})

test('the balloon stays on its string', () => {
  const balloon = createBalloon(), hand = new Vector3()
  for (let t = 0; t < 12; t += 1 / 60) {
    hand.set(Math.sin(t) * 2, 1 + 0.4 * Math.sin(3 * t), t)
    balloon.update(1 / 60, hand)
    const far = balloon.position.distanceTo(hand)
    assert.ok(far < clown.balloon.string + 1.6 * clown.balloon.radius && Number.isFinite(far))
  }
  assert.ok(balloon.position.y > hand.y + 0.9, 'above his hand')
  for (let t = 0; t < 5; t += 1 / 60) balloon.update(1 / 60, null, { x: 1, y: 0.1, z: 0 })
  assert.ok(balloon.position.distanceTo(hand) > 3, 'and drifts off when he lets go')
})

test('every sound is made without a fault, and the loops have no seam', async () => {
  for (const [name, all] of Object.entries(recipes)) for (const make of [all].flat()) {
    const samples = await make(async () => {})
    let peak = 0, sum = 0
    for (const s of samples) {
      peak = Math.max(peak, Math.abs(s))
      sum += s * s
    }
    assert.ok(peak > 0.1 && peak < 0.95, `${name} peaks at ${peak}`)
    assert.ok(Math.sqrt(sum / samples.length) > 0.01, name)
    if (!['toy', 'patter', 'birds', 'waltz', 'piano'].includes(name)) continue
    const step = Math.max(...Array.from({ length: 4000 }, (_, i) => Math.abs(samples[i + 1] - samples[i])))
    assert.ok(Math.abs(samples[0] - samples.at(-1)) <= Math.max(0.03, step), `${name} clicks where it repeats`)
    assert.ok(samples.length > 2 * rate)
  }
})

// Her tour with someone who looks around, and the clown watching.
async function watch(look, options = {}) {
  const body = createBody(), layout = createLayout(5, 0, aeroBay)
  const calls = [], actor = {
    state: { wave: 0 }, spot: null,
    appear(x, z) { calls.push(['appear', x, z]); this.spot = { x, z }; this.state.wave = 0 },
    vanish() { calls.push(['vanish', this.state.wave]); this.spot = null },
  }
  const eyes = createEyes(layout), hints = createHints({ actor, eyes, body })
  const camera = new PerspectiveCamera(69, 16 / 9, 0.05, 430)
  const popped = []
  const run = await play(state => look?.(state, hints.state, actor) ?? {}, { from: 'stones', until: 'flower', stop: 200, ...options, each({ tour, cipe, yaw, pitch, time }) {
    camera.position.set(cipe.x, cipe.y, cipe.z)
    camera.rotation.set(pitch, yaw, 0, 'YXZ')
    const n = calls.length, was = actor.spot
    hints.update(1 / 60, { cipe, view: camera, part: tour.part, scene: tour.scene })
    const spot = was ?? actor.spot
    // He never comes or goes in plain sight, unless Cipe blinks.
    if (calls.length > n && eyes.framed(camera, spot) && !eyes.covered(camera.position, spot, 4.4, 1) && body.dark < 0.9) popped.push([hints.state, time])
  } })
  return { run, calls, popped, hints, body }
}

test('during the tour he is there three times, waves, and is gone when Cipe looks back', async () => {
  let since = null
  const { calls, popped, hints, run } = await watch(({ time, cipe, tour }, { at, seen }, actor) => {
    if (!at || (at === 'hill' && (tour.part !== 'bench' || cipe.x < -8)) || (at === 'window' && cipe.x < 17) || (at === 'water' && tour.scene !== 'asleep')) {
      since = null
      return null
    }
    since ??= time
    const { x, z } = actor.spot
    return time - since < 3 ? { look: { x, y: cipe.y + 1, z } } : { look: { x: cipe.x * 2 - x, y: cipe.y, z: cipe.z * 2 - z } }
  })
  assert.deepEqual(hints.state.log.map(({ name }) => name).concat(hints.state.at ?? []), ['hill', 'window', 'water'])
  assert.deepEqual(popped, [])
  assert.equal(calls.filter(([what]) => what === 'appear').length, 3)
  assert.ok(calls.filter(([what, wave]) => what === 'vanish' && wave === 1).length >= 2, 'he waved each time')
  // She says nothing about him.
  assert.ok(!run.ids.some(id => /clown/.test(id)))
})

test('someone who only follows her never sees him pop in or out, and he keeps out of the way', async () => {
  const { popped, calls, hints } = await watch()
  assert.deepEqual(popped, [])
  assert.ok(calls.length && hints.state.log.length >= 1)
})
