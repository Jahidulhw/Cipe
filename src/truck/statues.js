import { MathUtils } from 'three'
import { clownHunt as h } from '../config.js'
import { navigation } from '../world/monsters.js'
import { collide, nextStep, segmentClear } from '../world/space.js'
import { truck } from './settings.js'
import { sites } from './sites.js'

const s = h.statues
const distance = (a, b) => Math.hypot(a.x - b.x, a.z - b.z)

// Jitter within four separate windows so no two silences can merge.
export function stops(random) {
  const span = (h.duration - s.tail - s.silence - s.lead - 2 * s.jitter) / (s.stops - 1)
  return Array.from({ length: s.stops }, (_, i) => s.lead + span * i + random() * 2 * s.jitter)
}

export function createStatues({ layout, bodies, speaker, trip, random }) {
  const actors = []
  let time, times, silent, rushed, burst, song, nav, struck
  const { boxes, half, terrain } = layout
  const music = () => speaker.play('tune', { loop: true })

  function start(cipe) {
    time = burst = 0
    silent = false
    times = stops(random)
    song = music()
    bodies.restock()
    const points = sites(layout, cipe, s.types.length, s.range, random)
    for (const [i, type] of s.types.entries()) {
      const { x, z } = points[i]
      const away = Math.atan2(x - cipe.x, z - cipe.z)
      actors.push({ x, z, y: terrain.elevation(x, z), spec: truck.monsters[type], body: bodies(type),
        age: 0, stride: 0, impact: 0, flash: 0, facing: away, away })
    }
  }

  function advance(m, cipe, dt) {
    const r = m.spec.radius
    let target = cipe
    if (!segmentClear(boxes, m.x, m.z, cipe.x, cipe.z, r)) {
      nav ??= navigation(layout, boxes, truck.monsters.jack.radius)
      target = nextStep(nav.grid, nav.route(cipe, time), m.x, m.z) ?? cipe
    }
    const step = Math.min(1, s.rush * dt / (distance(target, m) || 1))
    m.x += (target.x - m.x) * step
    m.z += (target.z - m.z) * step
    collide(m, r, boxes, half)
    terrain.limit(m, r)
    m.y = terrain.elevation(m.x, m.z)
    m.stride += s.rush * dt * 2 * Math.PI / m.spec.stride
    if (!struck && distance(m, cipe) <= s.touch && segmentClear(boxes, m.x, m.z, cipe.x, cipe.z)) {
      struck = true
      trip.hurt?.(s.damage, m)
    }
  }

  function update(dt, { cipe, pace, airborne }) {
    time += dt
    const stop = times.find(at => time >= at && time < at + s.silence)
    if (silent !== (stop !== undefined)) {
      silent = !silent
      if (silent) {
        song?.stop()
        rushed = struck = false
      } else song = music()
    }
    if (silent && !rushed && time - stop >= s.react && (pace > h.moving || airborne)) {
      rushed = true
      burst = s.burst
      speaker.play('whoosh')
    }
    for (const m of actors) {
      const target = silent || burst > 0 ? Math.atan2(cipe.x - m.x, cipe.z - m.z) : m.away
      const delta = target - m.facing
      m.facing += Math.atan2(Math.sin(delta), Math.cos(delta)) * Math.min(1, dt * s.turn)
      if (burst > 0) advance(m, cipe, Math.min(dt, burst))
      m.walk = burst > 0 ? s.stride : 0
      m.age += dt
      m.body.sync(m)
      m.body.fade(MathUtils.smoothstep(Math.min(time, h.duration - time), 0, h.transition.toyFade))
    }
    burst = Math.max(0, burst - dt)
  }

  function stop() {
    song?.stop()
    for (const m of actors) m.body.remove(m)
    actors.length = 0
  }
  return { start, update, stop, actors, get silent() { return silent } }
}
