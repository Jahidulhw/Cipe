import test from 'node:test'
import assert from 'node:assert/strict'
import { readFile } from 'node:fs/promises'
import { Box3, Matrix4, Scene, Vector3, Vector4 } from 'three'
import { GLTFLoader } from 'three/addons/loaders/GLTFLoader.js'
import { coins, combat, player, truckChase } from '../src/config.js'
import { clown } from '../src/clown/settings.js'
import { guide } from '../src/guide/settings.js'
import { pitch } from '../src/clown/synth.js'
import { flowerPower } from '../src/truck/voices.js'
import { navigation } from '../src/world/monsters.js'
import { createGuest } from '../src/truck/index.js'
import { strikeTruck } from '../src/truck/hull.js'
import { build } from '../src/truck/model.js'
import { createLoop } from '../src/truck/route.js'
import { deliveries, truck } from '../src/truck/settings.js'
import { rate, recipes } from '../src/truck/synth.js'
import { truckModel } from '../src/truck/vehicle.js'
import { punchTargets, rayMonsters } from '../src/world/combat.js'
import { createLayout } from '../src/world/layout.js'
import { createHorde } from '../src/world/monsters.js'
import { createRandom } from '../src/world/random.js'
import { createRun } from '../src/world/run.js'
import { createSave } from '../src/world/save.js'
import { segmentClear } from '../src/world/space.js'
import { worlds } from '../src/worlds/index.js'
import { gap, wrap } from './bot.js'

const yard = worlds.find(({ id }) => id === 'schoolyard')

async function loadToy(type) {
  const file = await readFile(new URL(`../public/models/truck/${type}.glb`, import.meta.url))
  const { scene } = await new GLTFLoader().parseAsync(file.buffer.slice(file.byteOffset, file.byteOffset + file.length), '')
  return scene
}

// Just enough of a page for the signs that are painted on it.
globalThis.document = { createElement() {
  const canvas = { width: 0, height: 0, getContext: () => pen }
  const pen = new Proxy({ canvas }, {
    get: (target, key) => key in target ? target[key] : key === 'measureText' ? () => ({ width: 90 }) : String(key).startsWith('create') ? () => ({ addColorStop() {} }) : () => {},
    set: (target, key, value) => { target[key] = value; return true },
  })
  return canvas
} }

// And of the browser's sound, to see what is played and when it stops.
function fakeSound() {
  const live = new Set(), filters = []
  const param = () => ({ value: 1, setValueAtTime(v) { this.value = v }, linearRampToValueAtTime(v) { this.value = v }, setTargetAtTime(v) { this.value = v }, cancelScheduledValues() {} })
  const node = () => ({ gain: param(), positionX: param(), positionY: param(), positionZ: param(), connect: to => to, disconnect() {} })
  const context = {
    currentTime: 0, destination: {}, createGain: node, createPanner: node,
    createBiquadFilter() {
      const filter = { ...node(), frequency: param(), Q: param() }
      filters.push(filter)
      return filter
    },
    createBuffer: (channels, length) => ({ duration: length / rate, copyToChannel() {} }),
    createBufferSource() {
      const source = {
        ...node(), playbackRate: param(), ends: Infinity,
        start(when = 0) {
          if (!source.loop) source.ends = when + source.buffer.duration / source.playbackRate.value
          live.add(source)
        },
        stop(when = 0) { source.ends = Math.min(source.ends, when) },
      }
      return source
    },
  }
  return {
    sounds: { ready: () => context }, filters,
    pass(dt) {
      context.currentTime += dt
      for (const source of live) if (source.ends <= context.currentTime) {
        live.delete(source)
        source.onended?.()
      }
    },
  }
}

// The yard with the truck in it, as the game runs it, but without a picture.
// Isolate the original delivery for the single-lap timing and damage tests.
async function visit(options = {}) {
  return encounter({ laps: truck.laps.slice(0, 1), ...options })
}

async function encounter({ seed = 4, at = [-1.5, 29], sound = fakeSound(), dt = 1 / 60, layout = createLayout(seed, 1, yard), route, lighting, laps, save } = {}) {
  const scene = new Scene(), random = createRandom(seed), value = of => ({ value: of })
  const look = lighting ?? { uniforms: {
    sun: value(new Vector3(-0.6, 0.7, 0.3)), dusk: value(0), texel: value(1 / 4096), noise: value(null), shadow: value(null), lightView: value(new Matrix4()),
    guest: value(new Matrix4()), guestLow: value(new Vector3()), guestHigh: value(new Vector3()), eyes: value([new Vector4(), new Vector4()]), warm: value(new Vector4()), tail: value(new Vector4()),
  } }
  const cipe = new Vector3(at[0], player.eyeHeight, at[1]), said = [], heard = [], bursts = [], horde = createHorde({ layout, rng: random })
  const trip = { layout, targets: [], dismiss: horde.remove, place: (type, spot, body, how) => horde.place(type, spot, cipe, body, how), get list() { return horde.list } }
  const blood = { marks: { pool() {}, splash() {} }, spray: { burst() {} }, burst: spot => bursts.push({ ...spot }) }
  const guest = await createGuest({ scene, look, layout, route, laps, sounds: sound.sounds, blood, trip, save, say: text => said.push(text), random, loadToy })
  const it = {
    guest, layout, scene, look, cipe, said, heard, bursts, horde, trip, sound, time: 0, hurts: 0,
    get spot() { return guest.state },
    count: name => heard.filter(one => one.name === name).length,
    // Runs it for so many seconds, or until each() says so.
    run(seconds, each) {
      for (let t = 0; t < seconds; t += dt) {
        it.time += dt
        sound.pass(dt)
        horde.update(dt, { player: cipe, hurt() { it.hurts++ } })
        guest.update(dt, { cipe, yaw: 0 })
        if (each?.()) return true
      }
      return false
    },
    until: (phase, most = 200) => it.run(most, () => guest.phase === phase),
    // A shot from there at a point on the truck, or in the world.
    shoot(eye, aim, { damage = 20, blunt = false, target = trip.targets[0], range = 60 } = {}) {
      const from = new Vector3(...eye), way = new Vector3(...aim).sub(from).normalize(), far = target.rayDistance(from, way, range)
      if (!Number.isFinite(far)) return null
      return target.hit({ at: from.clone().addScaledVector(way, far), way, damage, blunt })
    },
    // The same, from a place that is given on the truck too.
    hit: (eye, aim, options) => it.shoot(guest.vehicle.world(new Vector3(...eye)).toArray(), guest.vehicle.world(new Vector3(...aim)).toArray(), options),
  }
  const { play } = guest.speaker
  guest.speaker.play = (name, options) => {
    heard.push({ name, time: it.time, options })
    return play(name, options)
  }
  return it
}

// Its corners on the ground, and whether a box stands inside them.
function outline({ x, z }, yaw) {
  const s = Math.sin(yaw), c = Math.cos(yaw)
  return [[-1.05, -1.55], [1.05, -1.55], [1.05, 4.47], [-1.05, 4.47]].map(([a, b]) => ({ x: x + a * c + b * s, z: z - a * s + b * c }))
}
function meets(corners, { x, z, w, d }) {
  const box = [[-w, -d], [w, -d], [w, d], [-w, d]].map(([a, b]) => ({ x: x + a / 2, z: z + b / 2 }))
  const axes = [[1, 0], [0, 1], ...[0, 1].map(i => [corners[i + 1].x - corners[i].x, corners[i + 1].z - corners[i].z])]
  return axes.every(([a, b]) => {
    const [mine, its] = [corners, box].map(list => list.map(p => p.x * a + p.z * b))
    return Math.max(...mine) > Math.min(...its) && Math.max(...its) > Math.min(...mine)
  })
}

test('the street is one round loop with the park on the right', () => {
  const { street } = deliveries[yard.id], loop = createLoop(street)
  const road = createLayout(3, 1, yard).street
  for (const key of Object.keys(street)) assert.equal(street[key], road[key])
  let last = loop.at(0)
  for (let s = 0.25; s <= loop.length + 1; s += 0.25) {
    const next = loop.at(s)
    assert.ok(Math.abs(gap(last, next) - 0.25) < 0.01, `no gaps at ${s}`)
    assert.ok(Math.abs(wrap(Math.atan2(next.x - last.x, next.z - last.z) - last.yaw)) < 0.05, `it points the way it goes at ${s}`)
    // The middle of the park, seen from there.
    const side = (-3 - next.x) * Math.cos(next.yaw) - (0 - next.z) * Math.sin(next.yaw)
    assert.ok(side < -20, `the park is on his side at ${s}`)
    last = next
  }
  const gate = loop.at(loop.south(1.5)), school = loop.at(loop.east(5))
  assert.ok(Math.abs(gate.x - 1.5) < 1e-6 && Math.abs(gate.z - street.south) < 1e-6 && Math.abs(school.z - 5) < 1e-6 && Math.abs(school.x - street.east) < 1e-6)
})

test('a delivery needs no map street, special lighting or native toy roster', async () => {
  const layout = {
    map: { id: 'fixture' }, boxes: [], half: 30, grid: { cell: .5 },
    terrain: { elevation: () => 3, edge: () => 30, limit() {} },
  }
  const route = {
    street: { west: -20, east: 20, north: -16, south: 16, corner: 4 },
    start: { z: -6, after: .1 },
    park: {
      from: 5, rests: .2,
      past: { to: [-5, 16, -1.4], speed: 6 },
      back: { to: [-2, 14, -.4], speed: 2, pull: [1, 1] },
      off: { to: -12, speed: 5 },
    },
    spots: [[0, 10], [-3, 11], [2, 11]],
  }
  const it = await visit({ layout, route, lighting: {}, at: [0, 0] })
  const { guest, horde, scene } = it
  assert.deepEqual(guest.vehicle.root.position.toArray(), [20, 3, -6])
  assert.ok(!horde.types.puppet)
  guest.start()
  assert.ok(it.until('stands'))
  assert.ok(gap(it.spot, { x: -2, z: 14 }) < .01)
  const landed = new Set()
  assert.ok(it.run(40, () => {
    for (const m of [...horde.list]) {
      if (m.led) continue
      assert.ok(route.spots.some(([x, z]) => m.x === x && m.z === z))
      assert.equal(m.y, 3)
      if (m.leader) assert.equal(m.spec.windup, m.leader.windup)
      else assert.equal(m.spec, truck.monsters[m.type])
      landed.add(m.type)
      horde.remove(m)
    }
    return !guest.holds
  }))
  assert.deepEqual(landed, new Set(truck.crew))
  it.run(1)
  assert.ok(scene.children.filter(node => node.name === 'toy').every(node => node.position.y === 3))
  assert.ok(it.until('gone'))
  guest.leave()
  assert.equal(scene.children.length, 0)
})

test('lap 1: it circles the park once with its tune, stops at the gate, lets them out and drives off', async () => {
  const it = await visit(), { guest, layout, horde } = it, { vehicle } = guest, phases = [], muffled = []
  let last = null, lastYaw = 0, passed = 0, quiet = 0, landed = [], gone = 0, most = 0, doorsAt = 0
  guest.start()
  it.run(200, () => {
    const { x, z } = it.spot, { y: yaw } = vehicle.root.rotation, { phase } = guest, playing = guest.speaker.playing.includes('tune')
    if (phases.at(-1)?.phase !== phase) phases.push({ phase, time: it.time })
    if (phase === 'gone') return ++gone > 240
    // It never jumps, and never drives into anything.
    if (last) {
      most = Math.max(most, gap(last, { x, z }) * 60)
      assert.ok(Math.abs(wrap(yaw - lastYaw)) < 0.05, `turns too fast at ${it.time.toFixed(1)} s`)
    }
    last = { x, z }
    lastYaw = yaw
    if (Math.round(it.time * 60) % 4 === 0) {
      const corners = outline(last, yaw), box = layout.boxes.find(box => meets(corners, box))
      assert.ok(!box, `it drives into a ${box?.kind} at ${it.time.toFixed(1)} s`)
      assert.ok(corners.every(p => p.z > 37 || p.z < -34 || p.x < -29 || p.x > 23), `it stays on the street at ${it.time.toFixed(1)} s`)
    }
    // Its tune is what tells where it is.
    if (it.spot.speed > 0.2 && it.time > 3.5) {
      if (!playing) quiet++
      const horn = vehicle.world(new Vector3(...build.horn))
      muffled.push({ behind: !segmentClear(layout.boxes.filter(({ kind }) => kind === 'school' || kind === 'handball'), it.cipe.x, it.cipe.z, horn.x, horn.z), low: it.sound.filters.at(-1).frequency.value === truck.tune.wall })
    }
    if (phase === 'drives' && !passed && z > 40 && x < 1.5) passed = it.time
    if (phase === 'opens') doorsAt ||= it.time
    if (guest.crew.out.length && !landed.length && !guest.holds) landed = guest.crew.out.map(({ x, z, type, spec }) => ({ x, z, type, spec }))
    // Someone fights them, slowly.
    if (landed.length && Math.round(it.time * 60) % 150 === 0 && horde.list.length) horde.hit(horde.list[0], 500, 1, 0, 1)
  })
  const at = Object.fromEntries(phases.map(({ phase, time }) => [phase, time]))
  assert.deepEqual(phases.map(({ phase }) => phase), ['waits', 'drives', 'parks', 'stands', 'opens', 'waits', 'leaves', 'gone'])
  assert.ok(passed > 8 && passed < 16, `it first goes past the gate after ${passed.toFixed(1)} s`)
  assert.ok(at.parks - passed > 38 && at.parks - passed < 60, `and is back ${(at.parks - passed).toFixed(1)} s later`)
  assert.ok(at.opens - at.stands > 5 && at.opens - at.stands < 9, `its doors open ${(at.opens - at.stands).toFixed(1)} s after it stops`)
  assert.ok(it.time < 165, `all of it takes ${it.time.toFixed(0)} s`)
  assert.ok(most < 10, `${most.toFixed(1)} m/s at most`)
  assert.ok(quiet < 12, 'the tune plays whenever it drives')
  assert.ok(muffled.some(({ behind }) => behind) && muffled.filter(({ behind, low }) => behind !== low).length < muffled.length * 0.04, 'and is dull behind the school')
  assert.deepEqual(it.said, ['The truck has stopped at the gate.'])
  for (const name of ['engine', 'brake', 'beep', 'horn', 'knock', 'bang', 'burst', 'note', 'cork', 'strain', 'land', 'ratchet', 'slam']) assert.ok(it.count(name), name)
  assert.equal(it.count('note'), truck.crew.length, 'a pair of eyes for each of them')
  // Afterwards there is nothing left of it: no truck, light, shadow or sound.
  const { guestLow, guestHigh, eyes, warm, tail } = it.look.uniforms
  assert.equal(vehicle.root.parent, null)
  for (const light of [...eyes.value, warm.value, tail.value]) assert.equal(light.w, 0)
  assert.ok(guestLow.value.length() === 0 && guestHigh.value.length() === 0)
  assert.deepEqual(guest.speaker.playing, [])
  assert.equal(it.shoot([0, 1.6, 30], [39.5, 1.5, 5]), null)
  guest.leave()
  assert.equal(it.scene.children.length, 0)
})

test('they hop out one by one onto free ground, and only then join the fight', async () => {
  const it = await visit({ at: [-4.4, 34.6] }), { guest, layout, horde, cipe } = it, flights = new Map()
  guest.start()
  it.until('opens')
  const { inside } = guest.crew
  assert.ok(inside.length === truck.crew.length && guest.holds && guest.waiting === truck.crew.length && !horde.list.length)
  assert.ok(guest.vehicle.door.goal === 1 && guest.vehicle.uniforms.cabin.value === 0, 'it is dark in there')
  let first = 0, last = 0, before = 0
  it.run(30, () => {
    const { list } = horde
    if (list.length > before) {
      assert.equal(list.length, before + 1, 'one at a time')
      before = list.length
      first ||= it.time
      last = it.time
    }
    assert.equal(list.length + guest.waiting, truck.crew.length, 'the count on the screen never jumps')
    for (const m of list) {
      const flight = flights.get(m) ?? { high: 0, was: null, led: true }
      flights.set(m, flight)
      flight.high = Math.max(flight.high, m.up ?? 0)
      if (flight.was) assert.ok(gap(flight.was, m) < 0.35, `${m.type} jumps ${gap(flight.was, m).toFixed(2)} m in one frame`)
      flight.was = { x: m.x, z: m.z }
      if (!m.led && flight.led) {
        flight.led = false
        assert.ok(gap(m, cipe) > 1, 'none of them lands on him')
        assert.ok(m.up === 0 && layout.terrain.edge(m.x, m.z) > m.spec.radius, 'on its feet, inside the park')
        assert.ok(layout.boxes.every(box => Math.abs(m.x - box.x) > box.w / 2 + m.spec.radius * 0.8 || Math.abs(m.z - box.z) > box.d / 2 + m.spec.radius * 0.8), 'and not in a wall')
        assert.ok(Number.isFinite(layout.reach[layout.grid.index(m.x, m.z)]), 'where it can walk home from')
      }
    }
    return !guest.holds
  })
  assert.ok(!guest.holds && flights.size === truck.crew.length && [...flights.values()].every(({ high, led }) => !led && high > 0.8), 'all of them jumped')
  assert.deepEqual([...flights.keys()].map(m => m.type), truck.crew)
  assert.ok(last - first > 2 && last - first < 6, `${(last - first).toFixed(1)} s from the first to the last`)
  // They can get to him from there, even inside the park.
  Object.assign(cipe, { x: -8, z: 18 })
  assert.ok(it.run(25, () => it.hurts > 0), 'they come for him')
  // It leaves once there are only two, and it doesn't wait forever.
  assert.ok(['waits', 'leaves'].includes(guest.phase))
  while (horde.list.length > truck.stop.left) horde.hit(horde.list[0], 500, 0, 1, 1)
  it.run(0.2)
  assert.equal(guest.phase, 'leaves')
  const patient = await visit()
  patient.guest.start()
  patient.until('opens')
  const from = patient.time
  patient.until('leaves', 60)
  assert.ok(patient.guest.phase === 'leaves' && patient.time - from < 30 && patient.horde.list.length === truck.crew.length)
})

test('cargo and airborne hits spark on the truck, but the first grounded frame is vulnerable', async () => {
  const it = await visit(), { guest, horde } = it
  guest.start()
  it.until('opens')
  const sparks = []
  const emit = guest.bits.sparks
  guest.bits.sparks = (at, ...args) => {
    sparks.push(guest.vehicle.local(at))
    emit(at, ...args)
  }
  assert.ok(it.run(3, () => guest.crew.inside[0].lit))
  assert.ok(it.hit([0, 1.6, -6], guest.crew.inside[0].den))
  assert.equal(sparks.length, 1)
  const flying = new Set()
  it.run(30, () => {
    for (const m of [...horde.list]) {
      const from = new Vector3(m.x - 1.5, m.y + .7, m.z), way = new Vector3(1, 0, 0)
      const shot = rayMonsters([m], from, way, 3)
      const punches = punchTargets(from, -Math.PI / 2, [m], [])
      if (m.up > 0) {
        assert.equal(shot, null)
        assert.deepEqual(punches, [])
        assert.equal(horde.hit(m, 500, 0, -1, 4), false)
        assert.deepEqual([m.health, m.flash, m.pushZ], [m.maxHealth, 0, 0])
        if (!m.leaves || m.up > .5 || flying.has(m)) continue
        flying.add(m)
        // This ray crosses the passenger but misses the truck entirely.
        const aim = [m.x, from.y, m.z], before = guest.damage.wear
        assert.equal(it.shoot(from.toArray(), aim, { range: .1 }), null)
        assert.ok(it.shoot(from.toArray(), aim))
        assert.equal(guest.damage.wear, before + 20)
        assert.equal(sparks.length, flying.size + 1)
        assert.ok(Math.abs(sparks.at(-1).z - build.doors.z) < 1e-5)
      } else {
        assert.ok(m.led, 'still in the landing crouch')
        assert.equal(shot?.monster, m)
        assert.deepEqual(punches, [m])
        assert.ok(horde.hit(m, 500, 0, -1, 4))
      }
    }
    return !guest.holds
  })
  assert.equal(flying.size, truck.crew.length)
  assert.ok(!guest.holds && !horde.list.length && guest.crew.left === 0)
  assert.ok(it.run(2, () => guest.phase === 'leaves'), 'nobody to wait for')
  it.run(1.5)
  const fallen = it.scene.children.filter(node => node.name === 'toy' && node.visible)
  assert.ok(fallen.length === truck.crew.length && fallen.every(({ position }) => position.y < 0.01))
  guest.leave()
})

test('a full crew flanks through the gate, with at most two warned attacks at once', async () => {
  const it = await visit({ laps: truck.laps.slice(-1), at: [-1.5, 15] })
  const { guest, horde, cipe } = it
  const actors = it.scene.children.filter(node => node.name === 'toy')
  const sides = new Set(), warned = new Map()
  let peak = 0, strikes = 0
  guest.start()
  it.until('opens')
  it.run(30, () => {
    const active = horde.list.filter(m => m.winding || m.impact)
    peak = Math.max(peak, active.length)
    assert.ok(active.length <= 2)
    for (const m of active) {
      const root = actors[guest.crew.out.indexOf(m)]
      const paint = root.getObjectByName('head').material
      if (m.winding) {
        if (!warned.has(m)) {
          warned.set(m, it.time)
          const sound = it.heard.find(e => e.name === 'ratchet' && e.time === it.time && e.options.at === root.position)
          assert.equal(sound?.options.speed, 1 / m.spec.windup)
        }
        assert.equal(paint.emissive.getHex(), truckChase.warning.color)
        assert.ok(paint.emissiveIntensity >= truckChase.warning.glow)
        if (Math.abs(m.x - cipe.x) > .5) sides.add(Math.sign(m.x - cipe.x))
      } else if (m.impact === m.spec.windup) {
        assert.ok(it.time - warned.get(m) >= m.spec.windup - 1e-6)
        assert.equal(paint.emissiveIntensity, 0)
        warned.delete(m)
        strikes++
      }
    }
  })
  assert.equal(peak, 2)
  assert.ok(strikes > 2 && it.hurts > 2)
  assert.deepEqual(sides, new Set([-1, 1]))
  guest.leave()
})

test('truck stats and saved retry assistance are scoped to each lap', async () => {
  for (const [type, spec] of Object.entries(truck.monsters)) {
    const base = type === 'jack' ? clown.monsters.brute : clown.monsters.runner
    assert.equal(spec.speed, base.speed * 1.12)
    assert.equal(spec.damage, base.damage * 1.15)
    assert.equal(spec.windup, type === 'jack' ? .85 : .6)
  }
  let data
  const load = () => createSave({ getItem: () => data, setItem: (_, value) => { data = value } })
  const previous = load()
  for (const lap of [1, 2, 2, 3, 3, 3]) previous.lostTruckLap(lap)
  const save = load()
  const it = await encounter({ dt: 1 / 30, save }), { guest, horde, trip } = it
  const laps = new Set()
  guest.start()
  assert.ok(it.run(520, () => {
    for (const m of [...horde.list]) {
      if (m.stray) {
        assert.equal(guest.phase, 'hunt')
        assert.ok(m.spec.speed < truck.monsters[m.type].speed && m.spec.damage < truck.monsters[m.type].damage)
        assert.ok(horde.hit(m, 10, 0, 1, 0))
        continue
      }
      if (m.led) continue
      laps.add(guest.lap)
      const base = truck.monsters[m.type], scale = [2, 3].includes(guest.lap) ? .9 : 1
      assert.equal(m.spec.speed, base.speed * scale)
      assert.equal(m.spec.damage, base.damage * scale)
      assert.equal(m.spec.health, base.health)
      horde.hit(m, 999, 1, 0, 0)
    }
    return guest.phase === 'gone'
  }))
  assert.deepEqual([...laps], [1, 2, 3, 4])
  assert.equal(load().truckDeaths(1), 0)
  assert.equal(load().truckDeaths(2), 0)
  assert.equal(load().truckDeaths(3), 0)
  guest.leave()
})

test('a wave waits for whoever is still in the truck', () => {
  const run = createRun(1), spawn = () => true
  run.hold = true
  for (let t = 0; t < 60; t += 0.1) run.update(0.1, 0, spawn)
  assert.ok(run.phase === 'wave' && run.wave === 1 && run.pending === 0)
  run.hold = false
  assert.deepEqual(run.update(0.1, 0, spawn), ['break'])
  assert.equal(run.wave, 2)
})

test('a shot hits what it was aimed at', async () => {
  const it = await visit(), model = truckModel()
  const whole = { open: [0, 0], tires: it.guest.vehicle.tires, broken: [], out: [] }, open = { ...whole, open: [truck.doors.open, truck.doors.open] }
  const aim = (from, to, state = whole) => {
    const o = new Vector3(...from), d = new Vector3(...to).sub(o).normalize()
    return strikeTruck(model, state, o, d, 80)
  }
  for (const part of Object.values(model.parts)) assert.ok(part.attributes.position.array.every(Number.isFinite))
  const triangles = Object.values(model.parts).reduce((sum, { index, attributes }) => sum + (index ?? attributes.position).count / 3, 0)
  assert.ok(triangles < 45000, `${triangles} triangles`)
  assert.equal(model.lamps.length, 4)
  model.lamps.forEach(({ at, facing }, i) => {
    const found = aim([at.x * 0.4, 1.6, at.z + facing * 14], at.toArray())
    assert.ok(found.what === 'lamp' && found.i === i, `lamp ${i}`)
  })
  model.bulbs.forEach(({ at }, i) => {
    const found = aim([-9, 1.8, at.z], at.toArray())
    assert.ok(found?.what === 'bulb' && found.i === i, `bulb ${i}`)
  })
  whole.tires.forEach((tire, i) => {
    const found = aim([tire.side * 11, 1.5, tire.z], [tire.x, 0.3, tire.z])
    assert.ok(found.what === 'tire' && found.i === i, `tire ${i}`)
  })
  const { key, nose, scoop } = build
  assert.equal(aim([-12, 1.7, key[2]], [key[0], key[1] + 0.46, key[2]]).what, 'key')
  assert.equal(aim([0.5, 1.6, 16], nose).what, 'nose')
  assert.equal(aim([12, 1.6, scoop[2]], [scoop[0], scoop[1] - 0.1, scoop[2]]).what, 'icing')
  assert.equal(aim([12, 1.6, 1], [1, 1.5, 1]).what, 'shell', 'its plain side')
  assert.ok(Math.abs(aim([12, 1.5, 1], [1, 1.5, 1]).at.x - 1.03) < 0.06)
  // The back doors, shut and open.
  const door = aim([0.4, 1.5, -8], [0.4, 1.5, 0])
  assert.ok(door.what === 'door' && door.i === 0 && Math.abs(door.at.z - build.doors.z) < 0.06)
  assert.equal(aim([-0.4, 1.5, -8], [-0.4, 1.5, 0]).i, 1)
  assert.ok(aim([0.4, 1.5, -8], [0.4, 1.5, 0], open).at.z > 0, 'through the open doors')
  const hung = aim([1.2, 1.5, -8], [1.2, 1.5, 0], open)
  assert.ok(hung?.what === 'door' && Math.abs(hung.at.x) < build.doors.wide + 0.05, 'a dent stays where it is on the door')
  assert.equal(aim([12, 6, 1], [1, 6, 1]), null, 'over it')
  assert.equal(aim([12, 0.1, 1.5], [0, 0.1, 1.5]), null, 'under it')
  it.guest.leave()
})

test('it takes damage you can see: dents, broken lights, smoke and a flat tire', async () => {
  const it = await visit(), { guest } = it, { vehicle, damage } = guest, { uniforms, lights, lamps, bulbs, tires } = vehicle
  guest.start()
  it.run(6)
  // Dents and holes, and no more than there is room for.
  for (let i = 0; i < 5; i++) assert.equal(it.hit([9, 1.6, -0.6 + i * 0.3], [1, 1.6, -0.6 + i * 0.3]), true)
  assert.equal(uniforms.dentCount.value, 5)
  const [dent, kick] = [uniforms.dents.value[0], uniforms.kicks.value[0]]
  assert.ok(Math.abs(dent.x - 1) < 0.08 && Math.abs(dent.y - 1.6) < 0.05 && dent.w > 0.1 && kick.x > 0.1, 'a hole where it was hit')
  it.run(0.1)
  assert.ok(it.hit([9, 1.6, 1.2], [1, 1.6, 1.2], { blunt: true, damage: 9 }) && uniforms.kicks.value[5].x === 0, 'a fist leaves only a dent')
  assert.ok(Math.abs(vehicle.sway.roll) < 0.2)
  it.run(0.3)
  assert.ok(it.count('clang') > 0 && it.count('punch') > 0)
  const { wear } = damage
  assert.ok(wear > 100 && guest.bits.live > 0)
  // Every lamp, and a few bulbs.
  lamps.forEach(({ at, facing }, i) => {
    assert.equal(it.hit([at.x, at.y + 0.2, at.z + facing * 9], at.toArray()), true)
    assert.ok(lights.broken[i], `lamp ${i}`)
  })
  assert.equal(it.hit([-9, 1.8, bulbs[3].at.z], bulbs[3].at.toArray()), true)
  it.run(0.1)
  assert.deepEqual([...uniforms.lamp.value], [-1, -1, -1, -1])
  assert.ok(uniforms.bulbs.value[3] === -1 && uniforms.bulbs.value[4] >= 0)
  assert.ok(it.look.uniforms.eyes.value.every(({ w }) => w === 0), 'and no light on the road')
  // A tire takes two shots of a pistol, and then it limps.
  const tire = tires.findIndex(({ side, z }) => side < 0 && !z), side = [-9, 0.5, tires[tire].z], hub = [tires[tire].x, 0.36, tires[tire].z]
  it.hit(side, hub)
  assert.ok(!tires[tire].burst)
  it.hit(side, hub)
  assert.ok(tires[tire].burst && it.count('blowout') === 1 && damage.flats === 1)
  // On the straight past the gate it leans over to that corner.
  it.run(5)
  let leans = 0, frames = 0, fastest = 0
  it.run(3, () => {
    leans += vehicle.sway.roll
    frames++
    fastest = Math.max(fastest, guest.speed)
  })
  assert.ok(tires[tire].flat > 0.95 && leans / frames > 0.012, `down on that corner: ${(leans / frames).toFixed(3)}`)
  assert.ok(it.count('flap') > 3, 'it slaps the road')
  assert.ok(fastest < truck.drive.speed * 0.95, 'and is slower')
  // More and more smoke.
  const smoke = () => { it.run(3); return guest.bits.live }
  const some = smoke()
  let rocked = 0
  for (let i = 0; i < 60; i++) {
    it.hit([9, 1.6, (i % 7) * 0.2], [1, 1.6, (i % 7) * 0.2])
    it.run(1 / 60, () => { rocked = Math.max(rocked, Math.abs(vehicle.sway.roll)) })
  }
  assert.ok(rocked > 0.02 && rocked < 0.3, `it rocks, but never falls over: ${rocked.toFixed(2)}`)
  assert.equal(uniforms.dentCount.value, truck.dents.most)
  const more = smoke()
  assert.ok(damage.wear > truck.smoke.black && more > some * 1.5, `${some} puffs, then ${more}`)
  // All of that never stops it.
  assert.ok(it.until('gone', 220))
  it.run(8)
  assert.equal(guest.bits.live, 0)
  guest.leave()
})

test('the clown can not be hurt, and he lets you know', async () => {
  const it = await visit(), { guest } = it, { driver, damage, vehicle } = guest, eye = new Vector3()
  guest.start()
  it.run(9)
  const from = () => vehicle.world(new Vector3(-7, 1.6, 2.6)).toArray()
  driver.rig.eyes(eye)
  // He is there, in the window, and looks at Cipe.
  const { x, y, z } = vehicle.local(eye)
  assert.ok(x < -0.2 && x > -1.6 && y > 1.5 && y < 2.3 && z > 1.8 && z < 3.2, `his eyes are at ${[x, y, z].map(v => v.toFixed(2))}`)
  // Now and then his head is knocked behind the edge of the window, and that
  // is hit instead.
  let hits = 0
  for (let i = 0; i < 24; i++) {
    const { wear } = damage
    driver.rig.eyes(eye)
    if (it.shoot(from(), eye.toArray())) assert.ok(damage.wear > wear)
    else {
      hits++
      assert.ok(driver.knocked && damage.wear === wear, 'it does nothing to him or the truck')
    }
    it.run(0.18)
  }
  assert.ok(hits > 12, `${hits} of 24 in his face`)
  assert.deepEqual(it.said, ["You can't hurt him. Shoot the truck!"], 'said once')
  const honks = it.count('horn')
  it.run(3)
  assert.equal(it.count('horn'), honks + 1, 'one honk, however often he was hit')
  assert.ok(!driver.knocked && guest.phase === 'drives')
  guest.leave()
})

test('his balloon bursts, and only once', async () => {
  const it = await visit(), { guest, trip, bursts } = it, [, balloon] = trip.targets
  guest.start()
  it.run(8)
  const { position } = guest.balloon, eye = [position.x, 1.6, position.z - 9]
  assert.ok(gap(position, guest.vehicle.world(new Vector3(...build.tie))) < 1.6, 'it is tied to the truck')
  assert.equal(it.shoot(eye, position.toArray(), { target: balloon }), true)
  assert.equal(it.shoot(eye, position.toArray(), { target: balloon }), null)
  assert.ok(bursts.length === 1 && it.count('pop') === 1 && !guest.balloon.object.visible)
  guest.leave()
})

test('leaving in the middle clears all of it, and the next visit starts over', async () => {
  const sound = fakeSound(), first = await visit({ sound })
  first.guest.start()
  first.until('opens')
  assert.ok(first.run(10, () => first.horde.list.length === 3))
  assert.ok(first.guest.waiting > 0)
  first.horde.clear()
  first.guest.leave()
  assert.equal(first.scene.children.length, 0)
  sound.pass(1)
  assert.deepEqual(first.guest.speaker.playing, [])
  const second = await visit({ sound })
  assert.equal(second.guest.speaker, first.guest.speaker, 'the sounds are made once')
  second.guest.start()
  second.run(8)
  assert.ok(second.guest.phase === 'drives' && second.guest.damage.wear === 0 && second.guest.speaker.playing.includes('tune'))
  // The game is paused: no sound. Then it goes on.
  second.guest.pause(true)
  second.guest.update(0, { cipe: second.cipe, yaw: 0 })
  second.guest.pause(false)
  second.run(1)
  assert.ok(second.guest.speaker.playing.includes('tune'))
  second.guest.leave()
})

test('it plays her tune: slowly, an octave up, and every note a little off', async () => {
  const samples = await recipes.tune(), { beat, off } = truck.tune, { phrases } = guide.tune
  assert.ok(beat > guide.tune.beat * 1.4)
  // How strong one pitch is, from there on.
  const strength = (from, hz) => {
    const count = 0.42 * rate, step = 2 * Math.PI * hz / rate
    let re = 0, im = 0
    for (let i = 0; i < count; i++) {
      const s = samples[(from + i) % samples.length] * (1 - i / count)
      re += s * Math.cos(step * i)
      im += s * Math.sin(step * i)
    }
    return re * re + im * im
  }
  let at = 0, notes = 0, missing = 0
  for (const [name, beats] of phrases.flat()) {
    const from = Math.round((at * beat + 0.03) * rate)
    at += beats
    if (!name || beats < 0.5) continue
    let best = 0, away = 0
    for (let k = -14; k <= 14; k++) {
      const now = strength(from, 2 * pitch(name) * 2 ** (k * 0.08 / 12))
      if (now > best) { best = now; away = k * 0.08 }
    }
    if (name === 'F#4') { missing++; continue } // the tine that has snapped off
    notes++
    assert.ok(Math.abs(away) > 0.06 && Math.abs(away) < off + 0.1, `${name} at ${(at * beat).toFixed(1)} s is ${away.toFixed(2)} semitones off`)
  }
  assert.ok(notes > 24 && missing === 1)
})

test('every sound it can make is there, and clean', async () => {
  assert.deepEqual(Object.keys(recipes).sort(), Object.keys(truck.sounds).sort())
  for (const [name, recipe] of Object.entries(recipes)) for (const make of [recipe].flat()) {
    const samples = await make(async () => {})
    let peak = 0
    for (const s of samples) {
      if (!Number.isFinite(s)) assert.fail(`${name} is not a sound`)
      peak = Math.max(peak, Math.abs(s))
    }
    assert.ok(peak > 0.2 && peak < 1, `${name} peaks at ${peak.toFixed(2)}`)
  }
})

test('the yard knows its visitors: they never come any other way, and each pays', () => {
  assert.equal(typeof yard.loadGuest, 'function')
  const layout = createLayout(6, 1, yard), horde = createHorde({ layout, rng: createRandom(6) })
  assert.deepEqual(Object.keys(horde.types).sort(), ['balloon', 'jack', 'puppet', 'rabbit'])
  assert.equal(horde.chooseType(), null)
  for (const type of [undefined, 'runner', 'brute', 'boss', 'clown', 'stout']) {
    assert.equal(horde.spawn(layout.spawn, () => false, type, true), null)
  }
  for (const type of new Set(truck.crew)) assert.ok(type in horde.types && coins.kill[type] > 0 && horde.types[type].health > 0, type)
  // Railings and nets don't stop a bullet, but walls and lamp posts do.
  assert.ok(layout.boxes.filter(layout.stops).some(({ kind }) => kind === 'school') && !layout.boxes.filter(layout.stops).some(({ kind }) => ['fence', 'gate', 'net'].includes(kind)))
  assert.ok(combat.punch.range > 1.4)
})

test('Lap 1 has a single delivery, preceded by the chime, with no outdoor spawns or boss', async () => {
  const it = await visit(), { guest, horde } = it
  const run = createRun(it.layout.level, { guest })
  const events = [], orders = new Set()
  let heard = false, quiet = false, wedged = false, sprung = false
  const warnings = new Set()
  const jack = it.scene.children.find(node => node.userData.type === 'jack')
  const lid = jack.getObjectByName('lid'), spring = jack.getObjectByName('spring')
  const noSpawn = () => assert.fail('The truck supplies every passenger')
  guest.start()
  assert.equal(run.objective.status, 'Listen…')
  it.run(160, () => {
    events.push(...run.update(1/60, horde.list.length, noSpawn))
    assert.equal(run.final, false)
    assert.ok(run.locked)
    if (guest.speaker.playing.includes('tune') && guest.phase === 'drives') {
      heard = true
      warnings.add(run.objective.status)
    }
    if (guest.phase === 'stands' && !guest.speaker.playing.includes('tune')) quiet = true
    if (guest.phase !== 'opens' && guest.holds) assert.equal(horde.list.length, 0)
    if (guest.phase === 'opens') {
      assert.ok(heard && quiet)
      assert.equal(run.inside + horde.list.length, truck.crew.length)
      const next = guest.crew.inside[0]
      if (next?.lit) {
        assert.deepEqual(guest.vehicle.stares[next.i*2].color, truck.monsters[next.type].eyes)
      }
      const emerging = guest.crew.out.at(-1)
      if (guest.crew.out[0]?.winding) assert.equal(run.objective.status, guest.crew.out[0].leader.tell)
      else if (emerging) {
        assert.equal(run.objective.status, truck.monsters[emerging.type].name)
        orders.add(run.objective.status)
      }
    }
    if (jack.visible && !guest.crew.out.at(-1).leaves) {
      assert.ok(Math.abs(lid.rotation.x) < .001)
      assert.ok(spring.scale.y < .01)
      wedged = true
    }
    if (jack.visible && lid.rotation.x < -1.5 && spring.scale.y > .9) sprung = true
    return !guest.holds
  })
  assert.ok(wedged && sprung)
  assert.deepEqual([...warnings], ['Pip’s tune… Watch the gate', 'He’s circling the yard', 'He’s coming back to the gate'])
  assert.deepEqual(orders, new Set(['Cold Nose', 'Loose Tooth', 'Lost Balloon', 'Last Scoop']))
  assert.deepEqual(events, ['wave'], 'the school bell and dusk still trigger once')
  assert.equal(horde.list.length, truck.crew.length)
  // Even if the truck drives off, the door waits for the last survivor.
  it.until('gone')
  while (horde.list.length) {
    assert.deepEqual(run.update(.05, horde.list.length, noSpawn), [])
    horde.hit(horde.list[0], 999, 1, 0, 0)
  }
  assert.deepEqual(run.update(.05, 0, noSpawn), ['clear'])
  assert.ok(!run.locked)
  assert.deepEqual(run.update(300, 0, noSpawn), [])
  guest.leave()
})

test('all four laps use the same truck, keep damage, and unlock only after the last delivery', async () => {
  const dt = 1/30
  const it = await encounter({ dt }), { guest, horde, scene } = it
  const run = createRun(1, { guest })
  const events = [], boarded = [], stops = [], seen = new Set()
  const actors = scene.children.filter(node => node.name === 'toy')
  assert.equal(run.waveCount, 4)
  assert.ok(actors.length < truck.laps.flatMap(l => l.crew).length)
  const spawn = () => assert.fail('no extra spawns between laps')
  guest.start()
  let previous, wear, survivor
  const hunts = []
  let dim, click, dark, dawn, ready
  assert.ok(it.run(400, () => {
    assert.equal(run.wave, guest.lap)
    events.push(...run.update(dt, horde.list.length, spawn))
    assert.ok(run.locked)
    if (previous !== guest.phase && guest.phase === 'stands') {
      stops.push([it.spot.x, it.spot.z])
      if (guest.lap > 1) {
        ready = it.time
        assert.ok(Math.abs(ready - dawn - [4, 2, 2.5][guest.lap - 2]) < .15)
        assert.ok(guest.driver.seat.visible && guest.speaker.playing.includes('tune'))
        assert.equal(horde.list.length, 0)
      }
      if (guest.lap === 1) {
        assert.ok(it.hit([9, 1.6, 1.2], [1, 1.6, 1.2], { blunt: true, damage: 9 }))
        wear = guest.damage.wear
      }
      assert.equal(guest.damage.wear, wear)
    }
    if (previous !== guest.phase && guest.phase === 'opens' && guest.lap > 1) {
      assert.ok(Math.abs(it.time - ready - 3) < .1)
    }
    if (previous !== guest.phase) {
      if (guest.phase === 'dimming') dim = it.time
      if (guest.phase === 'listening') {
        click = it.time
        assert.ok(Math.abs(click - dim - 8) < .1 && guest.hunt.light)
      }
      if (guest.phase === 'return') {
        dawn = it.time
        assert.ok(Math.abs(dawn - dark - 25) < .1)
      }
    }
    if (guest.phase === 'hunt') {
      assert.ok(!guest.driver.seat.visible && !guest.speaker.playing.includes('tune'))
      assert.equal(guest.vehicle.lights.power, 0)
    }
    if (previous !== guest.phase && ['hunt', 'statues', 'voices'].includes(guest.phase)) {
      dark = it.time
      assert.ok(Math.abs(dark - dim - [11, 2.4, 1.6][guest.lap - 1]) < .1)
      hunts.push(guest.statues.actors.length + horde.list.length)
      assert.ok(horde.list.every(m => m.stray && m.goal && m.spec.health < truck.monsters[m.type].health))
    }
    previous = guest.phase
    for (const m of [...horde.list]) {
      if (m.stray) {
        assert.equal(guest.phase, 'hunt')
        continue
      }
      if (!seen.has(m)) {
        seen.add(m)
        ;(boarded[guest.lap - 1] ??= []).push(m.type)
      }
      if (m.led) continue
      if (guest.lap === 4 && m === guest.crew.out.at(-1) && !guest.crew.inside.length) {
        survivor = m
        continue
      }
      assert.ok(horde.hit(m, 999, 0, 1, 0))
    }
    return guest.phase === 'gone'
  }))
  assert.deepEqual(hunts, [0, 5, 0])
  assert.equal(it.count('giggle'), 1)
  assert.equal(it.count('click'), 1)
  assert.equal(it.said.filter(line => line === "He's not in the truck").length, 1)
  assert.deepEqual(boarded, truck.laps.map(l => l.crew))
  assert.deepEqual(boarded.map(list => list.length), [9, 10, 11, 12])
  assert.ok(truck.dens.length >= Math.max(...boarded.map(list => list.length)), 'each passenger has a spot in the truck')
  assert.equal(stops.length, 4)
  assert.ok(stops.every(([x, z]) => Math.hypot(x - stops[0][0], z - stops[0][1]) < .01))
  assert.equal(it.count('burst'), 4)
  assert.equal(it.count('note'), seen.size)
  assert.equal(it.count('land'), seen.size)
  assert.equal(it.count('cork'), boarded.flat().filter(type => type === 'jack').length)
  assert.ok(truck.laps.slice(1).every(l => it.said.includes(l.memory)))
  assert.deepEqual(events, ['wave'])
  assert.equal(horde.list.length, 1)
  assert.ok(horde.hit(survivor, 999, 0, 1, 0))
  assert.deepEqual(run.update(dt, 0, spawn), ['clear'])
  assert.deepEqual(run.update(dt, 0, spawn), [])
  assert.equal(run.locked, false)
  guest.leave()
  assert.equal(scene.children.length, 0)
})

test('a survivor holds the truck at the gate and pause freezes the changeover', async () => {
  const it = await encounter({ dt: 1/30 }), { guest, horde } = it
  guest.start()
  assert.ok(it.until('between'))
  assert.equal(guest.lap, 1)
  assert.equal(horde.list.length, truck.crew.length)
  assert.equal(guest.vehicle.root.parent, it.scene)
  const parked = it.spot
  it.run(8)
  assert.ok(gap(parked, it.spot) < .01)
  assert.equal(guest.phase, 'between')
  for (const m of [...horde.list]) horde.hit(m, 999, 1, 0, 0)
  guest.update(0, { cipe: it.cipe, yaw: 0 })
  assert.equal(guest.lap, 1)
  assert.ok(guest.holds)
  it.run(.2)
  assert.equal(guest.phase, 'dimming')
  assert.ok(it.until('listening', 8))
  assert.ok(guest.hunt.light)
  guest.hunt.toggle()
  assert.ok(it.until('hunt', 3.1))
  assert.ok(!guest.hunt.light)
  assert.equal(guest.lap, 1)
  assert.equal(guest.driver.seat.visible, false)
  assert.ok(it.said.includes("He's not in the truck"))
  assert.ok(!guest.speaker.playing.includes('tune'))
  assert.ok(it.until('stands', 39.1))
  assert.equal(guest.driver.seat.visible, true)
  assert.equal(guest.lap, 2)
  assert.equal(guest.crew.inside.length, truck.laps[1].crew.length)
  guest.leave()
  assert.equal(it.scene.children.length, 0)
})

test('retry restocks only the current delivery, even after the final departure', async () => {
  const it = await encounter({ dt: 1/30 }), { guest, horde } = it
  guest.start()
  for (const [i, lap] of truck.laps.entries()) {
    assert.ok(it.until(i === truck.laps.length - 1 ? 'gone' : 'between'))
    guest.restart()
    assert.equal(guest.lap, i + 1)
    assert.equal(horde.list.length, 0)
    assert.ok(guest.holds && guest.vehicle.root.parent)
    assert.ok(it.run(20, () => horde.list.length === lap.crew.length && !horde.list.some(m => m.led)))
    assert.deepEqual(horde.list.map(m => m.type), lap.crew)
    for (const m of [...horde.list]) horde.hit(m, 999, 1, 0, 0)
  }
  guest.leave()
})

test('the four exported toys have painted, articulated geometry and match their combat height', async () => {
  for (const [type, spec] of Object.entries(truck.monsters)) {
    const model = await loadToy(type)
    const bounds = new Box3().setFromObject(model, true)
    assert.ok(Math.abs(bounds.min.y) < .05 && Math.abs(bounds.max.y - spec.height) < .08, type)
    assert.ok(model.getObjectByName('eyes').parent === model.getObjectByName('head'))
    const colors = new Set()
    let triangles = 0, parts = 0
    model.traverse(node => {
      if (!node.isMesh) return
      const { attributes, index } = node.geometry
      assert.ok(node.material.vertexColors)
      assert.equal(attributes.position.count, attributes.color.count)
      for (const key of ['position', 'normal', 'color', '_tag', 'uv']) {
        assert.equal(attributes[key].count, attributes.position.count)
        assert.ok(attributes[key].array.every(Number.isFinite))
      }
      for (let i = 0; i < attributes.color.count; i++) {
        const c = attributes.color
        colors.add([c.getX(i), c.getY(i), c.getZ(i)].map(v => Math.round(v*16)).join())
      }
      triangles += index.count / 3
      parts++
    })
    assert.ok(colors.size >= 12 && triangles < 15000 && parts <= 12, type)
  }
})

test('passengers share geometry but move and flash independently, can be shot, and leave no props', async () => {
  const it = await visit(), { guest, horde, scene } = it
  guest.start()
  assert.ok(it.run(120, () => !guest.holds))
  const actors = scene.children.filter(node => node.name === 'toy')
  assert.deepEqual(actors.map(node => node.userData.type), truck.crew)
  assert.equal(actors[1].getObjectByName('jaw').geometry, actors[3].getObjectByName('jaw').geometry)
  // The second puppet may already be glowing with an attack warning.
  const other = actors[3].getObjectByName('head').material
  const initialGlow = other.emissiveIntensity
  for (const [i, m] of horde.list.entries()) {
    const root = actors[i], head = root.getObjectByName('head')
    assert.equal(head.material.customProgramCacheKey(), 'clown')
    assert.ok(head.geometry.attributes.rest.array.every(Number.isFinite))
    const rest = head.quaternion.clone()
    assert.equal(root.position.x, m.x)
    m.winding = m.spec.windup / 2
    horde.hit(m, 1, 0, 1, 0)
    m.body.sync(m)
    assert.ok(head.quaternion.angleTo(rest) > .05, m.type)
    assert.ok(head.material.emissiveIntensity > 0)
    if (i === 1) assert.equal(other.emissiveIntensity, initialGlow)
    root.updateMatrixWorld()
    const centre = new Box3().setFromObject(head, true).getCenter(new Vector3())
    const facing = new Vector3(Math.sin(m.facing), 0, Math.cos(m.facing))
    const from = centre.addScaledVector(facing, 4), direction = facing.negate()
    assert.equal(m.body.rayDistance(from, direction, 1), Infinity)
    assert.ok(Number.isFinite(m.body.rayDistance(from, direction, 5)), m.type)
    assert.ok(m.body.isHead(from, direction), m.type)
  }
  horde.clear()
  guest.leave()
  assert.equal(scene.children.length, 0)
})

test('the hunt starts far from each corner, hears cues but loses a quiet walker', async () => {
  const it = await encounter(), { guest, cipe, horde } = it, { hunt } = guest
  const frame = (input = {}) => hunt.update(1/60, { cipe, yaw: 0, ...input })
  for (const x of [-28, 22]) for (const z of [-33, 31]) {
    cipe.set(x, player.eyeHeight, z)
    hunt.start(1, cipe)
    assert.ok(gap(hunt.state, cipe) >= 22)
    assert.equal(horde.list.length, 2)
    assert.ok(horde.list.every(m => gap(m, cipe) >= 8))
    hunt.stop()
    assert.equal(horde.list.length, 0)
  }
  cipe.set(-12, player.eyeHeight, 0)
  hunt.start(1, cipe)
  Object.assign(hunt.state, { x: -12, z: 12 })
  frame({ pace: 3.6 })
  assert.equal(hunt.tracking, false)
  frame({ sprinting: true, pace: 0 })
  assert.equal(hunt.tracking, false)
  frame({ sprinting: true, pace: 6 })
  assert.ok(hunt.tracking)
  const x = hunt.state.x
  for (let n = 0; n < 60; n++) {
    cipe.x += .05
    frame({ pace: 3 })
  }
  assert.ok(Math.abs(hunt.state.x - x) < .05, 'he follows the sound left behind')
  hunt.stop()
  hunt.start(1, cipe)
  Object.assign(hunt.state, { x: -9, z: 16 })
  hunt.toggle()
  frame()
  assert.ok(hunt.tracking)
  hunt.stop()
  assert.ok(!hunt.light)
  guest.leave()
  assert.equal(it.scene.children.length, 0)
})

test('the call, sniff, retreat and single catch end cleanly, even on a mid-hunt exit', async () => {
  const it = await encounter({ at: [-12, 0] }), { guest, trip, cipe } = it, { hunt } = guest
  const dt = 1/60
  const run = seconds => {
    for (let i = 0; i < seconds * 60; i++) {
      it.sound.pass(dt)
      hunt.update(dt, { cipe, yaw: 0 })
    }
  }
  const hits = []
  trip.caught = (...args) => hits.push(args)
  hunt.start(0, cipe)
  hunt.toggle()
  run(7)
  assert.ok(it.said.includes('Cipe? Over here...') && hunt.voice.caption)
  const before = { ...hunt.state }
  guest.pause(true)
  hunt.update(0, { cipe, yaw: 0 })
  assert.deepEqual(hunt.state, before)
  guest.pause(false)
  hunt.stop()
  hunt.start(1, cipe)
  Object.assign(hunt.state, { x: -12, z: 16 })
  hunt.shot()
  run(3.6)
  assert.ok(hunt.inspecting && hunt.state.hunch > 0)
  assert.ok(it.count('heartbeat') && it.count('breath'))
  run(3)
  assert.equal(it.count('sniff'), 1)
  assert.ok(!hunt.inspecting && gap(hunt.state, cipe) > 2)
  assert.deepEqual(hits, [])
  hunt.stop()
  hunt.start(2, cipe)
  const messages = it.said.length, breaths = it.count('breath'), steps = it.count('boot')
  run(7)
  assert.equal(it.said.length, messages)
  assert.equal(it.count('breath'), breaths)
  assert.ok(it.count('boot') > steps)
  Object.assign(hunt.state, { x: -12, z: 1 })
  hunt.toggle()
  run(.6)
  assert.ok(hunt.scare > 0 && !hunt.rig.root.visible)
  run(2)
  assert.equal(hunt.scare, 0)
  assert.equal(it.count('scream'), 1)
  assert.equal(hits.length, 1)
  assert.deepEqual(hits[0].slice(0, 2), [20, 1])
  it.horde.clear()
  guest.leave()
  assert.ok(!hunt.light && !hunt.voice.speaking)
  assert.deepEqual(guest.speaker.playing, [])
  assert.equal(it.scene.children.length, 0)
})

test('approach cuts the beam once, moves unseen, then turns into a single grab even on hunt one', async () => {
  const it = await encounter({ at: [-12, 0] }), { cipe, guest, trip, look } = it
  const { hunt } = guest, hits = []
  trip.caught = (...args) => hits.push(args)
  let beam
  look.flashlight = (_, view, power) => { beam = power }
  const step = (frames = 1) => {
    for (let i = 0; i < frames; i++) hunt.update(1/60, { cipe, yaw: Math.PI })
  }
  hunt.start(0, cipe, true)
  step(65)
  const approach = () => {
    Object.assign(hunt.state, { x: cipe.x, z: cipe.z + 10.01 })
    cipe.z += .06
    step()
  }
  approach()
  assert.equal(it.count('giggle'), 1)
  assert.ok(it.heard.find(e => e.name === 'giggle').options.at.z < cipe.z)
  assert.ok(beam > 0 && beam < 1)
  assert.ok(hunt.rig.paint.hide.opacity < 1)
  step(14)
  assert.equal(beam, 0)
  assert.equal(hunt.rig.paint.hide.opacity, 0)
  assert.ok(hunt.state.z < cipe.z && gap(cipe, hunt.state) >= 22)
  step(16)
  assert.equal(beam, 1)
  step(60)
  assert.equal(hunt.rig.paint.hide.opacity, 1)
  approach()
  hunt.toggle()
  step(25)
  assert.ok(hunt.distance < 7 && hunt.distance > 3)
  step(40)
  assert.ok(hunt.scare > 0 && !hunt.rig.root.visible)
  assert.equal(it.count('giggle'), 1)
  step(90)
  assert.equal(hits.length, 1)
  assert.deepEqual(hits[0].slice(0, 2), [20, 1])
  hunt.stop()
  hunt.start(1, cipe)
  approach()
  assert.equal(it.count('giggle'), 2, 'a new hunt resets the approach count')
  guest.leave()
  assert.equal(beam, 0)
})

test('his own approach does not count and the close encounter cannot be walked through', async () => {
  const it = await encounter({ at: [-12, 0] }), { cipe, guest } = it, { hunt } = guest
  hunt.start(1, cipe)
  Object.assign(hunt.state, { x: -12, z: 11 })
  hunt.shot()
  for (let i = 0; i < 130; i++) hunt.update(1/60, { cipe, yaw: Math.PI })
  assert.ok(hunt.inspecting)
  assert.equal(it.count('giggle'), 0)
  const rightByHim = { x: -12, z: hunt.state.z - .5 }
  assert.ok(hunt.blocks(cipe, rightByHim))
  assert.ok(!hunt.blocks(rightByHim, cipe))
  hunt.stop()
  assert.ok(!hunt.blocks(cipe, rightByHim))
  guest.leave()
})

test('leaving the beam on him slows the search but cannot freeze him forever', async () => {
  const it = await encounter({ at: [-12, 0] }), { cipe, guest } = it, { hunt } = guest
  hunt.start(1, cipe, true, Math.PI)
  Object.assign(hunt.state, { x: -12, z: 12 })
  const run = seconds => {
    for (let i = 0; i < seconds * 60; i++) hunt.update(1/60, { cipe, yaw: Math.PI })
  }
  run(3)
  assert.equal(hunt.distance, 12)
  run(2)
  assert.ok(hunt.distance < 10)
  assert.equal(it.count('giggle'), 0)
  guest.leave()
})

test('statues turn four times, tolerate the first half second, then rush as a group', async () => {
  const { guest, cipe } = await encounter({ at: [0, 0] })
  const { statues, speaker } = guest
  statues.start(cipe)
  const actors = statues.actors
  const radii = () => actors.map(m => gap(m, cipe))
  const far = radii()
  assert.equal(far.length, 5)
  assert.ok(far.every(d => d >= 13))
  let times = 0, frozen = 0, still = false
  for (let i = 0; i < 25 * 60; i++) {
    statues.update(1/60, { cipe, pace: times === 1 && frozen >= 28 ? 0 : 2 })
    assert.equal(speaker.playing.includes('tune'), !statues.silent)
    if (statues.silent && !still) { times++; frozen = 0 }
    still = statues.silent
    if (still) frozen++
    if (times === 1 && frozen === 30) {
      assert.deepEqual(radii(), far)
      assert.ok(actors.every(m => Math.cos(m.facing - Math.atan2(-m.x, -m.z)) > .99))
    }
    if (times === 2 && frozen === 65) assert.ok(radii().every((r, j) => r < far[j]))
  }
  assert.equal(times, 4)
  guest.leave()
})

test('two voices stay on reachable ground, reward Pip and grab only once for the decoy', async () => {
  const { guest, layout, cipe, trip } = await encounter()
  layout.seal(true)
  const { voices, hunt } = guest
  const nav = navigation(layout, layout.boxes, player.radius)
  let time = 0, heals = [], hits = []
  trip.heal = amount => heals.push(amount)
  trip.caught = amount => hits.push(amount)
  for (const [x, z] of [[-28, -33], [22, -33], [22, 36], [-28, 36], [-18, -28], [-1.5, 34]]) {
    cipe.set(x, player.eyeHeight, z)
    const field = nav.route(cipe, ++time)
    voices.start(cipe)
    const { pip, decoy } = voices
    for (const p of [pip, decoy]) {
      assert.ok(Number.isFinite(field[nav.grid.index(p.x, p.z)]))
      assert.ok(gap(cipe, p) >= 15)
    }
    const glow = p => flowerPower(cipe, Math.atan2(x - p.x, z - p.z), pip, decoy)
    assert.ok(glow(pip) > glow(decoy))
    voices.stop()
  }
  for (const choice of ['pip', 'decoy']) {
    voices.start(cipe)
    hunt.toggle()
    assert.ok(!hunt.light)
    const point = voices[choice]
    cipe.set(point.x, player.eyeHeight, point.z)
    const frame = () => voices.update(1/60, { cipe, yaw: 0 })
    frame()
    assert.ok(choice === 'pip' ? voices.light.level : hunt.scare)
    for (let i = 0; i < 180; i++) frame()
    assert.equal(hunt.scare + voices.light.level, 0)
    voices.stop()
  }
  assert.deepEqual(heals, [combat.health])
  assert.deepEqual(hits, [20])
  guest.leave()
})

test('one leader per wave, with a locked dive, pounce, sweep or jumpable slam', async () => {
  const it = await encounter({ dt: 1/30 }), { guest, horde } = it
  guest.start()
  const leaders = []
  it.run(400, () => {
    for (const m of [...horde.list]) {
      if (m.led) continue
      assert.equal(Boolean(m.leader), guest.crew.out[0] === m)
      if (m.leader) {
        leaders.push(m.type)
        const target = { x: m.x, z: m.z - 2, y: player.eyeHeight }
        m.body.aim(m, target)
        assert.ok(m.body.reaches(m, target))
        const behind = { ...target, z: m.z + 1 }
        const beside = { ...target, x: m.x + 1, z: m.z }
        if (m.type === 'jack') {
          assert.ok(m.body.reaches(m, behind))
          assert.ok(!m.body.reaches(m, { ...target, y: target.y + .5 }))
        } else if (m.type === 'rabbit') {
          assert.ok(!m.body.reaches(m, beside))
          assert.equal(m.zone.z, target.z)
        } else {
          assert.equal(m.body.reaches(m, beside), m.type === 'puppet')
          assert.ok(!m.body.reaches(m, behind))
        }
      }
      horde.hit(m, 999, 1, 0, 0)
    }
    return guest.phase === 'gone'
  })
  assert.deepEqual(leaders, ['balloon', 'rabbit', 'puppet', 'jack'])
  guest.leave()
})
