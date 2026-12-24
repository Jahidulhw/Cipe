import { clown } from './settings.js'

// The three times he is seen far away during the tour: on a hill, behind a
// window and across the water. He only comes and goes while nobody is looking,
// and nobody says a word about it.
export function createHints({ actor, eyes, body, settings = clown.hints }) {
  // When each may begin, and when it is too late for it.
  const plan = [
    { name: 'hill', begins: s => (s.part === 'stones' && s.scene === 'stones') || (s.part === 'bench' && s.cipe.x < -1), over: s => s.part === 'bench' && s.cipe.x > 7 },
    { name: 'window', begins: s => s.part === 'bench' && s.scene === 'walk' && s.cipe.x > 7, over: s => s.part === 'bench' && (s.scene !== 'walk' || s.cipe.x > 32) },
    { name: 'water', begins: s => s.part === 'bench' && ['bench', 'asleep'].includes(s.scene), over: () => false },
  ]
  const passed = s => !['meet', 'globe', 'ledge', 'stones', 'bench'].includes(s.part)
  const log = []
  let n = 0, now = null, blink = null

  // The first of its places nothing hides from here.
  const placeFor = ({ places }, from) => places.find(([x, z]) => !eyes.covered(from, { x, z })) ?? places[0]
  function end() {
    log.push({ name: now.name, seen: now.seen })
    actor.vanish()
    now = null
    n++
  }

  return {
    get state() { return { at: now?.name ?? null, seen: now?.seen ?? 0, waving: actor.state.wave, log } },
    // cipe is his head, view the camera, and part and scene where the tour is.
    update(dt, s) {
      if (blink !== null) {
        blink += dt / settings.blink
        body.dark = Math.max(0, 1 - Math.abs(blink - 1))
        if (blink >= 1 && now) end()
        if (blink >= 2) {
          blink = null
          body.dark = 0
        }
      }
      if (now) {
        const { spot } = now, framed = eyes.framed(s.view, spot)
        const looking = framed && eyes.aside(s.view, spot) < settings.noticed && !eyes.covered(s.view.position, spot)
        if (looking) now.seen += dt
        now.away = framed ? 0 : now.away + dt
        // A slow wave, once he is looked at.
        if (now.seen > settings.moment) actor.state.wave = 1
        if (now.away > settings.away && (now.seen > settings.seen || now.over(s) || passed(s))) end()
        else if (blink === null && Math.hypot(s.cipe.x - spot.x, s.cipe.z - spot.z) < settings[now.name].near) blink = 0
        return
      }
      const next = plan[n]
      if (!next) return
      if (next.over(s) || passed(s)) {
        log.push({ name: next.name, seen: 0 })
        n++
        return
      }
      if (!next.begins(s)) return
      const [x, z] = placeFor(settings[next.name], { x: s.cipe.x, y: s.cipe.y, z: s.cipe.z }), spot = { x, z }
      // Only while the place is out of the picture, or something hides it.
      if (eyes.framed(s.view, spot, 2.9, 0.12) && !eyes.covered(s.view.position, spot, 4.4, 1)) return
      now = { ...next, spot, seen: 0, away: 0 }
      actor.appear(x, z, Math.atan2(s.cipe.x - x, s.cipe.z - z), { size: settings[next.name].size })
    },
    leave() {
      if (now) actor.vanish()
      now = null
      n = plan.length
      body.dark = 0
      blink = null
    },
  }
}
