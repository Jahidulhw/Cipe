import { MathUtils, Vector3 } from 'three'
import { combat } from '../config.js'
import { createClown } from './rig.js'
import { clown } from './settings.js'
import { onHead, rayRods, rodsOf } from './stalker.js'

const { smoothstep } = MathUtils
const { cos, exp, hypot, max, min, sin } = Math

// The small ones that come with him: bodies for the horde, used again and
// again. blood is this world's, and speaker plays their sounds.
export function createClownBodies({ scene, ground, blood = null, speaker = null, random = Math.random, spec = clown.horde }) {
  const free = { small: [], stout: [] }, all = [], fallen = []
  const spot = new Vector3(), way = new Vector3(), seen = { x: 0, y: 1.5, z: 0 }
  let quiet = 0, count = 0

  function create(build) {
    const state = { x: 0, z: 0, yaw: 0, speed: 0, look: seen, hunch: 0, raise: 0, strike: 0, limp: 0, fall: 0, size: 1, wound: 1 }
    const rig = createClown({
      build, ground, seed: 11 + 7 * count++, whole: true,
      step(side, x, z) {
        // Only now and then, and only close by, or it is all squeaks.
        const far = hypot(x - seen.x, z - seen.z)
        if (quiet > 0 || far > spec.heard || state.fall) return
        quiet = spec.every
        speaker?.play('squeak', { at: { x, y: ground(x, z), z }, volume: spec.squeak, speed: (build === 'small' ? 1.35 : 0.8) + 0.2 * random(), plain: true })
      },
    })
    const one = { build, rig, state, rods: rodsOf(rig, clown.builds[build]), age: 0, wet: 0, dying: null, how: null }
    rig.root.visible = false
    scene.add(rig.root)
    all.push(one)
    return one
  }
  function ready(one) {
    const { rig, state } = one
    Object.assign(state, { speed: 0, raise: 0, strike: 0, limp: 0, fall: 0, size: 0.001, wound: 1, sharp: false, up: 0, kneel: 0 })
    Object.assign(one, { age: 0, wet: random() < 0.5 ? 0.5 : 0, dying: null, how: null })
    rig.paint.hide.color.setScalar(1)
    for (const name of ['head', 'chest', 'arm1', 'arm-1']) rig.bones[name].scale.setScalar(1)
    rig.paint.uniforms.crack.value = random() * 0.4
    rig.root.visible = true
    return one
  }
  function done(one) {
    one.rig.root.visible = false
    one.dying = null
    free[one.build].push(one)
  }
  const gone = bone => bone.scale.setScalar(0.0001)
  const everywhere = ({ rig }, on) => rig.root.traverse(node => { node.frustumCulled = !on })

  // It topples over like the toy it is, kicks, and lies there while the
  // blood spreads. Then it sinks away.
  function die(one, dt) {
    const { rig, state, dying } = one, { time: was } = dying
    dying.time += dt
    const { time, forward, off } = dying, tall = rig.shape.height
    const drop = min(1, time / spec.topple)
    // Down with a little bounce.
    state.fall = forward * (drop < 1 ? drop ** 2.2 : 1 - 0.07 * Math.abs(sin((time - spec.topple) * 13)) * exp(-(time - spec.topple) * 6))
    dying.push *= exp(-4 * dt)
    state.x += dying.x * dying.push * dt
    state.z += dying.z * dying.push * dt
    state.speed = time < 1.5 ? 2.4 * (1 - time / 1.5) : 0
    Object.assign(state, { limp: smoothstep(time, 0, 0.4), raise: 0, strike: 0, sharp: false, wound: max(0, 1 - time / 1.8) })
    // From where something is missing.
    dying.spurt -= dt
    if (off && time < 1.7 && dying.spurt < 0) {
      dying.spurt = 0.09 + 0.1 * random()
      rig.bones[off === 'head' ? 'head' : 'leg1'].getWorldPosition(spot)
      blood?.spray?.burst(spot, { way: way.set(sin(state.yaw) * state.fall, 1.1 - drop, cos(state.yaw) * state.fall), count: 9 * (1 - time / 1.9), speed: 2.6, wide: 0.24, lift: 0.8 })
    }
    if (was < spec.topple && time >= spec.topple && blood) {
      // Its middle, now that it is down.
      const x = state.x + sin(state.yaw) * forward * tall * 0.5, z = state.z + cos(state.yaw) * forward * tall * 0.5
      blood.marks.pool(x, z, { size: spec.pool[one.build] * (off ? 1.25 : 1), seconds: spec.spreads, yaw: state.yaw })
      blood.marks.splash(x, z, { size: 0.3, count: 1, drops: 4 })
    }
    // Out of the air, if that is where it was.
    if (state.up > 0) state.up = max(0, state.up - (dying.drops += 9.8 * dt) * dt)
    state.kneel *= exp(-6 * dt)
    const sinks = max(0, time - spec.lies)
    rig.update(dt, state)
    rig.root.position.y -= sinks * 0.35
    if (sinks > 1.6) return true
  }

  function makeBody(type, monster) {
    // The big one has a body of his own.
    if (type === 'boss' && makeBody.boss) return makeBody.boss(monster)
    const build = type === 'brute' ? 'stout' : 'small'
    const one = ready(free[build].pop() ?? create(build)), { rig, state } = one
    return {
      bleeds: true,
      sync(m) {
        const dt = max(0, m.age - one.age), up = min(1, m.age / spec.rise)
        one.age = m.age
        // Up like something out of a box.
        state.size = max(0.001, 1 - exp(-5.5 * up) * cos(9.5 * up) - 0.004)
        // Someone else may be moving it: up off the ground, down on its heels,
        // or out of the dark.
        Object.assign(state, {
          x: m.x, z: m.z, yaw: m.facing, speed: (m.walk ?? 0) * m.spec.speed, hunch: m.hunch ?? (build === 'small' ? 0.32 : 0.12),
          raise: m.winding > 0 ? 1 : m.raise ?? 0, strike: m.impact > 0 ? 1 : 0, sharp: m.winding > 0 || m.impact > 0 || Boolean(m.led),
          up: m.up ?? 0, kneel: m.kneel ?? 0,
        })
        rig.paint.hide.color.setScalar(m.shade ?? 1)
        const hurt = 1 - max(0, m.health) / m.maxHealth
        rig.paint.uniforms.blood.value = max(one.wet, 1.7 * hurt)
        rig.paint.flash(m.flash / combat.flash)
        rig.update(dt, state)
      },
      rayDistance: (origin, direction, limit) => rayRods(one.rods, origin, direction, limit),
      isHead: (origin, direction) => onHead(one.rods, origin, direction),
      // How it is about to be hit, for the way it falls: a direction, whether
      // it was on the head, and whether it was hard enough to take it apart.
      struck(how) { one.how = how },
      remove(m) {
        if (m.health > 0) return done(one)
        const how = one.how ?? { x: -sin(m.facing), z: -cos(m.facing) }
        const part = how.head && how.shot ? 'head' : how.heavy ? 'chest' : null
        if (part) gone(rig.bones[part])
        one.dying = { time: 0, spurt: 0, drops: 0, off: part, x: how.x, z: how.z, push: 2.6, forward: how.x * sin(m.facing) + how.z * cos(m.facing) > 0 ? 1 : -1 }
        rig.paint.flash(0)
        rig.paint.uniforms.blood.value = 1.9
        fallen.push(one)
        speaker?.play('squeal', { at: { x: m.x, y: m.y + 0.8, z: m.z }, speed: (build === 'small' ? 1.15 : 0.72) + 0.2 * random(), plain: true })
      },
    }
  }

  // Have this many of each standing by, a little at a time.
  makeBody.prepare = async (pause = async () => {}, stock = spec.stock) => {
    for (const [build, n] of Object.entries(stock)) while (free[build].length < n) {
      const one = create(build)
      // Down where nobody sees it, until it has been drawn once.
      one.state.x = one.state.z = 0
      one.rig.update(0, one.state)
      one.rig.root.position.y = -60
      one.rig.root.visible = true
      everywhere(one, true)
      one.warm = 3
      free[build].push(one)
      await pause()
    }
  }
  // player is where they look.
  makeBody.update = (dt, player) => {
    quiet -= dt
    if (player) Object.assign(seen, { x: player.x, y: player.y, z: player.z })
    for (const one of all) if (one.warm && --one.warm === 0) {
      everywhere(one, false)
      if (free[one.build].includes(one)) one.rig.root.visible = false
    }
    if (dt <= 0) return
    // Only so many lie about at once.
    fallen.forEach((one, i) => { if (i < fallen.length - spec.kept) one.dying.time = max(one.dying.time, spec.lies) })
    for (const one of [...fallen]) if (die(one, dt)) {
      fallen.splice(fallen.indexOf(one), 1)
      done(one)
    }
  }
  makeBody.dispose = () => {
    for (const { rig } of all) rig.dispose()
    all.length = fallen.length = free.small.length = free.stout.length = 0
  }
  Object.defineProperty(makeBody, 'fallen', { get: () => fallen.length })
  return makeBody
}
