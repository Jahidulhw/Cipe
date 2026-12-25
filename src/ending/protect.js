import { MathUtils } from 'three'
import { combat } from '../config.js'
import { distance } from './memories.js'

const reach = 1.5, takes = 2.6 // how near he has to be, and for how long

// At half health he winds the key and comes for her flower, on Cipe's shoulder,
// with both hands. Two punches stop him. Then it glows and weakens him.
export function protectFlower({ actor, speaker, body }) {
  let result = 'waiting', time = 0, winding = 0, startHealth = 0
  const goal = { x: 0, y: 0, z: 0 }
  function end(m, saved) {
    result = saved ? 'saved' : 'missed'
    time = 0
    actor.watch(null)
    actor.state.raise = 0
    m.goal = null
    m.held = saved ? 1.8 : 0.6
    m.cooldown = m.held
    if (saved) {
      // The horde makes this spec private for the boss. The stagger and
      // slower gait last through changes of attack, even after he enrages.
      m.spec.speed *= 0.58
      m.spec.frenzy = 1
      m.health = Math.max(1, m.health - m.maxHealth * 0.16)
      m.pushX = -Math.sin(m.facing) * 8
      m.pushZ = -Math.cos(m.facing) * 8
      actor.rig.startle()
      speaker.play('chip', { at: actor.chest })
    } else {
      actor.state.strike = 1
      speaker.play('thud', { at: goal })
    }
  }
  return {
    get result() { return result },
    get active() { return result === 'protect' },
    // Even a lethal burst has to pass the halfway mark.
    begin(m) { m.healthFloor = m.maxHealth * 0.5 },
    update(dt, m, cipe) {
      time += dt
      Object.assign(goal, { x: cipe.x, y: cipe.y - 0.3, z: cipe.z })
      if (result === 'waiting' && m.health <= m.healthFloor) {
        result = 'protect'
        startHealth = m.health
        time = 0
        Object.assign(m, { healthFloor: null, goal, winding: 0, impact: 0, fixed: false, held: 0.8 })
        actor.watch(() => goal)
        speaker.play('ratchet', { at: actor.chest })
      }
      if (result === 'waiting') return
      if (result === 'protect') {
        const near = distance(m, goal) < reach
        if (near) m.held = 0.25
        winding = Math.max(0, winding + (near ? dt : -dt))
        actor.state.raise = MathUtils.smoothstep(winding, 0, 1.2)
        if (startHealth - m.health >= combat.punch.damage * 2 || m.down) end(m, true)
        else if (winding >= takes) end(m, false)
      }
      if (result === 'protect') {
        body.ask = 'He wants her flower · Hit him twice to stop him'
        body.share = Math.max(0, 1 - winding / takes)
        body.key = ''
      } else if (body.key === '') {
        body.share = null
        body.ask = result === 'saved' ? 'Her light weakens him' : 'Her light fades'
        if (time > 2.2 || m.down) {
          body.ask = ''
          body.key = 'E'
        }
      }
    },
  }
}
