import test from 'node:test'
import assert from 'node:assert/strict'
import { bay, player, world } from '../src/config.js'
import { createPlace } from '../src/guide/place.js'
import { guide } from '../src/guide/settings.js'
import { createTour } from '../src/guide/tour.js'
import { createVoice } from '../src/guide/voice.js'
import { createLayout } from '../src/world/layout.js'
import { worlds } from '../src/worlds/index.js'
import { createRotation } from '../src/world/rotation.js'

const { tour: spec } = guide
const aeroBay = worlds.find(map => map.id === spec.map)
const wrap = angle => Math.atan2(Math.sin(angle), Math.cos(angle))
const gap = (a, b) => Math.hypot(a.x - b.x, a.z - b.z)

// Play the tour as someone would, at 60 frames a second and without sound.
// plan says, each frame, where he looks, where he walks to and how fast.
async function play(plan = () => ({}), { stop = 200, after = false, each } = {}) {
  const place = createPlace(createLayout(5, 0, aeroBay))
  const voice = createVoice({ load: async () => null })
  await voice.prepare()
  const tour = createTour({ place, voice })
  const { her } = tour
  const cipe = { x: 0, y: player.eyeHeight, z: bay.entrance.z - world.door.clearance }
  const dt = 1 / 60, lines = [], scenes = []
  let yaw = 0, pitch = 0, time = 0, falls = 0, farthest = 0
  while (time < stop && (after || !tour.done)) {
    time += dt
    const near = gap(her, cipe)
    const { look = time > 2.4 ? tour.head() : null, to = tour.scene !== 'peek' && near > 2.4 ? her : null, speed = world.walk, skip } = plan({ tour, her, cipe, time, near })
    if (look) {
      const dx = look.x - cipe.x, dz = look.z - cipe.z, turn = 4 * dt
      yaw += Math.max(-turn, Math.min(turn, wrap(Math.atan2(-dx, -dz) - yaw)))
      pitch += (Math.atan2(look.y - cipe.y, Math.hypot(dx, dz)) - pitch) * 0.1
    }
    const left = to ? gap(to, cipe) : 0
    if (left > 0.1) {
      cipe.x += (to.x - cipe.x) / left * speed * dt
      cipe.z += (to.z - cipe.z) / left * speed * dt
      place.clear(cipe)
    }
    cipe.y = place.elevation(cipe.x, cipe.z) + player.eyeHeight
    if (skip) tour.skip()
    const falling = her.trip !== null
    tour.update(dt, cipe, { ...cipe, dx: -Math.sin(yaw) * Math.cos(pitch), dy: Math.sin(pitch), dz: -Math.cos(yaw) * Math.cos(pitch) })
    voice.update(dt, tour.head(), cipe, yaw)
    if (!falling && her.trip !== null) falls++
    if (scenes.at(-1) !== tour.scene) scenes.push(tour.scene)
    const id = voice.speaking ? voice.caption.id : null
    if (id && lines.at(-1)?.id !== id) lines.push({ id, name: tour.name, mood: her.mood, time })
    if (tour.scene === 'walk') farthest = Math.max(farthest, gap(her, cipe))
    for (const value of [her.x, her.z, her.yaw, her.speed, her.lean, her.hop]) assert.ok(Number.isFinite(value))
    each?.({ tour, her, cipe, voice, time })
  }
  return { tour, her, cipe, voice, place, time, lines, scenes, falls, farthest, ids: lines.map(line => line.id) }
}
const globe = { x: bay.plaza.x, z: bay.plaza.z }

test('he follows: she peeks out, waves, walks him to the globe and falls over once', async () => {
  let waved = 0, showed = 0, hid = 0
  const run = await play(undefined, { each({ tour, her }) {
    if (tour.scene === 'greet') waved = Math.max(waved, her.wave)
    if (tour.scene === 'arrive') showed = Math.max(showed, her.present)
    if (tour.scene === 'peek') hid = Math.max(hid, Math.abs(her.lean))
  } })
  assert.deepEqual(run.scenes, ['peek', 'greet', 'walk', 'trip', 'walk', 'arrive', 'rest'])
  assert.equal(run.falls, 1)
  assert.deepEqual([waved, showed], [1, 1])
  assert.ok(Math.abs(hid - guide.animations.peek.lean) < 1e-6)
  for (const id of ['psst', 'hello', 'name', 'follow', 'wah', 'trip', 'tada', 'quiet', 'noise']) assert.equal(run.ids.filter(said => said === id).length, 1, id)
  assert.equal(run.lines.find(line => line.id === 'hello').name, '???', 'a stranger until she says her name')
  assert.equal(run.lines.find(line => line.id === 'follow').name, guide.name)
  assert.ok(gap(run.her, globe) < bay.plaza.radius && run.time > 30 && run.time < 90, `${run.time.toFixed(0)} s`)
})

test('he never turns round: she calls again, then comes out by herself', async () => {
  const run = await play(({ tour }) => tour.scene === 'peek' ? { look: { x: 0, y: 1, z: -40 } } : {})
  assert.ok(run.ids.indexOf('psst') < run.ids.indexOf('behind') && run.ids.indexOf('behind') < run.ids.indexOf('hello'))
  assert.ok(run.tour.done && run.ids.includes('tada'))
})

test('he falls behind: she stops, calls, and only goes on when he is near', async () => {
  let idle = 0
  const run = await play(({ tour, cipe }) => tour.scene === 'walk' && tour.progress > 0.2 && (idle += 1 / 60) < 16 ? { to: cipe } : {})
  assert.ok(run.farthest < spec.far + 0.6, `she got ${run.farthest.toFixed(1)} m away`)
  assert.ok(run.ids.includes('wait-1') && run.ids.includes('wait-2') && run.ids.includes('found'))
  assert.ok(run.tour.done && run.ids.includes('tada'))
})

test('he runs ahead: she comes after him and says hello there', async () => {
  const run = await play(({ tour }) => ({ to: tour.scene === 'peek' ? { x: 2.4, z: 36 } : { x: -13, z: 11 }, speed: world.sprint }))
  assert.ok(run.ids.includes('hello') && run.ids.includes('tada') && !run.ids.includes('wait-1'))
})

test('he wanders off: she gives up in the end, so the game goes on without him', async () => {
  const run = await play(({ tour }) => tour.scene === 'peek' ? {} : { to: { x: 45, z: 44 } })
  assert.ok(run.tour.done && run.time < spec.patience + 25)
  assert.equal(run.ids.at(-1), 'later')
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

test('the tour can be skipped in every scene, even halfway through the fall', async () => {
  for (const scene of ['peek', 'greet', 'walk', 'trip', 'arrive']) {
    let skipped = null
    const run = await play(({ tour, her, time }) => {
      const skip = skipped === null && tour.scene === scene && (scene !== 'trip' || her.trip > guide.animations.trip.fall)
      if (skip) skipped = time
      return { skip }
    }, { after: true, stop: 75, each({ tour, voice, time }) {
      if (skipped !== null && time > skipped) assert.ok(tour.done && !voice.speaking && !voice.humming, `quiet after skipping the ${scene}`)
    } })
    assert.ok(skipped !== null, `reached the ${scene}`)
    assert.equal(run.her.trip, null, 'back on her feet')
    assert.ok(gap(run.her, { x: spec.rest[0], z: spec.rest[1] }) < 1.8, `at the globe after skipping the ${scene}`)
  }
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

test('her way to the globe is on the path and clear of everything, in any version of the map', () => {
  for (let seed = 1; seed <= 60; seed++) {
    const { boxes, terrain } = createLayout(seed * 7919, 0, aeroBay)
    const route = [...spec.route, spec.rest]
    for (let i = 1; i < route.length; i++) for (let k = 0; k <= 8; k++) {
      const [x, z] = [0, 1].map(axis => route[i - 1][axis] + (route[i][axis] - route[i - 1][axis]) * k / 8)
      for (const box of boxes) {
        const away = Math.hypot(Math.max(0, Math.abs(x - box.x) - box.w / 2), Math.max(0, Math.abs(z - box.z) - box.d / 2))
        assert.ok(away > 0.9, `${box.kind} ${away.toFixed(1)} m from the way`)
      }
      assert.ok(terrain.edge(x, z) > 5)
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
