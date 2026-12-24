import { CatmullRomCurve3, MathUtils, Vector3 } from 'three'
import { guide } from './settings.js'

const { clamp, damp, lerp, smoothstep } = MathUtils
const { atan2, cos, exp, hypot, max, min, sin, PI } = Math
const wrap = angle => atan2(sin(angle), cos(angle))

// What she does, scene by scene. Each scene is a generator that runs a step
// per frame, so it reads from top to bottom like a script. Nothing here draws
// or makes a sound: her pose is in `her`, and lines go to the voice.
export function createTour({ place, voice, settings = guide, eyes = settings.size * 0.75, random = Math.random }) {
  const { tour, animations, tune } = settings
  const { door, elevation } = place

  // The door's own directions: ahead is out of its front, across is to the
  // right for someone facing it.
  const front = { x: -sin(door.yaw), z: -cos(door.yaw) }
  const right = { x: -cos(door.yaw), z: sin(door.yaw) }
  const spotAt = (across, ahead) => ({ x: door.x + right.x * across + front.x * ahead, z: door.z + right.z * across + front.z * ahead })
  const fromDoor = p => ({
    across: (p.x - door.x) * right.x + (p.z - door.z) * right.z,
    ahead: (p.x - door.x) * front.x + (p.z - door.z) * front.z,
  })
  const { side } = tour.peek
  const hidden = 0.08 * side

  const spot = spotAt(hidden, -tour.peek.back) // where she means to be
  const nudge = { x: 0, z: 0 } // and how far he has moved her from it
  const her = {
    ...spot, yaw: atan2(front.x, front.z), speed: 0, mood: 'shy', look: null,
    wave: 0, present: 0, lean: 0, trip: null, hop: 0, open: 0, wide: 0.5, talking: false,
  }
  let dt = 0, view = null
  const him = { x: 0, y: 0, z: 0 }, stroll = { x: 0, z: 0 } // where Cipe is, and how he's moving
  let scene = 'peek', done = false, known = false, afraid = false
  let mood = 'shy' // when neither a line nor a sight decides her face
  let focus = null // what a scene has her look at
  let facing = null // who she turns to, or null to face the way she walks
  let heading = her.yaw, pace = 0, walked = false
  let out = 0, hopping = null, time = 0

  const to = p => atan2(p.x - her.x, p.z - her.z)
  const apart = () => hypot(him.x - her.x, him.z - her.z)
  const head = () => ({ x: her.x - cos(her.yaw) * sin(her.lean) * eyes, y: elevation(her.x, her.z) + eyes + her.hop, z: her.z + sin(her.yaw) * sin(her.lean) * eyes })
  function sees(p, within) {
    const x = p.x - view.x, y = p.y - view.y, z = p.z - view.z
    return x * view.dx + y * view.dy + z * view.dz > cos(within) * hypot(x, y, z)
  }

  // Scenes are made of these.
  function* wait(seconds) { for (let t = 0; t < seconds; t += dt) yield }
  function* say(id) {
    voice.say(id)
    while (voice.speaking) yield
  }
  const hop = () => { hopping = 0 }

  // The whole way from here to the landmark, and how far along she is.
  let way = null, s = 0
  const point = new Vector3()
  function setOut(points) {
    const curve = new CatmullRomCurve3([[spot.x, spot.z], ...points].map(([x, z]) => new Vector3(x, 0, z)), false, 'centripetal')
    curve.arcLengthDivisions = 400
    const length = curve.getLength()
    const at = d => curve.getPointAt(clamp(d / length, 0, 1), point)
    way = { length, at, marks: Array.from({ length: Math.ceil(length) + 1 }, (_, i) => { const p = at(i); return [p.x, p.z] }) }
    s = 0
  }
  function* toEnd(speed) {
    while (s < way.length - 0.05) {
      stride(speed)
      yield
    }
  }
  // Turn first, then walk, and ease into it.
  function step(speed) {
    pace = damp(pace, speed * max(0, cos(wrap(heading - her.yaw))), 6, dt)
    walked = true
  }
  function stride(speed) {
    const p = way.at(min(way.length, s + 0.4))
    const x = p.x, z = p.z
    if (s < way.length - 0.1) heading = atan2(x - spot.x, z - spot.z)
    step(speed)
    s = min(way.length, s + pace * dt)
    const q = way.at(s)
    spot.x = q.x
    spot.z = q.z
  }
  // How far along the way a place is.
  function along(p) {
    let best = 0, nearest = Infinity
    way.marks.forEach(([x, z], i) => {
      const d = hypot(p.x - x, p.z - z)
      if (d < nearest) { nearest = d; best = i }
    })
    return best
  }
  // He has gone on ahead: after him, down the path and then straight to him,
  // and a new way from there. False if he can't be caught.
  function* catchUp() {
    while (apart() > 2.2) {
      if ((waited += dt) > tour.patience) return false
      if (along(him) > s + 2) stride(tour.hurry)
      else {
        heading = to(him)
        step(tour.hurry)
        spot.x += sin(her.yaw) * pace * dt
        spot.z += cos(her.yaw) * pace * dt
      }
      yield
    }
    const here = along(spot), left = tour.route.filter(([x, z]) => along({ x, z }) > here + 1)
    setOut(left.length ? left : tour.route.slice(-1))
    return true
  }

  // Behind the door: how far across he can see from where he stands. His
  // view runs past the near corner of the frame, or the far one if he
  // stands out to the side.
  function sightline() {
    const { across, ahead } = fromDoor(view)
    const c = across * side, corner = c < place.edge ? place.thick : -place.thick
    if (ahead < place.thick + 0.15) return 0.3
    return clamp(place.edge + (tour.peek.back + corner) * (place.edge - c) / (ahead - corner), 0.3, 1.15)
  }
  function* lean(goal, speed = animations.peek.speed) {
    while (out !== goal) {
      out += clamp(goal - out, -speed * dt, speed * dt)
      yield
    }
  }
  function hide() {
    const u = smoothstep(out, 0, 1)
    const tip = animations.peek.lean * u
    Object.assign(spot, spotAt(side * lerp(hidden * side, sightline() + tour.peek.show - sin(animations.peek.lean) * eyes, u), -tour.peek.back))
    her.lean = -side * tip // she faces out of the door's front, so his right is her left
  }

  // He found her before she was ready: round the side of the door, or close up.
  const caught = () => fromDoor(him).ahead < 0.3 || apart() < 1

  function* peek() {
    focus = null
    for (let t = 0; t < tour.peek.wait; t += dt) {
      if (caught()) return yield* startle()
      yield
    }
    yield* lean(1)
    voice.say('psst')
    let t = 0, looked = 0, calls = 0
    while (looked < 0.35 && t < tour.peek.again * 2) {
      if (caught()) return yield* startle()
      focus = him
      looked = sees(head(), tour.peek.spotted) ? looked + dt : 0
      t += dt
      if (t > tour.peek.again && !calls) {
        calls++
        voice.say('behind')
      }
      yield
    }
    if (t >= tour.peek.again * 2) return // he never looked: she comes out anyway
    // Seen! She ducks back, then dares another look.
    voice.sound('gasp')
    mood = 'wow'
    yield* wait(0.18)
    yield* lean(0, 7)
    yield* wait(0.9)
    mood = 'shy'
    yield* lean(1, 1.5)
    yield* wait(0.55)
    voice.sound('mm')
    yield* wait(0.75)
  }
  function* startle() {
    voice.sound('gasp')
    mood = 'wow'
    hop()
    focus = him
    facing = him
    yield* wait(0.9)
    mood = 'shy'
  }

  // Waiting for him: she turns to him and calls now and then. Ends true when
  // he's near enough, or false once she has waited long enough.
  const calls = ['wait-1', 'wait-2', 'yawn', 'wait-3', 'mm']
  let called = 0, waited = 0, since = 0, reply = 0
  function call() {
    if (since === 0) reply = 0.45
    since += dt
    waited += dt
    focus = him
    if (pace < 0.6) facing = him
    mood = since > 9 ? 'sleepy' : 'happy'
    // Not while he's having a look at something: she has a look too.
    if (since > reply && !voice.speaking && !(admiring() && dwell < 6)) {
      const next = calls[called++ % calls.length]
      if (next in settings.lines) voice.say(next)
      else voice.sound(next)
      reply = since + tour.call
    }
    return waited < tour.patience
  }
  function* gather(near) {
    since = 0
    while (apart() > near) {
      if (!call()) return false
      yield
    }
    return true
  }

  // Out from behind the door, a wave, and her name.
  function* meet() {
    scene = 'greet'
    const beside = spotAt(tour.greet.across * side, tour.greet.ahead)
    const corner = spotAt((place.edge + 0.42) * side, -tour.peek.back - 0.05)
    const hiding = fromDoor(spot).ahead < 0
    setOut([...hiding ? [[corner.x, corner.z]] : [], [beside.x, beside.z], ...tour.route])
    const stop = hypot(corner.x - spot.x, corner.z - spot.z) + hypot(beside.x - corner.x, beside.z - corner.z)
    focus = him
    facing = null
    while (s < stop && apart() > tour.greet.distance) {
      stride(1.3)
      yield
    }
    if (apart() > 4.5 && along(him) > s + 3 && !(yield* catchUp())) return false
    if (!(yield* gather(4.5))) return false
    mood = 'shy'
    facing = focus = him
    yield* wait(0.45)
    her.wave = 1
    yield* say('hello')
    yield* wait(0.25)
    mood = 'happy'
    known = true
    hop()
    yield* say('name')
    her.wave = 0
    yield* wait(0.35)
    voice.say('follow')
    yield* wait(0.9)
    return true
  }

  // Down the path to the landmark, never too far ahead of him.
  let tripped = false
  function* lead() {
    scene = 'walk'
    focus = facing = null
    mood = 'happy'
    voice.hum(true)
    let waiting = false
    while (s < way.length - 0.05) {
      const gap = apart(), first = along(him) > s + 1.5
      if (!waiting && gap > tour.far && !first) {
        waiting = true
        since = 0
        voice.hum(false)
      } else if (waiting && (gap < tour.near || first)) {
        waiting = false
        focus = facing = null
        mood = 'happy'
        voice.hum(true)
        if (since > 2.5) found()
      }
      if (waiting && !call()) return false
      // Quick if he is on her heels or in front, slow if he drops behind.
      const speed = waiting ? 0 : first ? tour.hurry
        : gap < 4 ? lerp(tour.hurry, tour.walk, smoothstep(gap, 1.2, 2.6)) : lerp(tour.walk, tour.walk * 0.7, smoothstep(gap, 4, tour.far))
      stride(speed)
      if (!tripped && !waiting && s > tour.trip.from && s < way.length - 5 && voice.quiet > 0.7
        && (s > tour.trip.to || gap < 8 && sees(head(), tour.trip.watching))) yield* trip()
      yield
    }
    return true
  }
  let greeted = 0
  function found() {
    if (greeted++) voice.sound('giggle')
    else voice.say('found')
  }

  // Flat on her face. Nobody saw that.
  function* trip() {
    const { fall, lie, rise, dust } = animations.trip
    scene = 'trip'
    tripped = true
    voice.hum(false)
    focus = facing = null
    mood = 'scared'
    voice.say('wah')
    let landed = false, up = false
    for (her.trip = 0; her.trip < fall + lie + rise + dust; her.trip += dt) {
      if (her.trip < fall * 0.8) stride(tour.walk)
      else pace = 0
      if (!landed && her.trip >= fall) {
        landed = true
        voice.cut()
        place.thump?.()
      }
      if (!up && her.trip >= fall + lie) {
        up = true
        mood = 'hurt'
        voice.sound('effort')
      }
      yield
    }
    her.trip = null
    // Did he see that?
    facing = focus = him
    mood = 'wow'
    yield* wait(0.75)
    mood = 'shy'
    yield* wait(0.45)
    // No. Nothing happened. Eyes shut, nose in the air.
    facing = focus = null
    mood = 'calm'
    yield* wait(0.3)
    yield* say('trip')
    yield* wait(0.2)
    scene = 'walk'
    voice.hum(true)
    // She walks off humming, with the same face, as if it were true.
    for (let t = 0; t < 1.6; t += dt) {
      stride(tour.walk)
      yield
    }
    mood = 'happy'
  }

  // The first landmark, and a sound that doesn't belong here.
  function* arrive() {
    scene = 'arrive'
    voice.hum(false)
    facing = focus = him
    if (!(yield* gather(tour.arrive))) return false
    mood = 'happy'
    facing = focus = him
    yield* wait(0.45)
    her.present = 1
    hop()
    yield* say('tada')
    yield* wait(0.5)
    her.present = 0
    facing = focus = place.globe
    yield* wait(0.35)
    yield* say('quiet')
    mood = 'calm'
    yield* wait(1.3)
    place.rumble?.()
    mood = 'scared'
    voice.sound('gasp')
    facing = null
    focus = { x: her.x + front.x * 60, y: 4, z: her.z + front.z * 60 } // out over the water
    yield* wait(1)
    facing = focus = him
    yield* say('noise')
    yield* wait(0.3)
    return true
  }

  // By the globe. The next part of her story starts from here.
  function* rest() {
    scene = 'rest'
    voice.hum(false)
    facing = focus = null
    setOut([tour.rest])
    yield* toEnd(afraid ? tour.hurry : tour.walk)
    while (true) {
      const near = apart() < 9
      facing = focus = near ? him : null
      mood = afraid ? 'scared' : 'happy'
      yield
    }
  }

  function* story() {
    yield* peek()
    const stayed = (yield* meet()) && (yield* lead()) && (yield* arrive())
    if (!stayed) voice.say('later')
    done = true
    if (!stayed) yield* alone(tour.walk)
    yield* rest()
  }
  // The rest of the way without him.
  function* alone(speed) {
    scene = 'rest'
    focus = facing = null
    mood = 'happy'
    her.wave = her.present = 0
    // Get up first, if she was lying down.
    for (; her.trip !== null; her.trip += dt) {
      if (her.trip > animations.trip.fall + animations.trip.lie + animations.trip.rise) {
        her.trip = null
        break
      }
      yield
    }
    if (!way) {
      const corner = spotAt((place.edge + 0.42) * side, -tour.peek.back - 0.05)
      const beside = spotAt(tour.greet.across * side, tour.greet.ahead)
      setOut([[corner.x, corner.z], [beside.x, beside.z], ...tour.route])
    }
    yield* toEnd(speed)
  }
  let act = story()

  // He walks into her: she steps aside to let him by, but stays near her
  // place, and goes back to it when there is room.
  const reach = 1.6
  function makeRoom() {
    const x = spot.x + nudge.x - him.x, z = spot.z + nudge.z - him.z
    const d = hypot(x, z) || 1e-3, over = tour.close - d
    if (over > 0 && her.trip === null && scene !== 'peek') {
      let dx = x / d, dz = z / d
      const speed = hypot(stroll.x, stroll.z)
      if (speed > 0.6) {
        const aside = Math.sign(dz * stroll.x - dx * stroll.z) || 1
        dx = dx * 0.4 - aside * stroll.z / speed
        dz = dz * 0.4 + aside * stroll.x / speed
      }
      const push = min(over, 4 * dt) / hypot(dx, dz)
      nudge.x += dx * push
      nudge.z += dz * push
      const far = hypot(nudge.x, nudge.z)
      if (far > reach) {
        nudge.x *= reach / far
        nudge.z *= reach / far
      }
    } else if (pace > 0.3 || d > tour.close + 1) {
      nudge.x = damp(nudge.x, 0, 1.4, dt)
      nudge.z = damp(nudge.z, 0, 1.4, dt)
    }
    const was = { x: her.x, z: her.z }
    her.x = spot.x + nudge.x
    her.z = spot.z + nudge.z
    if (scene !== 'peek') place.clear(her)
    return hypot(her.x - was.x, her.z - was.z) / dt
  }

  // She looks where he looks, and has something to say about most of it.
  const { looks, sights } = tour
  const said = new Set()
  // Him, or as far round to him as she can see while she walks.
  function overShoulder() {
    const turn = her.yaw + clamp(wrap(to(him) - her.yaw), -1.05, 1.05)
    return { x: her.x + sin(turn) * 3, y: elevation(her.x, her.z) + eyes + 0.25, z: her.z + cos(turn) * 3 }
  }
  let seen = null, dwell = 0, sample = 0, glance = 0
  const admiring = () => seen !== null && seen !== 'me'
  function notice() {
    sample -= dt
    dwell += dt
    if (sample <= 0) {
      sample = 0.1
      const now = apart() < 4 && sees(head(), 0.12) ? 'me' : place.sightAt(view)
      if (now !== seen) {
        seen = now
        dwell = 0
      }
    }
    if (scene !== 'walk') return { look: focus }
    const start = seen === 'me' ? looks.stare : looks.notice
    if (seen && dwell > start && dwell < start + looks.keep) {
      const id = `look-${seen}`
      // Not while she's about to fall over, or before they've set off.
      const free = s > 6 && (tripped || s < tour.trip.to - 3)
      if (free && voice.quiet > looks.pause) {
        if (settings.lines[id] && !said.has(id)) {
          said.add(id)
          voice.say(id)
        } else if (voice.quiet > looks.sounds) voice.sound(sights[seen].sound)
      }
      return { look: seen === 'me' ? overShoulder() : { ...place.sight }, mood: sights[seen].mood }
    }
    if (focus) return { look: focus }
    // Otherwise ahead, with a look over her shoulder now and then.
    glance = (glance + dt) % 4.6
    return { look: glance < 1.2 ? overShoulder() : null }
  }

  // Move everything on by one frame. cipe is his head, lens what he sees
  // with: { x, y, z, dx, dy, dz }.
  function update(step, cipe, lens) {
    if (step <= 0) return
    dt = step
    time += dt
    if (view) Object.assign(stroll, { x: (cipe.x - him.x) / dt, z: (cipe.z - him.z) / dt })
    Object.assign(him, { x: cipe.x, y: cipe.y, z: cipe.z })
    view = lens
    walked = false
    act.next()
    if (!walked) pace = damp(pace, 0, 10, dt)
    if (scene === 'peek') hide()
    else out = 0
    const moved = makeRoom()
    if (facing) heading = to(facing)
    her.yaw += wrap(heading - her.yaw) * (1 - exp(-animations.turn * dt))
    her.speed = scene === 'peek' ? 0 : min(3.4, max(pace, moved * 0.8))

    if (hopping !== null) {
      hopping += dt / animations.hop.time
      if (hopping >= 1) hopping = null
    }
    her.hop = hopping === null ? 0 : 4 * animations.hop.height * hopping * (1 - hopping)
    if (scene !== 'peek') {
      const sway = voice.humming ? animations.sway * sin(PI * time / (2 * tune.beat)) : 0
      her.lean = damp(her.lean, sway, 7, dt)
    }
    const { look, mood: struck } = notice()
    her.look = look
    her.mood = voice.mood ?? struck ?? mood
    const lips = voice.mouth
    her.talking = Boolean(lips)
    her.open = lips?.open ?? 0
    her.wide = lips?.wide ?? 0.5
  }

  return {
    her, update, head,
    get scene() { return scene },
    get done() { return done },
    get progress() { return way ? s / way.length : 0 },
    get waiting() { return !done && facing === him && since > 0 && apart() > tour.near },
    get name() { return known ? settings.name : '???' },
    // Straight to the end: the game starts, and she goes on to the globe.
    skip() {
      if (done) return
      done = true
      voice.stop()
      act = (function* () {
        yield* alone(tour.hurry)
        yield* rest()
      })()
    },
    // The monsters are here.
    scare() { afraid = true },
  }
}
