import { MathUtils } from 'three'
import { clown } from '../clown/settings.js'

const { lerp, smootherstep, smoothstep } = MathUtils
const { atan2, cos, hypot, max, min, sin } = Math

// Run a script with something else going on in every frame of it.
function* during(script, each) {
  for (const _ of script) {
    each()
    yield
  }
}

// Where she falls, with her home straight ahead. at(ahead, across) is a place
// from there, in metres.
export function siteOf({ loss, cottage }) {
  const far = hypot(cottage.x - loss.x, cottage.z - loss.z)
  const ahead = { x: (cottage.x - loss.x) / far, z: (cottage.z - loss.z) / far }, right = { x: -ahead.z, z: ahead.x }
  const at = (a, r = 0) => ({ x: loss.x + ahead.x * a + right.x * r, z: loss.z + ahead.z * a + right.z * r })
  return { at, ahead, right, yaw: atan2(-ahead.x, -ahead.z) }
}

// His balloon hangs in the air there, by itself.
export function hangBalloon(actor, { at }, floor) {
  const { ahead, across, high } = clown.loss.balloon, { x, z } = at(ahead, across)
  actor.release({ x, y: floor + high, z }, { x: 0, y: 0, z: 0 })
}

// How she lies there: flat in the grass, or in his lap. held goes from 0 to
// 1. pin is for the stage, and heart where her light is.
export function restOf({ at, right }, floor) {
  const flat = { ahead: 0, across: 0.5, recline: 0.1, curl: 0.16, turn: [-0.5, -0.06] }, lap = { ahead: -0.07, across: 0.6, recline: 0.5, curl: 0.42, turn: [-0.62, -0.2] }
  const yaw = atan2(right.x, right.z)
  const mix = (key, held) => lerp(flat[key], lap[key], smootherstep(held, 0, 1))
  return {
    pin: held => ({
      ...at(mix('ahead', held), mix('across', held)), yaw, base: 0, lie: 1, recline: mix('recline', held), curl: mix('curl', held),
      turn: flat.turn.map((v, i) => lerp(v, lap.turn[i], held)),
    }),
    heart(held) {
      const { x, z } = at(mix('ahead', held), mix('across', held) - 0.55 * cos(mix('recline', held)))
      return { x, y: floor + 0.16 + 0.55 * sin(mix('recline', held)), z }
    },
  }
}

// How her story ends. The same kind of chapters as the tour's.
export function createEnding(props) {
  return {
    // Right before her favorite spot, everything stops.
    *quiet(stage) {
      const { her, him, body, voice, tour, wait, say, apart } = stage
      const { stop, still, near, pace, toy, balloon } = clown.quiet, { actor } = props
      stage.close = true
      yield* stage.lead(tour.paths.spot, { talk: false, stop })
      if (apart() > tour.close.far) {
        yield* stage.gather(tour.close.far)
        yield* wait(2)
      }
      stage.scene = 'quiet'
      stage.waits = false // from here on it goes its own way
      body.pace = pace
      // In the middle of a note.
      voice.hum(false)
      props.hush()
      stage.be({ mood: 'calm', facing: null, focus: null })
      yield* wait(still)
      const beside = side => ({ x: her.x + 6 * sin(her.yaw + side), y: him.y, z: her.z + 6 * cos(her.yaw + side) })
      for (const side of [1, -1]) {
        stage.be({ mood: 'wow', focus: beside(side) })
        yield* wait(0.85)
      }
      stage.be({ mood: 'scared', facing: him, focus: him })
      yield* wait(0.6)
      yield* say('hear')
      yield* wait(0.7)

      // Somewhere behind Cipe, a toy starts up. It comes nearer.
      let time = 0
      const behind = far => {
        const d = apart() || 1
        return { x: him.x + (him.x - her.x) / d * far, z: him.z + (him.z - her.z) / d * far }
      }
      const creep = () => {
        time += stage.dt
        Object.assign(actor.state, behind(lerp(...toy.far, Math.min(1, time / toy.time))))
        actor.state.toy = Math.min(1, 0.35 + time / toy.time)
        const { x, z } = actor.state
        stage.be({ focus: { x, y: him.y, z } })
      }
      while (time < toy.alone) {
        creep()
        yield
      }
      // And a balloon floats past them, all by itself.
      const start = behind(1.6), d = apart() || 1, right = { x: (him.z - her.z) / d, z: (her.x - him.x) / d }
      const goal = { x: her.x + (her.x - him.x) / d * balloon.past + right.x * 1.4, z: her.z + (her.z - him.z) / d * balloon.past + right.z * 1.4 }
      const from = { x: start.x - right.x * 1.5, y: him.y + balloon.height, z: start.z - right.z * 1.5 }
      const far = hypot(goal.x - from.x, goal.z - from.z)
      actor.release(from, { x: (goal.x - from.x) / far * balloon.speed, y: 0.05, z: (goal.z - from.z) / far * balloon.speed })
      props.sounds3d?.play('rubber', { at: actor.balloon.position })
      const passed = () => hypot(actor.balloon.position.x - from.x, actor.balloon.position.z - from.z) > far * 0.8
      while (!passed()) {
        creep()
        stage.be({ focus: actor.balloon.position })
        yield
      }
      // It stays there, over the flowers.
      Object.assign(actor.flow, { x: 0, y: 0.1, z: 0 })
      if (apart() > near) yield* stage.come(near)
    },

    // He was behind Cipe all along.
    *loss(stage) {
      const { her, him, body, place, voice, wait, say, apart } = stage
      const spec = clown.loss, { actor, blood } = props, { state } = actor
      const site = siteOf(place), { at, yaw } = site
      const floor = place.elevation(place.loss.x, place.loss.z)
      const hang = () => hangBalloon(actor, site, floor)
      stage.close = true
      stage.scene = 'loss'
      stage.be({ mood: 'scared', facing: him, focus: him })
      props.hush()
      if (!actor.flow) hang()
      actor.windDown(spec.down)
      yield* wait(spec.down + spec.silence)

      // Up behind him, from wherever nobody is looking. If Cipe has turned
      // around, she turns him back to her.
      const far = apart() || 1, back = { x: (him.x - her.x) / far, z: (him.z - her.z) / far }, side = { x: -back.z, z: back.x }
      const behind = (d, across = 0) => ({ x: him.x + back.x * d + side.x * across, z: him.z + back.z * d + side.z * across })
      const face = () => ({ x: state.x, y: place.elevation(state.x, state.z) + 2.55, z: state.z })
      const hidden = () => [2.4, 3.2, 4.2, 5.4].flatMap(d => [0, -1.1, 1.1, -2.2, 2.2].map(across => behind(d, across))).find(p => !props.framed(p))
      let from = hidden()
      while (!from) {
        body.look = { ...stage.head(), ease: spec.turn }
        yield
        from = hidden()
      }
      body.look = null
      actor.appear(from.x, from.z, atan2(him.x - from.x, him.z - from.z), { loud: 1 })
      for (let t = 0, saw = false; t < spec.patience; t += stage.dt) {
        const goal = behind(spec.behind)
        if (hypot(goal.x - state.x, goal.z - state.z) < 0.12) break
        actor.walk(stage.dt, goal, spec.walk)
        if (t > spec.sees) stage.be({ mood: 'wow', focus: face() })
        if (t > spec.sees && !saw) {
          saw = true
          voice.sound('gasp')
        }
        yield
      }
      state.speed = 0
      const near = behind(spec.behind)
      if (hypot(near.x - state.x, near.z - state.z) > 0.4 && !props.framed(near)) Object.assign(state, near)

      // She runs at Cipe and shoves him away.
      stage.be({ mood: 'scared', facing: him, focus: him })
      voice.say('scream')
      her.shove = 1
      const dash = stage.come(spec.touch, spec.dash)
      for (let t = 0; t < 1.2 && !dash.next().done; t += stage.dt) yield
      const his = { x: him.x, z: him.z }, hers = { x: her.x, z: her.z }, way = place.openSide(his, side, spec.shove)
      body.shove = { x: side.x * way * spec.shove, z: side.z * way * spec.shove }
      Object.assign(body, { still: true, hands: null, pace: 1 })
      body.look = { x: (his.x + state.x) / 2, y: place.elevation(his.x, his.z) + spec.eyes, z: (his.z + state.z) / 2, ease: spec.turn }
      // On into his place, and his shadow comes down over her.
      let u = 0
      stage.pin = () => ({ x: lerp(hers.x, his.x, u), z: lerp(hers.z, his.z, u) })
      state.loud = 0
      actor.watch(() => stage.head())
      for (let t = 0; t < spec.cover; t += stage.dt) {
        const k = t / spec.cover, reach = lerp(...spec.shadow, smoothstep(k, 0, 1))
        u = smoothstep(t, 0, 0.3)
        if (t > 0.34) {
          her.shove = 0
          stage.be({ facing: { ...state }, focus: face() })
        }
        state.yaw = atan2(her.x - state.x, her.z - state.z)
        Object.assign(state, { hunch: 0.75 * k, raise: t > 0.22 ? 1 : 0 })
        blood.shade(actor.rig.root, { x: -back.x * reach, z: -back.z * reach }, place.elevation(his.x, his.z))
        props.shade(smoothstep(k, 0.15, 0.95))
        yield
      }

      // Black, and one sound.
      body.dark = 1
      props.sounds3d?.play('awful')
      yield
      actor.vanish()
      actor.watch(null)
      Object.assign(state, { hunch: 0, raise: 0 })
      blood.shade(null)
      props.shade(0)
      props.gloom(1)
      hang()

      // On her back in the grass, or in his lap: held is how far.
      let held = 0
      const rest = restOf(site, floor)
      stage.pin = () => rest.pin(held)
      Object.assign(her, { limp: 1, shove: 0 })
      stage.be({ mood: 'hurt', facing: null, focus: null })
      props.wound(at)
      Object.assign(body, { put: { ...at(-spec.apart, 0.1), look: { ...at(0.4), y: floor + 0.5 }, low: 1 }, low: 1, look: null })

      // Cipe is on his knees. He can get up, come to her, and hold her.
      const spot = { ...at(-0.44), yaw }
      let hold = 0, glow = spec.light[0], fade = 0, gazing = 0
      // Which way he looks: round is how far to the right of her home, and
      // down how far below the horizon.
      const gaze = (round, down, ease) => ({ x: him.x - 5 * sin(yaw - round), y: him.y - 5 * Math.tan(down), z: him.z - 5 * cos(yaw - round), ease })
      const tend = () => {
        const { dt } = stage
        if (body.kneel) {
          held = min(1, held + dt * 0.75 * smoothstep(body.bowed, 0.55, 1))
          const { time, ease, round, down } = spec.gaze
          gazing += dt
          body.look = gazing > time ? null : body.first ? { ...stage.head(), ease } : gaze(round, down, ease)
        } else {
          gazing = 0
          if (body.hands === 'her') body.hands = null
          held = max(0, held - dt * 1.4)
          if (body.moving) body.low = 0
          const near = hypot(him.x - place.loss.x, him.z - place.loss.z) < spec.reach && !body.dark
          hold = near && body.down ? hold + dt : max(0, hold - 2 * dt)
          Object.assign(body, { ask: near ? 'Hold her' : '', share: near ? hold / spec.hold : null })
          if (hold >= spec.hold) {
            hold = 0
            Object.assign(body, { kneel: spot, low: 0, hands: 'her', ask: '', share: null })
          }
        }
        props.light?.update(dt, glow, rest.heart(held))
        props.fade(fade)
      }
      const to = (goal, seconds) => {
        const was = glow, begins = stage.time
        return () => {
          glow = lerp(was, goal, min(1, (stage.time - begins) / seconds))
          tend()
        }
      }
      yield* during(wait(spec.black), tend)
      for (let t = 0; t < spec.back; t += stage.dt) {
        body.dark = 1 - t / spec.back
        tend()
        yield
      }
      Object.assign(body, { dark: 0, still: false })
      // She waits for him, but not for ever.
      const dimmer = to(spec.light[1], spec.waits)
      for (let t = 0; t < spec.waits && held < 1; t += stage.dt) {
        dimmer()
        yield
      }
      yield* during(wait(spec.before), tend)
      yield* during(say('home'), tend)
      yield* during(wait(spec.after), tend)
      yield* during(say('last-hum'), to(spec.light[2], 7))
      yield* during(wait(0.5), tend)
      // Her light goes out.
      stage.be({ mood: 'calm' })
      const last = to(0, spec.out)
      for (let t = 0; t < spec.out; t += stage.dt) {
        fade = smoothstep(t, 0, spec.out)
        last()
        yield
      }
      fade = 1
      glow = 0
      stage.scene = 'gone'
      props.after(at)
      const up = spec.home
      yield* during(wait(up.after), tend)
      for (let t = 0; t < up.time; t += stage.dt) {
        tend()
        if (body.kneel) body.look = body.first ? gaze(0, up.down, up.ease) : gaze(up.round, up.out, up.ease)
        yield
      }
      body.look = null
      yield* during(wait(spec.silent - up.after - up.time), tend)
      Object.assign(body, { ask: '', share: null })
      props.held = held
    },
  }
}
