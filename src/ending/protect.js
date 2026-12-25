import { MathUtils } from 'three'
import { combat } from '../config.js'
import { distance } from './memories.js'

// He winds the key, crosses to her flower and raises both hands. Standing
// guard works even with empty hands. Two punches can also turn him away.
export function protectFlower({ actor, flower, speaker, body }) {
  let result = 'waiting', time = 0, winding = 0, guard = 0, startHealth = 0
  const goal = { ...flower, name: 'Her flower' }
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
      speaker.play('chip', { at: flower })
    } else {
      actor.state.strike = 1
      speaker.play('thud', { at: flower })
    }
  }
  return {
    get result() { return result },
    get active() { return result === 'protect' },
    // Even a lethal burst has to pass the halfway mark.
    begin(m) { m.healthFloor = m.maxHealth * 0.5 },
    update(dt, m, cipe) {
      time += dt
      if (result === 'waiting' && m.health <= m.healthFloor) {
        result = 'protect'
        startHealth = m.health
        time = 0
        Object.assign(m, { healthFloor: null, goal, winding: 0, impact: 0, fixed: false, held: 0.8 })
        actor.watch(() => flower)
        speaker.play('ratchet', { at: actor.chest })
      }
      if (result === 'waiting') return
      if (result === 'protect') {
        guard = distance(cipe, goal) < 1.9 ? guard + dt : 0
        if (distance(m, goal) < 1.1) {
          m.held = 0.25
          winding += dt
          actor.state.raise = MathUtils.smoothstep(winding, 0, 1.2)
        }
        if (guard > 0.5 || startHealth - m.health >= combat.punch.damage * 2 || m.down) end(m, true)
        else if (winding >= 2.6) end(m, false)
      }
      if (result === 'protect') {
        body.ask = 'Protect her flower · Stand beside it or hit him twice'
        body.share = Math.max(0, 1 - winding / 2.6)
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
