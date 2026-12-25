import test from 'node:test'
import assert from 'node:assert/strict'
import { bay, guideWait as waits, world } from '../src/config.js'
import { createPlace } from '../src/guide/place.js'
import { guide } from '../src/guide/settings.js'
import { createStone } from '../src/story/stones.js'
import { createLayout } from '../src/world/layout.js'
import { worlds } from '../src/worlds/index.js'
import { createRotation } from '../src/world/rotation.js'
import { aeroBay, gap, play, wrap } from './bot.js'

const { tour: spec } = guide
const globe = { x: bay.plaza.x, z: bay.plaza.z }

test('he follows: she peeks out, waves, walks him to the globe and falls over once', async () => {
  let waved = 0, showed = 0, hid = 0
  const run = await play(undefined, { each({ tour, her }) {
    if (tour.scene === 'greet') waved = Math.max(waved, her.wave)
    if (tour.scene === 'arrive') showed = Math.max(showed, her.present)
    if (tour.scene === 'peek') hid = Math.max(hid, Math.abs(her.lean))
  } })
  assert.deepEqual(run.scenes.slice(0, 6), ['peek', 'greet', 'walk', 'trip', 'walk', 'arrive'])
  assert.equal(run.falls, 1)
  assert.deepEqual([waved, showed], [1, 1])
  assert.ok(Math.abs(hid - guide.animations.peek.lean) < 1e-6)
  for (const id of ['psst', 'hello', 'name', 'follow', 'wah', 'trip', 'tada', 'quiet']) assert.equal(run.ids.filter(said => said === id).length, 1, id)
  assert.equal(run.lines.find(line => line.id === 'hello').name, '???', 'a stranger until she says her name')
  assert.equal(run.lines.find(line => line.id === 'follow').name, guide.name)
  assert.ok(gap(run.her, globe) < bay.plaza.radius && run.time > 30 && run.time < 90, `${run.time.toFixed(0)} s`)
})

test('he never turns round: she calls again, then comes out by herself', async () => {
  const run = await play(({ tour }) => tour.scene === 'peek' ? { look: { x: 0, y: 1, z: -40 } } : {})
  assert.ok(run.ids.indexOf('psst') < run.ids.indexOf('behind') && run.ids.indexOf('behind') < run.ids.indexOf('hello'))
  assert.ok(run.tour.part === 'ledge' && run.ids.includes('tada'))
})

test('he falls behind: she stops, turns to him, and only goes on from there when he is near', async () => {
  let idle = 0, stopped = null, on = null, moved = 0
  const run = await play(({ tour, cipe }) => tour.scene === 'walk' && tour.progress > 0.2 && (idle += 1 / 60) < 60 ? { to: cipe } : {}, { each({ tour, her, cipe, time }) {
    if (tour.waiting) {
      stopped ??= { time, x: her.x, z: her.z }
      if (time > stopped.time + 1) {
        moved = Math.max(moved, gap(her, stopped))
        if (gap(her, cipe) > waits.stop - 0.5) assert.ok(Math.abs(wrap(Math.atan2(cipe.x - her.x, cipe.z - her.z) - her.yaw)) < 0.95, 'facing him')
      }
    } else if (stopped && on === null) on = gap(her, cipe)
  } })
  assert.ok(run.farthest < waits.stop + 0.6, `she got ${run.farthest.toFixed(1)} m away`)
  assert.ok(moved < 0.6 && on < waits.back + 0.1, `moved ${moved.toFixed(2)} m, on at ${on.toFixed(1)} m`)
  assert.ok(run.ids.includes('found') && run.tour.part === 'ledge' && run.ids.includes('tada'))
})

test('she waits as long as it takes, and calls once, then only now and then', async () => {
  const done = new Set()
  let since = null, sat = null, place = null, calls = []
  const away = { x: 45, z: 44 }
  const run = await play(({ tour, time }) => ['peek', 'greet'].includes(tour.scene) || time > 240 ? {} : { to: away, look: { x: 60, y: 2, z: 60 } }, { stop: 330, each({ tour, her, voice, time, cipe }) {
    if (!tour.waiting || time > 235) return
    since ??= time
    if (time > since + 1) place ??= { x: her.x, z: her.z }
    if (place) assert.ok(gap(her, place) < 0.5, 'never without him')
    if (her.rest === 1) sat ??= time - since
    if (her.swing) done.add('swing')
    if (voice.humming) done.add('hum')
    if (her.look && Math.abs(wrap(Math.atan2(her.look.x - her.x, her.look.z - her.z) - her.yaw)) > 0.8) done.add('look')
    if (gap(her, cipe) > waits.marker) assert.ok(tour.marked)
    const { id } = voice.speaking ? voice.caption : {}
    if (id in guide.lines && calls.at(-1)?.id !== id) calls.push({ id, at: time - since })
  } })
  assert.deepEqual([...done].sort(), ['hum', 'look', 'swing'])
  assert.ok(sat > waits.sit && sat < waits.sit + 1.5, `sat down after ${sat} s`)
  calls = calls.filter(({ at }) => at > 1)
  assert.equal(calls[0].id, 'come')
  assert.ok(Math.abs(calls[0].at - waits.call) < 0.5)
  assert.equal(calls.filter(({ id }) => id === 'come').length, 1)
  for (let i = 1; i < calls.length; i++) {
    assert.ok(calls[i].at - calls[i - 1].at > waits.again - 0.5)
    assert.notEqual(calls[i].id, calls[i - 1].id)
  }
  assert.ok(calls.length > 5)
  assert.ok(run.tour.part === 'ledge' && run.ids.includes('tada'), 'and goes on when he comes back')
  assert.equal(run.her.rest, 0)
})

test('she waves when he looks at her from afar', async () => {
  let waved = false, idle = 0
  await play(({ tour, cipe }) => tour.scene === 'walk' && tour.progress > 0.2 && (idle += 1 / 60) < 20 ? { to: cipe } : {}, { each({ tour, her }) { waved ||= tour.waiting && her.wave === 1 } })
  assert.ok(waved)
})

test('a line he walks out on is said again once he is back, and nothing goes on without him', async () => {
  let left = null
  const run = await play(({ tour, cipe, time }) => {
    if (left === null && tour.part === 'globe' && tour.scene === 'arrive' && tour.her.present === 1) left = time
    return left !== null && time < left + 14 ? { to: { x: cipe.x + 5, z: cipe.z + 9 }, speed: 12 } : {}
  }, { stop: 260 })
  const ids = run.ids.filter(id => ['tada', 'come', 'quiet'].includes(id))
  assert.deepEqual(ids, ['tada', 'come', 'tada', 'quiet'])
})

test('he runs ahead: she comes after him, or waits for him to come back if he goes too far', async () => {
  const near = await play(({ tour }) => tour.scene === 'peek' ? { to: { x: 0.9, z: 39.6 }, speed: world.sprint } : {})
  assert.ok(near.ids.includes('hello') && near.ids.includes('tada') && !near.ids.includes('come'))
  let ahead = null
  const far = await play(({ time }) => (time < 60 ? { to: { x: -13, z: 11 }, speed: world.sprint } : {}), { each({ her, cipe, time }) {
    if (time > 40 && time < 60) ahead = { door: gap(her, { x: bay.entrance.x ?? 0, z: bay.entrance.z }), gap: gap(her, cipe) }
  } })
  assert.ok(ahead.door < 4 && ahead.gap > 20, JSON.stringify(ahead))
  assert.ok(far.tour.part === 'ledge' && far.ids.includes('hello'))
})

test('she waits in every part up to the quiet moment, and not after it', async () => {
  for (const [part, until] of [['ledge', 'stones'], ['stones', 'bench'], ['bench', 'flower'], ['flower', 'quiet'], ['quiet', 'loss']]) {
    let waited = 0, was = null
    const run = await play(({ time, cipe }) => (time > 4 && time < 50 ? { to: { x: cipe.x + (part === 'bench' ? 0 : 4), z: cipe.z + 9 }, speed: 6, obey: false } : {}), { from: part, until, stop: 260, each({ tour, time }) {
      if (tour.waiting) waited += 1 / 60
      if (tour.scene === 'quiet') assert.ok(!tour.waiting && !tour.marked)
      if (time > 20 && time < 48) {
        was ??= tour.progress
        assert.ok(tour.waiting && tour.part === part && tour.progress === was, `${part} at ${time.toFixed(0)}`)
      }
    } })
    assert.ok(waited > 28 && run.tour.part === until, `${part}: ${waited.toFixed(0)} s, then ${run.tour.part}`)
  }
  await play(({ tour, cipe }) => (tour.scene === 'quiet' ? { to: { x: cipe.x - 9, z: cipe.z }, speed: 9 } : {}), { from: 'quiet', until: 'loss', stop: 60, each({ tour }) {
    if (tour.scene === 'quiet') assert.ok(!tour.waiting)
  } })
})

test('he walks into her: she steps aside and stays near her place', async () => {
  let deepest = Infinity, spot = null, farthest = 0
  await play(({ her, cipe, time }) => ({ to: time > 3 ? { x: her.x * 2 - cipe.x, z: her.z * 2 - cipe.z } : null }), { each({ tour, her }) {
    if (tour.scene !== 'arrive') return
    spot ??= { x: her.x, z: her.z }
    farthest = Math.max(farthest, gap(spot, her))
  } })
  assert.ok(farthest < 3.4, `pushed ${farthest.toFixed(1)} m`)
})

test('the first tour has no skip control and continues through the fall', async () => {
  assert.equal(spec.skip, undefined)
  const run = await play(() => ({ skip: true }))
  assert.equal(run.tour.skip, undefined)
  assert.ok(run.scenes.includes('trip'))
  assert.ok(run.scenes.includes('arrive'))
})

test('she looks where he looks, with a face and a line for each sight', async () => {
  const points = { garden: [-40, 5, -13], tower: [-8, 32, -145], hall: [24, -3, -9], wind: [55, 24, -23], sea: [-4, -9, -60], sky: [-10, 70, -20], door: [0, 1.2, 46] }
  const faces = new Set()
  for (const [name, [x, y, z]] of Object.entries(points)) {
    let looked = false
    const run = await play(({ tour }) => tour.scene === 'walk' && tour.progress > 0.35 ? { look: { x, y, z } } : {}, { each({ tour, her }) {
      if (tour.scene !== 'walk' || tour.progress < 0.35 || !her.look) return
      const seen = Math.atan2(her.look.x - her.x, her.look.z - her.z), there = Math.atan2(x - her.x, z - her.z)
      if (her.mood === spec.sights[name].mood && Math.abs(wrap(seen - there)) < 0.3) looked = true
    } })
    assert.ok(looked, `turned to the ${name}`)
    assert.ok(run.ids.includes(`look-${name}`), `said something about the ${name}`)
    assert.equal(run.ids.filter(id => id === `look-${name}`).length, 1)
    faces.add(guide.faces[spec.sights[name].mood])
  }
  assert.ok(faces.size >= 5)
})

test('he lifts her over the wall, and from then on she stays close', async () => {
  let highest = 0, over = false, farthest = 0
  const run = await play(undefined, { from: 'ledge', until: 'bench', each({ tour, her, cipe, place }) {
    if (tour.scene === 'carried') {
      highest = Math.max(highest, her.base)
      assert.ok(gap(her, cipe) < 2.1, 'in his arms')
    }
    if (tour.part === 'ledge' && tour.scene === 'ledge' && highest) over = her.z < place.wall(her.x).z - 0.5 && her.base === 0 && her.lie === 0
    if (tour.part === 'stones') farthest = Math.max(farthest, gap(her, cipe))
  } })
  assert.ok(highest > 0.7, `lifted ${highest.toFixed(2)} m`)
  assert.ok(over, 'set down on the beach side')
  assert.deepEqual(run.asked.slice(0, 2), ['Lift her over', 'Carry her over the wall'])
  assert.ok(farthest < spec.close.far + 1, `${farthest.toFixed(1)} m away`)
})

test('she waits at the wall, and in his arms, for as long as he takes', async () => {
  const run = await play(({ time }) => ({ obey: time > 80 }), { from: 'ledge', until: 'stones' })
  assert.ok(run.ids.filter(id => id === 'ledge-ask').length >= 3)
  const lost = await play(({ body, cipe, time }) => body.hands === 'her' && time < 60 ? { to: { x: -20, z: 0 } } : {}, { from: 'ledge', until: 'stones' })
  assert.ok(lost.ids.includes('ledge-way') && lost.tour.part === 'stones')
})

test('she cheers at every throw: a skip, a plop, or one that never leaves the beach', async () => {
  const cheers = new Set()
  for (const [aim, line] of [[-5.5, 'skip-many'], [24, 'skip-none'], [-60, 'skip-sand']]) {
    let happy = 0
    const run = await play(({ body, cipe }) => body.key === 'Click' ? { look: { x: cipe.x + 4, y: cipe.y + aim, z: cipe.z - 30 } } : {}, { from: 'stones', until: 'bench', each({ her, voice }) {
      if (voice.caption?.id === line && her.reach === 1) happy = Math.max(happy, her.hop)
    } })
    assert.ok(run.ids.includes(line), `${line}: ${run.ids.join()}`)
    assert.ok(happy > guide.animations.hop.height, 'jumping with both arms up')
    cheers.add(line)
  }
  assert.equal(cheers.size, 3)
  // Not in the mood for stones: she has her go and they move on.
  const lazy = await play(() => ({ obey: false }), { from: 'stones', until: 'bench' })
  assert.ok(lazy.tour.part === 'bench' && lazy.ids.includes('practice') && !lazy.ids.some(id => id.startsWith('skip')))
})

test('a stone hops when it comes in flat and fast, and sinks when it does not', () => {
  const place = { sea: 0, coast: () => 0, elevation: () => 0.4 }
  const thrown = (dy, z = -1) => {
    const stone = createStone({ from: { x: 0, y: 0.72, z }, velocity: { x: 0, y: dy * spec.stones.speed, z: -spec.stones.speed }, place })
    for (let i = 0; i < 1200 && !stone.ends; i++) stone.step(1 / 120)
    return stone
  }
  assert.ok(thrown(0).hops >= spec.stones.many)
  assert.ok(thrown(0).hops > thrown(0.3).hops)
  assert.equal(thrown(1).hops, 0)
  assert.deepEqual([thrown(0).ends, thrown(-1, 6).ends], ['water', 'sand'])
})

test('she dozes off on the bench, with him beside her or not, and wakes up embarrassed', async () => {
  for (const sits of [true, false]) {
    let slept = 0, deepest = 0, seated = false, eye = Infinity
    const run = await play(() => ({ obey: sits }), { from: 'bench', until: 'flower', each({ tour, her, cipe, posture, place }) {
      if (tour.scene === 'asleep') {
        slept += 1 / 60
        deepest = Math.max(deepest, her.nod)
        if (posture.sit === 1) {
          seated = true
          eye = cipe.y - place.elevation(cipe.x, cipe.z)
        }
        assert.ok(her.sit === 1 && her.base > 0.1)
      }
    } })
    assert.ok(slept > spec.nap.sleep - 0.1 && slept < spec.nap.sleep + 4 && deepest === 1)
    assert.equal(seated, sits)
    if (sits) assert.ok(eye > 0.9 && eye < 1.35, `his eyes are ${eye.toFixed(2)} m up`)
    for (const id of ['doze', 'wake', 'last-3']) assert.equal(run.ids.filter(said => said === id).length, 1)
    assert.equal(run.lines.find(line => line.id === 'wake').mood, 'shy')
  }
})

test('she gives him the flower once he takes it, and it is in his hand from then on', async () => {
  let offered = false, early = false
  const run = await play(({ time }) => ({ obey: time > 40 }), { from: 'flower', until: 'quiet', each({ tour, body, palms, time }) {
    if (palms.children.length) offered = true
    if (time < 40 && body.hands) early = true
  } })
  assert.ok(offered && !early)
  assert.equal(run.body.hands, 'flower')
  assert.ok(run.ids.filter(id => id === 'flower').length >= 2, 'she says it again while he waits')
})

test('the whole tour runs from the door in about three to five minutes, and she keeps saving one spot for last', async () => {
  const run = await play(undefined, { until: 'quiet', stop: 420 })
  assert.deepEqual(run.parts.slice(0, 6), ['meet', 'globe', 'ledge', 'stones', 'bench', 'flower'])
  assert.ok(run.time > 150 && run.time < 300, `${run.time.toFixed(0)} s`)
  for (const id of ['last-1', 'last-2', 'last-3']) assert.equal(run.ids.filter(said => said === id).length, 1, id)
})

test('her ways are on open ground and clear of everything, in any version of the map', () => {
  const { paths, route } = spec
  const ways = [route, [route.at(-1), ...paths.ledge], [paths.ledge.at(-1), ...paths.stones], [paths.stones.at(-1), ...paths.bench], paths.flower, [paths.flower.at(-1), ...paths.spot]]
  for (let seed = 1; seed <= 60; seed++) {
    const { boxes, terrain } = createLayout(seed * 7919, 0, aeroBay)
    for (const [n, way] of ways.entries()) for (let i = 1; i < way.length; i++) for (let k = 0; k <= 8; k++) {
      const [x, z] = [0, 1].map(axis => way[i - 1][axis] + (way[i][axis] - way[i - 1][axis]) * k / 8)
      for (const box of boxes) {
        const away = Math.hypot(Math.max(0, Math.abs(x - box.x) - box.w / 2), Math.max(0, Math.abs(z - box.z) - box.d / 2))
        assert.ok(away > 0.6, `${box.kind} ${away.toFixed(1)} m from way ${n}, at ${x.toFixed(1)}, ${z.toFixed(1)}`)
      }
      assert.ok(terrain.edge(x, z) > (n ? 1.5 : 5))
    }
  }
})

test('the map with the tour can be put next, and later doors go back to normal', () => {
  const rotation = createRotation(worlds, () => 0.99)
  rotation.choose(aeroBay)
  assert.equal(rotation.next(), aeroBay)
  rotation.entered(aeroBay)
  assert.notEqual(rotation.next(), aeroBay)
  rotation.choose(undefined)
  assert.notEqual(rotation.next(), aeroBay)
})
