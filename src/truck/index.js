import { MathUtils, Vector3 } from 'three'
import { createBalloon } from '../clown/balloon.js'
import { door, monsters, room, truckChase } from '../config.js'
import { nearness } from '../keepsake.js'
import { segmentClear } from '../world/space.js'
import { createSpeaker } from '../world/speaker.js'
import { createBits } from './bits.js'
import { createCrew, springTrap } from './crew.js'
import { createHunt, passengers } from './hunt.js'
import { createDamage } from './damage.js'
import { createDriver } from './driver.js'
import { rayBall } from './hull.js'
import { build } from './model.js'
import { createCurve, createLoop } from './route.js'
import { deliveries, truck } from './settings.js'
import { rate, recipes } from './synth.js'
import { createToys } from './toys.js'
import { createVehicle } from './vehicle.js'

const { clamp, damp, lerp, smoothstep } = MathUtils
const { cos, hypot, max, min, PI, sin, sqrt } = Math
const speakers = new WeakMap() // its sounds are made once, for every visit

// Stock enough of each design for the biggest delivery, in boarding order.
// A passenger from one lap never needs a second model on the next lap.
function stockFor(laps) {
  const stock = []
  for (const { crew } of laps) {
    const spare = [...stock]
    for (const type of crew) {
      const i = spare.indexOf(type)
      if (i < 0) stock.push(type)
      else spare.splice(i, 1)
    }
  }
  return stock
}

// A single truck keeps its dents, flats and broken lights for the whole run.
// trip is what it can do to the fight, and say puts a line on the screen.
export async function createGuest({ scene, look, layout, route = deliveries[layout.map?.id], laps = truck.laps, sounds, blood = null, trip, save, say = () => {}, pause = async () => {}, random = Math.random, loadToy }) {
  const { drive: pace, stop, waves } = truck
  const { street, start, park, spots, cues = {} } = route
  const ground = layout.terrain?.elevation ?? (() => 0)
  if (!speakers.has(sounds)) speakers.set(sounds, createSpeaker(sounds, recipes, truck.sounds, { rate }))
  const speaker = speakers.get(sounds)
  const outside = doorSong(speaker, save)
  await speaker.prepare(pause)
  const loads = route.boxes ? laps.map(({ crew }) => ({ crew: passengers(crew, 0) })) : laps
  const eyes = max(...loads.map(({ crew }) => crew.length))
  const vehicle = await createVehicle({ scene, look, ground, eyes, pause, random })
  vehicle.show(true)
  await pause()
  const driver = createDriver({ vehicle, random }), bits = createBits({ scene, dusk: vehicle.uniforms.dusk, ground, random })
  const stock = stockFor(loads)
  // A previous trap may still be alive when the next box opens.
  if (route.boxes) stock.push(route.boxes.trap.type, route.boxes.trap.type)
  const bodies = await createToys({ scene, speaker, blood, pause, loadToy, crew: stock })
  const balloon = createBalloon()
  scene.add(balloon.object)

  // It is drawn at once, though nobody can see it yet: the first time takes a
  // moment, and that shouldn't be when it comes round the corner.
  const skipped = []
  let fresh = 5
  vehicle.root.traverse(node => {
    if (node.frustumCulled) skipped.push(node)
    node.frustumCulled = false
  })

  const loop = createLoop(street), begins = loop.east(start.z)
  const place = ([x, z, yaw]) => ({ x, z, yaw }), west = -PI / 2, lane = street.south
  const past = createCurve({ x: park.from, z: lane, yaw: west }, place(park.past.to), { pull: park.past.pull })
  const back = createCurve(place(park.past.to), place(park.back.to), { pull: park.back.pull, back: true })
  const off = createCurve(place(park.back.to), { x: park.off.to, z: lane, yaw: west }, { pull: park.off.pull })

  const spot = { ...loop.at(begins) }, cipe = new Vector3(layout.spawn?.x, 1.6, layout.spawn?.z), horn = new Vector3(), rear = new Vector3(), tie = new Vector3(), way = new Vector3()
  const walls = layout.boxes.filter(box => box.h > 4.5 && max(box.w, box.d) > 3 && (layout.opaque?.(box) ?? true)) // what a tune doesn't come through
  let script = null, phase = 'waits', holds = true
  let along = begins
  let speed = 0, push = 0, backwards = false, running = false, winding = 0
  let motor = 0, tune = null, engine = null, steam = null, time = 0, tick = 0, far = 100, gap = null, away = 0, behind = false
  let greeted = 0, honked = false, answer = 0, beeps = 0, cold = 0, burst = false
  const later = [] // [seconds left, what happens then]
  const after = (seconds, act) => later.push([seconds, act])
  const from = (at, name, options) => speaker.play(name, { at: { x: at.x, y: at.y, z: at.z }, ...options })

  const damage = createDamage({ vehicle, driver, bits, speaker, say, random, getCrew: () => crew, mocks() { answer = truck.hits.head + 0.25 } })
  let index = 0, warned = false, ambush = null
  const board = (names = laps[index].crew) => createCrew({
    vehicle, trip, bodies, speaker, bits, horn, random, spots, ground, crew: names,
    assisted: save?.truckDeaths(index + 1) >= truckChase.deaths,
  })
  let crew = board()
  const left = () => crew.left + (ambush && !ambush.dead ? 1 : 0)
  trip.targets.push(damage.target)
  // His balloon is tied on at the back.
  trip.targets.push({
    rayDistance: (origin, direction, limit) => {
      const t = burst || !vehicle.root.parent ? Infinity : rayBall(balloon.position, [0.21, 0.25, 0.21], origin, direction)
      return t < limit ? t : Infinity
    },
    hit() {
      burst = true
      balloon.object.visible = false
      from(balloon.position, 'pop')
      blood?.burst(balloon.position, { size: 0.8, count: 70 })
      return true
    },
  })

  const hunt = route.boxes && createHunt({
    scene, layout, trip, vehicle, speaker, bits, random, say,
    jump: (site, lap) => springTrap(site, {
      trip, bodies, ground, speaker, assisted: save?.truckDeaths(lap) >= truckChase.deaths,
    }),
  })
  const { wait } = truckChase

  // How fast it may go there: slower in time for a corner, and faster where
  // nobody sees it.
  function allowed(s) {
    let top = (loop.hidden(s) ? pace.hidden : pace.speed) * laps[index].drive
    for (let d = 0; d < 10; d += 1) if (loop.at(s + d).bend) {
      top = min(top, sqrt(pace.corner ** 2 + 1.3 * pace.slower * d))
      break
    }
    return top
  }

  // The parts of the script. Each yield waits for the next frame, and gives
  // how long that took.
  function* rest(seconds, each = null) {
    for (let t = 0; t < seconds;) {
      const dt = yield
      t += dt
      each?.(min(1, t / seconds), dt)
    }
  }
  function* follow(path, { start = 0, end = path.length, top, halt = false, tail = false }) {
    let s = start, braked = false
    backwards = tail
    while (s < end - 0.004) {
      let dt = yield
      if (hunt?.active && path === loop && hunt.hidden(spot)) {
        const remaining = wait.target - wait.warning - hunt.elapsed - (halt ? stop.runs * wait.runDown : 0)
        const budget = max(wait.step, remaining)
        const needed = (end - s) / budget
        const scale = needed / (pace.corner * (1 - pace.flat * damage.flats))
        dt *= clamp(scale, 1, wait.boost)
      }
      let goal = top(s) * (1 - pace.flat * damage.flats)
      if (halt) goal = min(goal, sqrt(1.4 * pace.slower * (end - s)) + 0.04)
      const before = speed
      speed += clamp(goal - speed, -pace.slower * dt, pace.faster * dt)
      push = (speed - before) / dt * (tail ? -1 : 1)
      if (halt && !tail && !braked && push < -1.5 && speed > 3) {
        braked = true
        from(vehicle.root.position, 'brake')
      }
      s = min(end, s + speed * dt)
      if (phase === 'drives') along = s
      Object.assign(spot, path.at(s))
    }
    if (!halt) return
    speed = push = 0
    backwards = false
  }
  // From behind the school to the gate. Sample the same corner and braking
  // profile once, so a flat tire or a slow frame cannot move the warning.
  function* approach() {
    const end = loop.length + loop.south(park.from)
    const road = [begins]
    let v = speed
    for (let s = begins; s < end;) {
      const goal = allowed(s) * (1 - pace.flat * damage.flats)
      v += clamp(goal - v, -pace.slower * wait.step, pace.faster * wait.step)
      s = min(end, s + v * wait.step)
      road.push(s)
    }
    warned = true
    say("It's coming back", wait.warning)
    tune?.to(wait.volume, wait.rise)
    // Only compress the beginning behind the building. The last stretch
    // plays at ordinary speed, including the effects of damaged tires.
    const duration = (road.length - 1) * wait.step
    const hidden = wait.warning - wait.coast
    yield* rest(wait.warning, share => {
      const t = share * wait.warning
      const elapsed = t + (duration - wait.warning) * min(1, t / hidden)
      const f = clamp(elapsed / wait.step, 0, road.length - 1), i = Math.floor(f)
      const s = lerp(road[i], road[i + 1] ?? end, f - i)
      // The final sample is clipped at the gate. Keep the incoming speed
      // for the parking curve instead of treating that as sudden braking.
      speed = i === road.length - 1 ? v : (road[i] - road[max(0, i - 1)]) / wait.step
      along = s
      Object.assign(spot, loop.at(s))
    })
    warned = false
    tune?.to(1, wait.rise)
    hunt.finish()
    crew = board(passengers(laps[index].crew, hunt.count))
  }
  // The engine and the tune, with the lights.
  function starts() {
    running = true
    motor = 1
    vehicle.lights.power = 1
  }
  function hush() {
    tune?.stop(0.12)
    tune = null
    motor = 0
  }
  function rocks(i) {
    const side = i % 2 ? 1 : -1, hard = i > 1 ? 1.35 : 1
    vehicle.kick(side * 0.5 * hard, 0.05 * side, 0.32 * hard)
    from(rear, 'knock', { volume: 0.7 + 0.2 * hard })
    if (i) from(rear, 'squeak', { volume: 0.5, speed: 1.1 + 0.4 * random(), delay: 0.05 })
    else from(rear, 'creak', { volume: 0.7 })
  }
  function flings() {
    vehicle.door.goal = 1
    vehicle.door.speed[0] = 9
    vehicle.door.speed[1] = 8
    vehicle.kick(0, 0.2, -0.5)
    vehicle.uniforms.cabin.value = 0
    from(rear, 'burst')
    for (let i = 0; i < 20; i++) fog(1.5)
  }
  // Cold air, out over the edge and down.
  function fog(fast) {
    vehicle.world(rear.set((random() - 0.5) * 1.3, 0.75 + 0.8 * random() * (fast > 1 ? 1 : 0.2), -1.2), rear)
    way.set(-sin(spot.yaw), 0, -cos(spot.yaw)).multiplyScalar(fast * lerp(0.6, 1.3, random()))
    bits.puff(rear, { go: way, up: -0.35, size: 0.34, grows: 3, life: 3, tone: 0xdfe8f2, thick: 0.34, slows: 1.3 })
  }
  function shuts() {
    vehicle.door.goal = 0
    vehicle.door.speed.fill(-9)
    from(rear, 'creak', { volume: 0.6 })
    after(truck.doors.slam, () => {
      vehicle.door.open.fill(0)
      vehicle.door.speed.fill(0)
      from(rear, 'slam')
      from(rear, 'slam', { delay: 0.09, volume: 0.8 })
      vehicle.kick(0, 0.12, 0.2)
    })
  }

  function* deliveriesRun() {
    hunt?.begin(1)
    yield* rest(start.after)
    while (true) {
      yield* lap()
      if (index === laps.length - 1) {
        phase = 'gone'
        return
      }
      // Wait off the road until every toy is accounted for. Never unlock
      // the bedroom during an empty stretch between two deliveries.
      phase = 'between'
      while (left()) yield
      save?.clearTruckLap(index + 1)
      trip.heal?.(truckChase.heal)
      index++
      ambush = null
      bodies.restock()
      crew = board()
      vehicle.show(true)
      balloon.object.visible = !burst
      honked = false
      greeted = 0
      gap = null
      if (!hunt) say(laps[index].memory, 5)
    }
  }

  function* lap() {
    phase = 'drives'
    along = begins
    starts()
    // On later laps the departure from the previous stop already covered
    // three sides of the loop. Go straight to the next stop.
    if (hunt) {
      if (!index) yield* follow(loop, { start: begins, end: begins + loop.length, top: allowed })
      along = begins
      yield* approach()
    } else yield* follow(loop, { start: begins, end: (index ? 1 : 2) * loop.length + loop.south(park.from), top: allowed })
    // Past the gate, and back again with its doors to the yard.
    phase = 'parks'
    yield* follow(past, { top: () => park.past.speed, halt: true })
    yield* rest(park.rests)
    yield* follow(back, { top: () => park.back.speed, halt: true, tail: true })
    phase = 'stands'
    say(cues.parked ?? 'The truck has stopped.', 3)
    // The spring runs down, and the tune and the lights with it.
    yield* rest(stop.runs, share => {
      motor = lerp(1, 0.4, share ** 1.5)
      vehicle.lights.chase = lerp(1, 0.2, share)
      vehicle.lights.power = lerp(1, 0.45, share ** 2)
    })
    hush()
    running = false
    vehicle.lights.power = 0.12
    from(vehicle.root.position, 'knock', { volume: 0.4, speed: 0.8 })
    yield* rest(stop.quiet)
    for (const [i, at] of stop.bumps.entries()) {
      yield* rest(at - (stop.bumps[i - 1] ?? 0))
      rocks(i)
    }
    yield* rest(stop.still)
    for (const wait of [0.3, stop.bangs - 0.3]) {
      driver.bang()
      vehicle.world(way.set(-1.05, 0.9, 2.3), way)
      from(way, 'bang')
      vehicle.kick(0.16, 0, 0.08)
      yield* rest(wait)
    }
    phase = 'opens'
    ambush = hunt?.toy
    flings()
    yield* rest(stop.eyes.after)
    while (crew.look()) yield* rest(stop.eyes.every)
    yield* rest(stop.first)
    while (crew.inside.length) {
      while (trip.list.length >= monsters.max) yield
      if (crew.inside.length === 1) yield* rest(stop.last)
      crew.send(cipe)
      yield* rest(laps[index].gaps?.[crew.out.length - 1] ?? stop.every)
    }
    while (crew.out.some(m => m.led && !m.dead)) yield
    holds = index < laps.length - 1
    phase = 'waits'
    for (let waited = 0; waited < stop.waits && left() > stop.left;) waited += yield
    // He winds it up again.
    phase = 'leaves'
    if (hunt && holds) {
      hunt.begin(index + 2)
      say(laps[index + 1].memory, 5)
    }
    winding = 1
    from(vehicle.world(way.fromArray(build.key), way), 'ratchet')
    shuts()
    yield* rest(stop.winds)
    winding = 0
    vehicle.uniforms.cabin.value = 1
    from(horn, 'horn')
    starts()
    yield* follow(off, { top: () => park.off.speed })
    yield* follow(loop, { start: loop.south(park.off.to), end: begins, top: allowed, halt: true })
    // Out of sight behind the school it runs down once more.
    yield* rest(stop.runs * wait.runDown, share => { motor = lerp(1, 0.3, share) })
    hush()
    engine?.stop(0.4)
    steam?.stop(0.5)
    engine = steam = null
    running = false
    balloon.object.visible = false
    Object.assign(vehicle.lights, { power: 0, brake: 0 })
    vehicle.update(0, spot, {})
    vehicle.show(false)
  }

  // Its tune, its engine and the steam, wherever it is. A bit lower as it
  // goes away from Cipe, off its note whenever it is hit, and dull behind the
  // school.
  function plays(dt) {
    vehicle.world(horn.fromArray(build.horn), horn)
    far = hypot(horn.x - cipe.x, horn.z - cipe.z)
    if (gap !== null) away = damp(away, clamp((far - gap) / dt, -14, 14), 5, dt)
    gap = far
    if ((tick -= dt) > 0) return
    tick = 0.07
    const hid = !segmentClear(walls, cipe.x, cipe.z, horn.x, horn.z)
    if (motor > 0 && !tune?.playing) {
      tune = speaker.play('tune', { at: horn, loop: true, rise: 0.9, volume: warned ? wait.volume : 1, below: hid ? truck.tune.wall : truck.tune.open })
      behind = hid
    }
    if (hid !== behind) {
      behind = hid
      tune?.muffle(hid ? truck.tune.wall : truck.tune.open, 0.8)
    }
    const { drift } = truck.tune, sick = 1 + damage.wear / 450
    const wander = drift * sick * (0.5 * sin(0.83 * time) + 0.32 * sin(2.1 * time + 1) + 0.13 * sin(5.7 * time)) - 2.6 * damage.hurt + (damage.spun ? 3.5 : 0)
    tune?.bend(max(0.2, motor * 2 ** (wander / 12) * 343 / (343 + 1.6 * away)), 0.07)
    if (running && !engine?.playing) engine = speaker.play('engine', { at: vehicle.root.position, loop: true, rise: 0.3, plain: true })
    if (!running && engine) {
      engine.stop(0.4)
      engine = null
    }
    engine?.bend(0.85 + 0.085 * speed + 0.06 * max(0, push), 0.09)
    if (damage.wear > truck.smoke.white && !steam?.playing) steam = speaker.play('hiss', { at: vehicle.root.position, loop: true, rise: 1, plain: true })
  }

  // He leans out for a look when it comes past, and waves.
  function greets(dt) {
    greeted -= dt
    const beside = vehicle.local(cipe, way).x < -1
    if (greeted < 0 && running && beside && far < waves.near) {
      greeted = waves.again
      driver.wave(waves.lasts)
      if (!honked) for (const delay of [0.1, 0.5]) from(horn, 'horn', { delay })
      honked = true
    }
    // Hit, he looks back up and lets Cipe know what he thinks of that.
    if (answer > 0 && (answer -= dt) <= 0) {
      from(horn, 'horn', { speed: 0.95 + 0.15 * random() })
      driver.wave(1.7)
      vehicle.lights.chase = 2.5
    }
    // It is backing up.
    beeps -= dt
    vehicle.lights.brake = push < -1 || (backwards && beeps > 0.4) ? 1 : 0
    if (!backwards || beeps > 0) return
    beeps = 0.92
    from(vehicle.root.position, 'beep')
  }

  // Where it is, and everything on it.
  function moves(dt) {
    const going = backwards ? -speed : speed
    vehicle.update(dt, spot, {
      speed: going, push, shakes: running ? 1 : 0, turning: winding ? -truck.key.winds : truck.key.turn * motor * (damage.spun ? 7 : 1),
      thump: tire => from(vehicle.root.position, 'flap', { plain: true, volume: 0.7, speed: 0.9 + 0.2 * random() + 0.05 * tire.side }),
    })
    vehicle.world(rear.set(0, 1.3, -1.2), rear)
    driver.update(dt, { cipe, near: smoothstep(-far, -26, -9), wound: motor })
    if (!burst) balloon.update(dt, vehicle.world(tie.fromArray(build.tie), tie))
    damage.update(dt, { speed: going, push, running })
    // The cold keeps coming while its doors are open.
    if (vehicle.door.goal && (cold -= dt) < 0) {
      cold = 0.14 + 0.2 * random()
      fog(0.7)
    }
    if (dt <= 0) return
    plays(dt)
    greets(dt)
  }

  vehicle.update(0, spot, {})
  driver.update(0, { cipe })
  return {
    vehicle, driver, damage, bits, speaker, bodies, balloon, loop, hunt,
    get crew() { return crew },
    get lap() { return index + 1 },
    lapCount: laps.length,
    // Whether there is more to come out of it.
    get holds() { return holds },
    get waiting() { return phase === 'opens' ? crew.inside.length : 0 },
    get objective() {
      if (hunt?.active) return {
        title: `Lap ${hunt.lap} / ${laps.length}`,
        status: `Music boxes ${hunt.count}/${hunt.boxes.length}`,
      }
      const title = laps.length === 1 ? 'Wind-Up Ices' : `Lap ${index + 1} / ${laps.length}`
      if (phase === 'drives') {
        if (index || along >= loop.length + begins) return { title, status: cues.return ?? 'He’s coming back' }
        if (along >= loop.length + loop.south(park.from)) return { title, status: cues.lap ?? 'He’s circling around' }
        return { title, status: cues.start ?? 'Pip’s tune… Watch for the truck' }
      }
      if (phase === 'parks') return { title, status: 'Stand clear of the truck' }
      if (phase === 'stands') return { title, status: running ? 'The tune is slowing…' : 'Something’s inside' }
      if (phase === 'opens') {
        const emerging = crew.out.at(-1)
        if (emerging) return { title, status: truck.monsters[emerging.type].name }
        return { title, status: crew.inside[0].lit ? 'Eyes in the dark' : 'Watch the doors' }
      }
      const alive = left()
      if (!alive && holds && phase === 'leaves') return { title, status: 'Lap clear · He’s circling back' }
      return { title, status: alive ? `${alive} ${alive === 1 ? 'toy' : 'toys'} left` : 'Listen…' }
    },
    get phase() { return phase },
    get speed() { return speed },
    // How close the clown is, from 0 to 1. He is nowhere between laps.
    get near() { return ['between', 'gone'].includes(phase) ? 0 : nearness(far) },
    outside,
    start() {
      outside(false)
      script ??= deliveriesRun()
    },
    // cipe is where Cipe's eyes are, and yaw the way he faces.
    update(dt, { cipe: eyes, yaw, view, holding }) {
      cipe.copy(eyes)
      hunt?.view(cipe, yaw, view)
      if (fresh && !--fresh) for (const node of skipped) node.frustumCulled = true
      if (dt > 0) {
        time += dt
        script?.next(dt)
        for (const one of [...later]) if ((one[0] -= dt) <= 0) {
          later.splice(later.indexOf(one), 1)
          one[1]()
        }
      }
      crew.update(dt)
      if (phase !== 'gone' && phase !== 'between') moves(dt)
      hunt?.update(dt, spot, holding)
      bodies.update(dt)
      bits.update(dt)
      speaker.update(cipe, yaw)
    },
    pause(on) { speaker.pause(on) },
    leave() {
      hunt?.dispose()
      speaker.silence()
      bodies.dispose()
      driver.dispose()
      bits.dispose()
      balloon.dispose()
      vehicle.dispose()
    },
    get state() { return { phase, lap: index + 1, speed, far, holds, inside: crew.inside.length, left: crew.left, wear: damage.wear, flats: damage.flats, x: spot.x, z: spot.z, playing: speaker.playing } },
  }
}

// One pass of the same broken chime as the truck, muffled by the closed door.
// Use the already prepared truck speaker, with the listener still in the room.
export function doorSong(speaker, save) {
  const { volume, rise, speed, fade, depth } = truckChase.outside
  const at = { x: -room.width / 2 - depth, y: door.knobHeight, z: door.z }
  let song
  return (audible, camera) => {
    if (!audible) {
      if (song?.playing) song.stop(fade)
      return
    }
    if (!song && save?.heardSong) return
    if (!song) speaker.pause(false)
    speaker.update(camera.position, camera.rotation.y)
    if (!song) {
      song = speaker.play('tune', { at, volume, rise, speed, below: truck.tune.wall })
      if (song) save?.hearSong()
    }
  }
}
