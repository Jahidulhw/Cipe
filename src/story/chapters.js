import { MathUtils } from 'three'
import { clown } from '../clown/settings.js'

const { clamp, lerp, smootherstep } = MathUtils
const { cos, hypot, sin, PI } = Math

// Her story past the globe. Each chapter starts with the walk to its place,
// and reads from top to bottom like a script. stage has the ways she moves
// and what Cipe is doing; props is what the scenes need from the world.
export function createChapters(props) {
  return {
    // The sea wall. She can't get over it, so he carries her.
    *ledge(stage) {
      const { her, him, body, place, voice, tour, wait, say, ask, apart } = stage
      const { x, stand, reach, lift, over, lost } = tour.ledge
      const near = place.wall(x, stand), wall = place.wall(x)
      yield* stage.lead([...tour.paths.ledge, [near.x, near.z + 0.5]], { said: [[0.05, 'last-1'], [0.56, 'shortcut']] })
      stage.scene = 'ledge'
      voice.hum(false)
      stage.be({ mood: 'happy', facing: wall, focus: wall })
      yield* wait(0.35)
      for (const high of [2, 3]) {
        voice.sound('effort')
        stage.hop(high)
        yield* wait(0.55)
      }
      yield* say('ledge-try')
      yield* stage.gather(tour.close.far)
      stage.be({ mood: 'shy', facing: him, focus: him })
      yield* say('ledge-ask')
      her.reach = 1
      yield* ask('Lift her over', { near: () => apart() < reach, remind: ['ledge-ask', 'mm'] })

      // Up into his arms, lying across them with her head on his left.
      her.reach = 0
      body.hands = 'her'
      body.pace = 0.8
      her.side = -1
      const from = { x: her.x, z: her.z, yaw: her.yaw }
      let held = 0, ground = from
      stage.pin = () => {
        const { arms } = body, u = smootherstep(held, 0, 1)
        const left = { x: -cos(arms.yaw), z: sin(arms.yaw) }
        const along = 0.4, floor = place.elevation(ground.x, ground.z)
        const x = lerp(ground.x, arms.x - left.x * along, u), z = lerp(ground.z, arms.z - left.z * along, u)
        const y = lerp(floor, arms.y - 0.1, u) + 0.16 * sin(PI * u)
        const turn = Math.atan2(sin(arms.yaw + PI / 2 - ground.yaw), cos(arms.yaw + PI / 2 - ground.yaw))
        return { x, z, yaw: ground.yaw + turn * u, base: y - place.elevation(x, z), lie: u, recline: 0.42, curl: u, turn: u > 0.5 ? [-0.55, -0.12] : null }
      }
      stage.scene = 'carried'
      // An arm around his neck, or he couldn't see her face past it.
      const settle = () => Object.assign(her, body.first ? { cling: 0, offer: 0.85 } : { cling: 1, offer: 0 })
      stage.be({ mood: 'laugh', facing: null, focus: null })
      voice.say('ledge-up')
      while (held < 1) {
        settle()
        held = Math.min(1, held + stage.dt / lift)
        yield
      }
      stage.be({ mood: 'happy' })
      let away = 0
      const across = () => him.z < place.wall(clamp(him.x, -36, -4)).z - over
      while (!across()) {
        settle()
        body.ask = 'Carry her over the wall'
        body.key = ''
        away += stage.dt
        if (voice.quiet > 2 && away < lost) voice.hum(true)
        if (away > lost) {
          away = 0
          voice.say('ledge-way')
        }
        yield
      }
      Object.assign(body, { ask: '', key: 'E', still: true })
      voice.hum(false)
      // Down again, a step in front of him.
      const { arms } = body
      ground = { x: him.x - 0.75 * sin(arms.yaw), z: him.z - 0.75 * cos(arms.yaw), yaw: arms.yaw }
      while (held > 0) {
        held = Math.max(0, held - stage.dt / lift)
        yield
      }
      stage.pin = null
      Object.assign(her, { base: 0, lie: 0, curl: 0, cling: 0, offer: 0, turn: null, side: 1 })
      Object.assign(body, { hands: null, still: false, pace: 1 })
      stage.put(ground.x, ground.z, ground.yaw)
      stage.scene = 'ledge'
      stage.close = true
      stage.be({ mood: 'shy', facing: him, focus: him })
      stage.hop()
      yield* wait(0.3)
      yield* say('ledge-down')
    },

    // Mirror Beach. Whatever he throws, she loves it.
    *stones(stage) {
      const { her, him, body, place, voice, tour, wait, say, ask, hop } = stage
      const spec = tour.stones, { pebbles } = place
      const water = { x: pebbles.x + 3, y: place.sea, z: pebbles.z - 30 }
      stage.close = true
      yield* stage.lead(tour.paths.stones, { talk: false })
      stage.scene = 'stones'
      voice.hum(false)
      stage.be({ mood: 'happy', facing: him, focus: him })
      yield* stage.gather(tour.close.far)
      her.present = 1
      hop()
      yield* say('stones')
      her.present = 0
      yield* say('stones-how')

      const byStones = () => hypot(him.x - pebbles.x, him.z - pebbles.z) < spec.reach
      const watch = stone => stage.be({ focus: stone, facing: { ...stone } })
      let thrown = 0, plops = 0, idle = 0, bored = false
      // He picks one up and throws it with a click. False if he'd rather not.
      function* his(limit) {
        idle = 0
        const waits = () => (idle += stage.dt) < limit
        if (body.hands !== 'stone') {
          if (!(yield* ask('Pick up a stone', { near: byStones, meanwhile: waits }))) return false
          body.hands = 'stone'
          props.sounds?.clank?.()
        }
        while (!body.clicked) {
          body.ask = 'Throw it'
          body.key = 'Click'
          if (!waits()) {
            Object.assign(body, { ask: '', key: 'E' })
            return false
          }
          yield
        }
        Object.assign(body, { ask: '', key: 'E', hands: null })
        const stone = props.throwStone(him, stage.view)
        thrown++
        while (!stone.ends) {
          watch(stone)
          yield
        }
        yield* wait(0.25)
        // She cheers, however it went.
        const line = stone.ends === 'sand' ? 'skip-sand' : stone.hops >= spec.many ? 'skip-many' : stone.hops ? 'skip-some' : plops++ ? 'skip-none-2' : 'skip-none'
        stage.be({ mood: 'laugh', facing: him, focus: him })
        her.reach = 1
        hop(1.5)
        voice.say(line)
        yield* wait(0.34)
        hop(1.5)
        while (voice.speaking) yield
        her.reach = 0
        stage.be({ mood: 'happy' })
        return true
      }

      while (thrown < spec.throws && !bored) {
        if (yield* his(spec.idle)) continue
        bored = idle >= spec.idle && thrown > 0
        if (bored) break
        if (stage.apart() > tour.close.far) yield* stage.gather(tour.close.far)
        else yield* say('stones-how')
        if (!(yield* his(spec.idle))) bored = true
      }
      body.hands = null

      // Her go. She has had a lot of practice.
      stage.be({ mood: 'shy', facing: him, focus: him })
      yield* say('my-turn')
      stage.be({ facing: water, focus: water })
      yield* wait(0.5)
      let mine = null
      for (her.toss = 0; her.toss < 1; her.toss += stage.dt / 0.8) {
        if (!mine && her.toss > 0.52) mine = props.throwStone(her, null)
        if (mine) watch(mine)
        yield
      }
      her.toss = null
      while (mine && !mine.ends) {
        watch(mine)
        yield
      }
      yield* wait(0.7)
      stage.be({ mood: 'calm', facing: null, focus: water })
      yield* say('practice')
      yield* wait(0.4)
      stage.be({ mood: 'happy', facing: him, focus: him })
      if (thrown) yield* his(spec.extra)
      body.hands = null
    },

    // Past the Tide Hall to her bench by the water, for a short nap.
    *bench(stage) {
      const { her, him, body, place, voice, tour, wait, say, ask, apart } = stage
      const { bench } = place, { across, his, invite, doze, sleep } = tour.nap
      const front = bench.at(across, 0.62), seat = bench.at(across, 0.04), view = bench.at(across, 30)
      stage.close = true
      yield* stage.lead([...tour.paths.bench, [front.x - 1.6, front.z + 1.3], [front.x, front.z]], { said: [[0.02, 'last-2'], [0.3, 'nicer'], [0.66, 'hall']] })
      stage.scene = 'bench'
      voice.hum(false)
      yield* stage.gather(tour.close.far + 1)
      const out = { x: view.x, y: place.sea + 6, z: view.z }
      stage.be({ mood: 'happy', facing: out, focus: out })
      yield* wait(0.5)
      // Up she hops, backwards.
      voice.sound('effort')
      const yaw = Math.atan2(view.x - seat.x, view.z - seat.z)
      let up = 0
      stage.pin = () => {
        const u = smootherstep(up, 0, 1)
        const x = lerp(front.x, seat.x, u), z = lerp(front.z, seat.z, u)
        return { x, z, yaw, base: (bench.y + bench.seat - 0.274) * u + place.elevation(front.x, front.z) * (1 - u) + 0.2 * sin(PI * u) - place.elevation(x, z), sit: u }
      }
      for (; up < 1; up = Math.min(1, up + stage.dt / 0.5)) yield
      stage.be({ focus: him })
      voice.say('bench')

      // There's room for him too, on her right.
      const place2 = bench.at(his, 0.02)
      let sat = false, time = 0
      const sitting = limit => ask('Sit down', { near: () => hypot(him.x - place2.x, him.z - place2.z) < 1.9, meanwhile: () => (time += stage.dt) < limit })
      const sit = () => {
        sat = true
        body.seat = { ...place2, yaw: bench.yaw, y: bench.y + bench.seat }
      }
      if (yield* sitting(invite)) sit()
      while (voice.speaking) yield
      yield* wait(0.8)
      stage.be({ mood: 'sleepy', focus: out })
      voice.say('doze')
      yield* wait(doze)
      her.nod = 0.6
      while (voice.speaking) yield
      // Fast asleep.
      stage.scene = 'asleep'
      her.nod = 1
      stage.be({ mood: 'calm', focus: null })
      for (time = 0; time < sleep || voice.speaking; time += stage.dt) {
        if (voice.quiet > 1.1 && time < sleep - 2) voice.sound('snooze')
        yield
      }
      stage.scene = 'bench'
      her.nod = 0
      stage.be({ mood: 'wow', focus: him })
      voice.sound('gasp')
      stage.hop()
      yield* wait(0.7)
      yield* say('wake')
      yield* wait(0.3)
      voice.sound('effort')
      for (; up > 0; up = Math.max(0, up - stage.dt / 0.5)) yield
      stage.pin = null
      Object.assign(her, { base: 0, sit: 0 })
      stage.put(front.x, front.z, yaw)
      stage.be({ mood: 'happy', facing: apart() < 6 ? him : null, focus: him })
      yield* say('last-3')
    },

    // Something for him to keep.
    *flower(stage) {
      const { her, him, body, voice, tour, wait, say, ask, apart } = stage
      stage.close = true
      yield* stage.lead(tour.paths.flower)
      stage.scene = 'flower'
      voice.hum(false)
      stage.be({ mood: 'shy', facing: him, focus: him })
      yield* stage.gather(tour.close.far)
      yield* wait(0.4)
      yield* say('flower-wait')
      her.offer = 1
      props.flower?.show(true)
      yield* wait(0.6)
      yield* say('flower')
      yield* ask('Take the flower', { near: () => apart() < 2.3, remind: ['mm', 'flower'] })
      props.flower?.give()
      her.offer = 0
      body.hands = 'flower'
      props.sounds?.pickup?.()
      stage.be({ mood: 'happy' })
      yield* wait(0.5)
      yield* say('flower-take')
      yield* wait(0.4)
      yield* say('last-4')
    },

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
  }
}

// Where to begin each part when it is played on its own: where they stand,
// and what is in his hands by then. [x, z] for her and then him.
export const starts = {
  globe: { her: [-10.4, 11.8], him: [-8.2, 14.6] },
  ledge: { her: [-10.4, 11.8], him: [-8.8, 13.6] },
  stones: { her: [-18.9, -19.6], him: [-18.3, -18.9] },
  bench: { her: [-20.4, -24.2], him: [-19.6, -22.4] },
  flower: { her: [35.3, -26.4], him: [35.2, -24.6] },
  quiet: { her: [37.2, -10.2], him: [36, -8.6], hands: 'flower' },
}
