import { Group, MathUtils, Quaternion, Euler, Vector3 } from 'three'
import { combat } from '../config.js'
import { clown } from './settings.js'
import { clownBody, createStalker } from './stalker.js'
import { createWarning } from './warning.js'

const { damp, lerp, smoothstep } = MathUtils
const { abs, atan2, cos, exp, hypot, max, min, PI, sin } = Math
const wrap = angle => atan2(sin(angle), cos(angle))
const upwards = new Vector3(0, 1, 0)

// Revenge. On any later trip the clown is the last one to come: how he turns
// up, his two blows, how he breaks, and his end by Cipe's own hands. trip is
// what the game can do for it, body what Cipe does and holds, and stain() puts
// blood on his hands. nearly leaves almost nothing of him from the start.
export function createBoss({ scene, actor, eyes, layout, blood, speaker, sounds = null, music = null, trip, body, stain = () => {}, random = Math.random, nearly = false, spec = clown.boss }) {
  const { state, rig, chest } = actor, { bones, shape, paint } = rig, { elevation } = layout.terrain
  const warning = createWarning({ scene, ground: elevation })
  const spot = new Vector3(), way = new Vector3(), knock = [0, 0, 0]
  // How it goes: nowhere yet, fighting, down on his knees, and over.
  let phase = null, m = null, stalker = null, blow = null, same = 0, time = 0
  let stare = 0, dark = 0, cracked = 0, called = 0, waiting = 0, next = 0, winding = false, striking = false
  let waltz = null, piano = null, script = null, dt = 0, spurts = 0, pulse = 0, lost = null, fallen = 0, falls = 0, played = false
  const cipe = { x: 0, y: 0, z: 0 }
  const amount = () => blood?.level.amount ?? 0
  const gap = () => hypot(m.x - cipe.x, m.z - cipe.z)

  // Which blow comes next. Never the same one three times in a row.
  function choose() {
    const { sweep, slam } = spec.blows
    let to = random() < sweep.share ? sweep : slam
    if (to === blow && ++same > 1) to = blow === sweep ? slam : sweep
    if (to !== blow) same = 0
    blow = to
    Object.assign(m.spec, blow)
  }
  function crack(level, force = 1) {
    paint.uniforms.crack.value = level
    rig.eyes(spot)
    speaker?.play('chip', { at: { x: spot.x, y: spot.y, z: spot.z }, speed: 0.9 + 0.2 * random() })
    blood?.spray?.chips?.(spot, { way: way.set(sin(state.yaw), 0.35, cos(state.yaw)), count: 7 * force })
  }

  // He is there, for the horde: this is what the game draws and shoots at.
  function arrive(monster) {
    m = monster
    m.spec = { ...m.spec }
    m.held = spec.stands
    phase = 'fights'
    choose()
    music?.hush?.(true, spec.hush)
    actor.take()
    actor.watch(null)
    actor.appear(m.x, m.z, m.facing, { loud: 1, toy: 1, hunch: 0.12, kneel: 0, limp: 0, fall: 0, knock })
    paint.glow.color.setScalar(1)
    paint.uniforms.crack.value = spec.cracks[0][1]
    stalker = createStalker({ m, actor, eyes, layout, blood, random, spec: spec.stalk })
    if (nearly) {
      m.health = m.maxHealth * 0.02
      called = spec.calls.length
      cracked = spec.cracks.length - 2
      paint.uniforms.crack.value = spec.cracks[cracked][1]
    }
    const usual = clownBody({ actor })
    let age = 0
    return {
      ...usual,
      sync(m) {
        const step = max(0, min(0.1, m.age - age)), sweeps = blow === spec.blows.sweep
        age = m.age
        paint.flash(m.flash / combat.flash, amount() > 0)
        if (phase !== 'fights') return
        winding = m.winding > 0
        const hits = m.impact > 0
        // He steps into a sweep, and brings his fists down for a slam.
        if (hits && !striking) {
          const { step: into } = blow
          m.pushX += sin(state.yaw) * into
          m.pushZ += cos(state.yaw) * into
          speaker?.play(sweeps ? 'whoosh' : 'thud', { at: chest, speed: 0.94 + 0.1 * random() })
          if (!sweeps) for (const side of [-1, 1]) blood?.spray?.burst(rig.palm(side, spot), { count: 14, speed: 2.4, lift: 1.6, wide: 0.8 })
        }
        else if (!hits && striking) choose()
        striking = hits
        m.fixed = (winding && m.winding < blow.fixed) || hits
        state.yaw += wrap(m.facing - state.yaw) * (1 - exp(-spec.turn * step))
        Object.assign(state, {
          x: m.x, z: m.z, speed: (m.walk ?? 0) * m.spec.speed, wound: winding ? 7 : 1, sharp: hits,
          wide: sweeps && winding ? 1 : 0, across: sweeps && hits ? 1 : 0, raise: !sweeps && winding ? 1 : 0, strike: !sweeps && hits ? 1 : 0,
          hunch: damp(state.hunch ?? 0, hits && !sweeps ? 1 : winding ? (sweeps ? 0.3 : 0.05) : 0.12, hits ? 20 : 6, step),
        })
      },
      // Whether a blow that lands now gets someone standing there.
      reaches: (m, p) => abs(wrap(atan2(p.x - m.x, p.z - m.z) - state.yaw)) <= blow.arc,
      // Hit hard, he jerks.
      struck({ x, z, head, heavy }) {
        if (phase === 'over') return
        if (heavy || head || random() < 0.25) rig.startle()
        const side = x * cos(state.yaw) - z * sin(state.yaw), hard = head ? 1 : heavy ? 0.6 : 0.25
        knock[0] -= 0.3 * hard
        knock[1] += 0.5 * hard * side
      },
      // At the end he does not drop dead. Someone has to finish him.
      holds() {
        if (phase === 'over') return false
        if (phase === 'fights') kneel()
        return true
      },
      remove() {},
    }
  }

  // His balloon was never full of air.
  function pop() {
    if (!actor.carries) return
    const at = actor.burst()
    speaker?.play('pop', { at })
    blood?.burst?.(at, { count: spec.drops })
  }

  // He goes down on his knees, and everything he brought runs down with him.
  function kneel() {
    phase = 'down'
    time = 0
    Object.assign(m, { down: true, winding: 0, impact: 0, held: 0, pushX: 0, pushZ: 0, health: 0.001 })
    Object.assign(state, { speed: 0, wide: 0, across: 0, raise: 0, strike: 0, wound: 0.5, sharp: false })
    warning.hide()
    waiting = dark = body.dark = 0
    crack(0.92, 1.6)
    pop()
    waltz?.bend(0.35, 3.2)
    waltz?.stop(3.2)
    waltz = null
    actor.windDown(spec.down.waits)
  }

  function* wait(seconds) {
    for (let t = 0; t < seconds; t += dt) yield
  }
  // One of Cipe's fists in his face.
  function* jab(at, side) {
    while (time < at) yield
    body.jab = side
    yield* wait(0.1)
    const face = rig.eyes(new Vector3())
    way.set(m.x - cipe.x, 0, m.z - cipe.z).normalize()
    blood?.hit(face, way, { damage: 70, scale: 1.15 })
    sounds?.hit?.()
    Object.assign(knock, [-0.42, side * 0.7, side * 0.35])
    rig.startle()
    crack(1, 1.4)
    stain(amount() * min(1, 0.55 + time * 0.4))
  }
  // His head comes off, and rolls.
  function behead() {
    const { head } = bones, middle = new Vector3(0, shape.eyes - shape.parts.head.pivot.y - 0.03, 0)
    const lump = new Group(), skull = head.clone()
    lump.position.copy(head.localToWorld(middle.clone()))
    head.getWorldQuaternion(lump.quaternion)
    skull.position.copy(middle).negate()
    skull.rotation.set(0, 0, 0)
    lump.add(skull)
    scene.add(lump)
    head.scale.setScalar(0.0001)
    // Over his shoulder, to Cipe's left.
    way.set(m.x - cipe.x, 0, m.z - cipe.z).normalize()
    lost = { lump, go: new Vector3(way.x * 1.5 + way.z * 1.1, 3.6, way.z * 1.5 - way.x * 1.1), spin: new Vector3(way.z, 0.3, -way.x).normalize(), fast: -9, rest: null, drip: 0 }
  }
  function roll() {
    const { lump, go, spin } = lost, { position: p } = lump, low = 0.17 * shape.scale
    if (lost.rest) {
      lump.quaternion.slerp(lost.rest, 1 - exp(-7 * dt))
      return
    }
    go.y -= 10.5 * dt
    p.addScaledVector(go, dt)
    lump.quaternion.premultiply(new Quaternion().setFromAxisAngle(spin, lost.fast * dt))
    if ((lost.drip -= dt) < 0) {
      lost.drip = 0.03
      blood?.spray?.drip(p, 1.3)
    }
    const floor = elevation(p.x, p.z) + low
    if (p.y > floor) return
    p.y = floor
    if (go.y < -1.2) {
      blood?.marks.splash(p.x, p.z, { size: 0.22, count: 1, drops: 5 })
      speaker?.play('chip', { at: { x: p.x, y: p.y, z: p.z }, volume: 0.6, speed: 0.75 })
    }
    Object.assign(go, { x: go.x * 0.6, y: go.y < -1.2 ? -go.y * 0.33 : 0, z: go.z * 0.6 })
    lost.fast *= 0.55
    // It ends up on its cheek, still grinning at Cipe.
    if (hypot(go.x, go.y, go.z) < 0.35) lost.rest = new Quaternion().setFromEuler(new Euler(-0.2, atan2(cipe.x - p.x, cipe.z - p.z), 1.2, 'YXZ'))
  }

  // What he had coming. Cipe's own hands, and never longer than a moment.
  function* finish() {
    const { stand, jabs, grab, holds, free } = spec.finish
    time = 0
    const far = gap() || 1, goal = { x: m.x + (cipe.x - m.x) / far * stand, z: m.z + (cipe.z - m.z) / far * stand }
    const face = rig.eyes(new Vector3())
    Object.assign(body, {
      ask: '', still: true, hands: 'fists', round: 1, shove: { x: goal.x - cipe.x, z: goal.z - cipe.z },
      look: { x: lerp(m.x, face.x, 0.4), y: face.y - 0.12, z: lerp(m.z, face.z, 0.4), ease: 9 },
    })
    const brutal = amount() >= 1
    for (const [at, side] of jabs) yield* jab(at, side)
    while (time < grab) yield
    // Both hands on his head.
    for (let t = 0; t < holds; t += dt) {
      body.grab = smoothstep(t, 0, 0.16)
      state.hunch = lerp(state.hunch, 0.25, 0.1)
      if (brutal) knock[2] = 0.5 * smoothstep(t, 0.1, holds) + 0.06 * sin(t * 90)
      yield
    }
    rig.eyes(spot)
    speaker?.play('tear', { at: { x: spot.x, y: spot.y, z: spot.z } })
    if (brutal) {
      blood.hit(spot, upwards, { damage: 90, dead: true, heavy: true })
      behead()
      spurts = spec.finish.spurts
      stain(1)
    } else {
      // Without the blood it stays on, and he is thrown on his back.
      Object.assign(knock, [-1.1, 0, 0])
      blood?.hit(spot, upwards, { damage: 60 })
      crack(1, 2)
    }
    actor.windDown(0.3)
    state.wound = 0
    fallen = -1
    for (let t = 0; t < 0.3; t += dt) {
      body.grab = 1 - smoothstep(t, 0, 0.3)
      yield
    }
    body.grab = 0
    while (time < free) yield
    Object.assign(body, { still: false, look: null, hands: null, round: 0 })
    yield* over()
  }
  // Or nobody comes, and he falls on his face.
  function* topple() {
    fallen = 1
    state.wound = 0
    yield* over()
  }
  // Down for good.
  function* over() {
    yield* wait(spec.finish.over)
    const { fall = 0 } = state, along = 0.9 * Math.sign(fall || 1), x = m.x + sin(state.yaw) * along, z = m.z + cos(state.yaw) * along
    speaker?.play('thud', { at: { x, y: elevation(x, z), z }, volume: 0.5, speed: 1.3 })
    if (blood) {
      blood.marks.pool(x, z, { size: 1.25, seconds: 16, keep: true, yaw: state.yaw })
      blood.marks.splash(x, z, { size: 0.5, count: 2, drops: 8 })
    }
    phase = 'over'
    time = 0
    trip.fell(m)
  }

  // Closer than he was a moment ago, and it was only dark for that long.
  function closer() {
    const { share, least } = spec.flick, far = gap(), d = max(least, far * share), { grid, reach, half } = layout
    for (const turn of [0, 0.25, -0.25, 0.5, -0.5]) {
      const a = atan2(m.x - cipe.x, m.z - cipe.z) + turn, p = { x: cipe.x + sin(a) * d, z: cipe.z + cos(a) * d }, cell = grid.index(p.x, p.z)
      if (abs(p.x) > half - 2 || abs(p.z) > half - 2 || grid.blocked[cell] || !Number.isFinite(reach[cell])) continue
      Object.assign(m, p, { y: elevation(p.x, p.z), facing: atan2(cipe.x - p.x, cipe.z - p.z), pushX: 0, pushZ: 0, cooldown: max(m.cooldown, 0.55) })
      Object.assign(state, p, { yaw: m.facing })
      speaker?.play('squeak', { at: { x: p.x, y: m.y, z: p.z }, speed: 0.8 })
      dark = spec.flick.dark
      return
    }
  }

  function fight(view) {
    // Out of nowhere, but never with a blow ready.
    if (!(m.held > 0)) {
      const { jumps } = stalker
      stalker.update(dt, { cipe, view, home: trip.door })
      if (stalker.jumps > jumps) m.cooldown = max(m.cooldown, 0.7)
    }
    if (!waltz && !(m.held > 0)) waltz = speaker?.play('waltz', { at: chest, loop: true, rise: 1.4, volume: 1.15 }) ?? null
    const hurt = 1 - max(0, m.health) / m.maxHealth
    paint.uniforms.blood.value = amount() * (1.05 + 0.95 * hurt ** 0.6)
    paint.glow.color.setRGB(1 + 0.8 * hurt, 1 - 0.5 * hurt, 1 - 0.75 * hurt)
    if (gap() < spec.pops) pop()
    // His mask breaks, a piece at a time. Then he is not where he was.
    const broken = spec.cracks.findLastIndex(([at]) => hurt >= at)
    if (broken > cracked) {
      cracked = broken
      crack(spec.cracks[broken][1])
      pop()
      if (stalker.slip(cipe, view, trip.door)) {
        dark = spec.slips
        stare = 0
        Object.assign(m, { impact: 0, cooldown: max(m.cooldown, 0.9) })
        speaker?.play('squeak', { at: { x: m.x, y: m.y, z: m.z }, speed: 0.8 })
      }
    }
    // He calls small ones.
    if (called < spec.calls.length && hurt >= spec.calls[called]) {
      called++
      waiting += spec.small
    }
    if (waiting && (next -= dt) < 0) next = trip.spawn('runner') ? (waiting--, spec.every) : 0.3
    // Watched for too long, from too far away.
    const { far, after } = spec.flick, busy = m.winding || m.impact > 0 || m.held > 0
    stare = !busy && stalker.unseen === 0 && gap() > far ? stare + dt * (m.enraged ? 1.35 : 1) : max(0, stare - dt)
    if (stare > after) {
      stare = 0
      closer()
    }
    body.dark = dark > 0 ? 1 : 0
    dark -= dt
    // The key, before each blow.
    if (winding && !played) speaker?.play('ratchet', { at: chest, speed: (m.enraged ? m.spec.frenzy : 1) / blow.windup })
    played = winding
    warning.show({
      x: m.x, z: m.z, yaw: state.yaw, reach: blow.slam, arc: blow.arc,
      wind: m.winding > 0 ? 1 - m.winding / blow.windup : 0, strike: m.impact > 0 ? smoothstep(m.impact / blow.recovery, 0.45, 1) : 0,
    })
  }
  // On his knees. He looks up at Cipe, and waits.
  function beaten() {
    const { falls: down, near, waits } = spec.down, k = smoothstep(time, 0, down)
    paint.uniforms.blood.value = amount() * 2
    // The small ones run down too, one after another.
    if ((next -= dt) < 0) {
      const other = trip.list.find(one => one !== m)
      next = 0.14
      if (other) trip.strike(other, Infinity, random() - 0.5, random() - 0.5, 0)
    }
    if (!script) {
      Object.assign(state, { kneel: k, slump: smoothstep(time, 0.35, down + 0.5), hunch: damp(state.hunch, 0.4, 5, dt), limp: 0.12 * k, wound: 0.6 * (1 - time / waits) })
      if ((pulse -= dt) < 0 && amount()) {
        pulse = 0.22 + 0.2 * random()
        blood.spray?.drip(rig.chin(spot), 1.5)
      }
      const close = time > down && gap() < near
      body.ask = close ? 'Finish him' : ''
      if (close && body.pressed) script = finish()
      else if (time > waits) script = topple()
      if (script) body.ask = ''
    }
  }

  return {
    arrive,
    get phase() { return phase },
    get monster() { return m },
    get lost() { return lost },
    get tune() { return Boolean(piano) },
    // view is what Cipe sees with, and at where his eyes are.
    update(seconds, at, view) {
      warning.update()
      if (seconds <= 0) return
      dt = seconds
      time += dt
      Object.assign(cipe, { x: at.x, y: at.y, z: at.z })
      if (!m) return
      if (phase === 'fights') fight(view)
      else if (phase === 'down') beaten()
      // Her tune, once it is over.
      else if (!piano && time > spec.finish.tune) piano = speaker?.play('piano', { loop: true, rise: 3.5 }) ?? null
      if (script?.next().done) script = null
      body.pressed = false
      knock.forEach((turn, i) => { knock[i] = turn * exp(-5.5 * dt) })
      if (fallen) {
        // Over he goes, and it settles.
        falls += dt
        const t = falls, drop = min(1, max(0, t - 0.25) / spec.finish.over)
        state.fall = fallen * (drop < 1 ? drop ** 2.2 : 1)
        Object.assign(state, { limp: smoothstep(t, 0, 0.3), hunch: damp(state.hunch, 0.1, 4, dt) })
        const out = max(0, 1 - t / 2.4)
        paint.glow.color.setRGB(1.8 * out, 0.5 * out, 0.25 * out)
      }
      // It keeps coming, in time with a heart, weaker and weaker.
      if (spurts > 0) {
        spurts -= dt
        if ((pulse -= dt) < 0) {
          const left = max(0, spurts / spec.finish.spurts), beat = 0.55 + 0.45 * sin(spurts * 13)
          pulse = 0.045
          bones.head.getWorldPosition(spot)
          way.set(sin(state.yaw) * 0.12, 1, cos(state.yaw) * 0.12).applyQuaternion(new Quaternion().setFromAxisAngle(new Vector3(cos(state.yaw), 0, -sin(state.yaw)), (state.fall ?? 0) * PI / 2))
          blood.spray?.burst(spot, { way, count: 20 * left * beat, speed: 4.4 * (0.4 + 0.6 * left) * beat, wide: 0.17, size: 1.1, lift: 0.9 })
        }
      }
      if (lost) roll()
    },
    leave() {
      warning.dispose()
      lost?.lump.removeFromParent()
      actor.onStep = null
    },
  }
}
