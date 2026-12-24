import test from 'node:test'
import assert from 'node:assert/strict'
import { PerspectiveCamera, Scene } from 'three'
import { createMarks } from '../src/blood/marks.js'
import { blood as bloodSettings } from '../src/blood/settings.js'
import { createActor } from '../src/clown/actor.js'
import { createBoss } from '../src/clown/boss.js'
import { createEyes } from '../src/clown/eyes.js'
import { clown } from '../src/clown/settings.js'
import { player, world } from '../src/config.js'
import { createBody } from '../src/guide/tour.js'
import { starts } from '../src/story/chapters.js'
import { createLayout } from '../src/world/layout.js'
import { createHorde } from '../src/world/monsters.js'
import { createRandom } from '../src/world/random.js'
import { aeroBay, gap, wrap } from './bot.js'

const dt = 1 / 60, spec = clown.boss, his = clown.monsters.boss

// The clown's fight as the game runs it, without a picture or sound. cipe can
// be moved, and he looks at the clown unless told otherwise.
function arena({ level = 'extreme', nearly = false, seed = 5, at = starts.boss.her, from = starts.boss.him } = {}) {
  const layout = createLayout(seed, 0, aeroBay), { elevation } = layout.terrain, scene = new Scene(), random = createRandom(seed)
  const heard = [], stains = [], hurts = [], felled = [], view = new PerspectiveCamera(69, 16 / 9, 0.1, world.far)
  const sound = name => ({ name, playing: true, volume: 1, to() {}, bend() {}, stop() { this.playing = false } })
  const speaker = { play(name) { heard.push(name); return sound(name) } }
  const marks = createMarks({ ground: elevation, level: bloodSettings.levels[level] })
  const blood = { marks, level: marks.level, hit() {}, burst() {} }
  const actor = createActor({ scene, ground: elevation, speaker, seed }), body = createBody()
  const cipe = { x: from[0], y: 0, z: from[1] }
  let horde
  const trip = {
    layout, door: layout.door, get list() { return horde.list },
    spawn: type => horde.spawn(cipe, () => false, type),
    strike: (m, damage, x, z, push) => horde.hit(m, damage, x, z, push),
    fell(m) { felled.push(m); horde.remove(m) },
  }
  const boss = createBoss({ scene, actor, eyes: createEyes(layout), layout, blood, speaker, trip, body, stain: to => stains.push(to), random, nearly })
  horde = createHorde({ layout, rng: random, makeBody: (type, m) => type === 'boss' ? boss.arrive(m) : null })
  const m = horde.place('boss', { x: at[0], z: at[1] }, cipe)
  const it = {
    m, boss, body, actor, horde, cipe, view, marks, heard, stains, hurts, felled, scene, layout, time: 0, look: null,
    hit: damage => horde.hit(m, damage, 1, 0, 1),
    // Runs it for so many seconds, or until each() says so.
    run(seconds, each) {
      for (let t = 0; t < seconds; t += dt) {
        it.time += dt
        cipe.y = elevation(cipe.x, cipe.z) + player.eyeHeight
        if (body.shove) {
          cipe.x += body.shove.x
          cipe.z += body.shove.z
          body.shove = null
        }
        horde.update(dt, { player: cipe, hurt: damage => hurts.push(damage) })
        const to = it.look ?? m
        view.position.set(cipe.x, cipe.y, cipe.z)
        view.rotation.set(-0.1, Math.atan2(cipe.x - to.x, cipe.z - to.z), 0, 'YXZ')
        view.updateMatrixWorld()
        boss.update(dt, cipe, view)
        actor.update(dt, cipe)
        marks.update(dt)
        if (each?.()) return true
      }
      return false
    },
  }
  return it
}

test('he waits for the toy to wind up, then walks to Cipe and never runs', () => {
  const it = arena(), { m, body, heard } = it, eyes = createEyes(it.layout)
  assert.equal(it.boss.phase, 'fights')
  const start = { x: m.x, z: m.z }
  it.run(spec.stands - 0.2)
  assert.ok(gap(start, m) < 0.05 && !heard.includes('waltz'))
  let last = { x: m.x, z: m.z }, leaps = 0
  it.run(20, () => {
    const step = gap(last, m)
    // Quicker than a walk only while it is dark, or nobody looks.
    if (step > his.speed * dt * 1.6 + 1e-6) {
      leaps++
      assert.ok(body.dark === 1 || (!eyes.framed(it.view, last) && !eyes.framed(it.view, m)), `jumped ${step.toFixed(2)} m at ${it.time.toFixed(1)} s`)
    }
    last = { x: m.x, z: m.z }
    return m.winding > 0
  })
  assert.ok(m.winding > 0, 'he gets to Cipe and raises his arms')
  assert.ok(leaps >= 1 && leaps < 6, `${leaps} times nearer than he should be`)
  assert.ok(heard.includes('waltz') && heard.includes('squeak') && heard.includes('ratchet'))
})

test('a blow lands only where the warning on the ground says', () => {
  for (const [name, blow] of Object.entries(spec.blows)) {
    const it = arena(), { m, cipe, hurts } = it
    it.run(spec.stands + 0.1)
    // Right in front of him, with this blow next.
    Object.assign(m.spec, blow)
    cipe.x = m.x + Math.sin(m.facing) * 1.6
    cipe.z = m.z + Math.cos(m.facing) * 1.6
    assert.equal(m.body.reaches(m, cipe), true, name)
    it.run(4, () => m.impact > 0)
    assert.equal(hurts.length, 1, `${name} hits someone who stands there`)
    assert.ok([spec.blows.sweep.damage, spec.blows.slam.damage].includes(hurts[0]))
  }
  // Someone who walks away in time is not hit by either of them.
  const it = arena(), { m, cipe, hurts } = it
  let blows = 0, was = false
  it.run(40, () => {
    const d = gap(m, cipe), away = m.winding > 0 && m.winding < m.spec.windup - 0.3 // it takes a moment to see it
    const way = away ? 1 : d > 1.7 && !m.winding && !m.impact ? -1 : 0
    const step = way * Math.min(world.sprint * dt, way < 0 ? d - 1.6 : Infinity)
    cipe.x += (cipe.x - m.x) / d * step
    cipe.z += (cipe.z - m.z) / d * step
    if (m.winding > 0 && !was) blows++
    was = m.winding > 0
    return blows > 7
  })
  assert.ok(blows > 7, `${blows} blows`)
  assert.deepEqual(hurts, [], 'there is time to get clear')
})

test('he breaks piece by piece, slips behind Cipe each time and calls the small ones', () => {
  const it = arena(), { m, actor, cipe, horde } = it, { crack } = actor.rig.paint.uniforms
  it.run(spec.stands + 0.2)
  const cracks = [crack.value]
  let slips = 0, most = 0
  while (m.health > his.health * 0.06) {
    const was = { x: m.x, z: m.z }
    it.hit(18)
    it.run(dt * 1.5)
    if (crack.value > cracks.at(-1)) {
      cracks.push(crack.value)
      if (gap(was, m) > 1) {
        slips++
        assert.equal(it.body.dark, 1, 'in the dark')
      }
    }
    it.run(0.3)
    most = Math.max(most, horde.list.length - 1)
  }
  assert.deepEqual(cracks.map(v => +v.toFixed(2)), spec.cracks.slice(0, -1).map(([, to]) => to))
  assert.ok(slips >= 2, `${slips} slips`)
  assert.ok(most >= spec.small, `${most} small ones`)
  assert.ok(!actor.carries && it.heard.includes('pop'), 'his balloon is gone')
  assert.ok(gap(m, cipe) < 40)
})

test('at the end he kneels, nothing kills him but Cipe, and it takes only a moment', () => {
  const it = arena({ nearly: true }), { m, boss, body, horde, cipe, stains, heard } = it
  it.run(spec.stands + 0.2)
  horde.place('runner', { x: m.x + 3, z: m.z + 2 }, cipe)
  assert.equal(it.hit(500), false, 'he does not drop dead')
  assert.equal(boss.phase, 'down')
  assert.equal(it.hit(500), false)
  assert.ok(horde.list.includes(m), 'so the door stays shut')
  it.run(2)
  assert.deepEqual(horde.list, [m], 'the small ones run down with him')
  assert.equal(body.ask, '', 'too far away')
  cipe.x = m.x + Math.sin(m.facing) * 2
  cipe.z = m.z + Math.cos(m.facing) * 2
  it.run(0.1)
  assert.equal(body.ask, 'Finish him')
  body.pressed = true
  const jabs = [], begun = it.time
  assert.ok(it.run(6, () => {
    if (body.jab) jabs.push(body.jab)
    body.jab = 0
    return !body.still
  }))
  assert.ok(it.time - begun < 3, `held for ${(it.time - begun).toFixed(2)} s`)
  assert.deepEqual(jabs, spec.finish.jabs.map(([, side]) => side))
  assert.ok(boss.lost && stains.at(-1) === 1)
  assert.ok(Math.abs(gap(cipe, m) - spec.finish.stand) < 0.1)
  assert.ok(it.run(3, () => boss.phase === 'over'))
  assert.deepEqual(it.felled, [m])
  assert.equal(horde.list.length, 0)
  assert.ok(!boss.tune)
  it.run(spec.finish.tune + 0.3)
  assert.ok(boss.tune && heard.includes('piano'), 'then her tune plays')
  it.run(4)
  const { rest, lump } = boss.lost
  assert.ok(rest && Math.abs(lump.position.y - it.layout.terrain.elevation(lump.position.x, lump.position.z)) < 0.4, 'it comes to rest on the ground')
  assert.ok(body.look === null && body.hands === null && body.round === 0 && body.grab === 0)
  boss.leave()
  it.actor.dispose()
  assert.equal(it.scene.children.length, 0, 'nothing is left behind')
})

test('with less blood his head stays on, and with none there is none', () => {
  for (const level of ['normal', 'off']) {
    const it = arena({ nearly: true, level }), { m, cipe, body, boss } = it
    it.run(spec.stands + 0.2)
    it.hit(500)
    cipe.x = m.x + 1.5
    cipe.z = m.z
    it.run(1)
    body.pressed = true
    assert.ok(it.run(8, () => boss.phase === 'over'), level)
    assert.equal(boss.lost, null)
    const { amount } = bloodSettings.levels[level]
    assert.ok(it.stains.every(to => to <= amount), level)
    if (!amount) assert.ok(it.marks.list.length === 0 && it.actor.rig.paint.uniforms.blood.value === 0)
  }
})

test('if nobody comes to finish him, he falls over by himself', () => {
  const it = arena({ nearly: true }), { m, boss, body } = it
  it.run(spec.stands + 0.2)
  it.hit(500)
  assert.ok(it.run(spec.down.waits + 4, () => boss.phase === 'over'))
  assert.ok(it.time > spec.down.waits)
  assert.ok(!body.still && boss.lost === null)
  assert.deepEqual(it.felled, [m])
})

test('he has turned to face Cipe again soon after he slips behind them', () => {
  const it = arena(), { m, cipe } = it
  it.run(spec.stands + 0.2)
  it.hit(his.health * 0.3)
  it.run(0.5)
  assert.ok(Math.abs(wrap(Math.atan2(cipe.x - m.x, cipe.z - m.z) - m.facing)) < 0.4)
})
