import { journey, monsters } from '../config.js'
import { difficulty } from './layout.js'

// A trip ends only after every scheduled creature has spawned and died.
// A failed spawn reserves its place, including the single final boss.
// last goes straight to the boss, for testing.
export function createRun(level = 0, { last = false, guest = null } = {}) {
  const settings = difficulty(level)
  // Keep the last bell and dusk on their usual clock. For a delivery, the
  // truck owns every entrance, so the scheduler has no creatures to place.
  const waves = guest ? [[]] : [...journey.waves, ['boss']]
  let time = 0, wait = last ? 3 : settings.quiet, retry = 0
  let index = last ? waves.length - 1 : 0, sent = 0
  const run = {
    level, settings, phase: 'quiet',
    // More of them come from somewhere else, and this wave waits for them.
    // inside is how many can be seen waiting there.
    hold: false,
    get inside() { return guest?.waiting ?? 0 },
    get objective() { return guest?.objective },
    get time() { return time },
    get wave() { return guest?.lap ?? index + 1 },
    get waveCount() { return guest ? guest.lapCount ?? 1 : journey.waves.length },
    get final() { return !guest && index === journey.waves.length },
    get locked() { return run.phase !== 'clear' },
    get countdown() { return Math.max(0, wait) },
    get pending() { return waves[index].length - sent },
    get ramp() { return Math.min(1, Math.max(0, time - settings.quiet) / monsters.ramp) },
    get speed() { return settings.speed * (1 + monsters.rampSpeed * run.ramp) },
    update(dt, alive, spawn) {
      const events = []
      time += dt
      if (!run.locked || dt <= 0) return events
      wait -= dt
      if (run.phase === 'quiet' || run.phase === 'break') {
        if (wait > 0) return events
        run.phase = run.final ? 'boss' : 'wave'
        events.push(run.phase)
      }

      if (run.pending > 0) {
        if (wait > 0 || alive >= monsters.max) return events
        const spec = monsters.spawn
        const [slow, fast] = spec.every
        const type = waves[index][sent]
        if (spawn(type, retry >= spec.fallback)) {
          sent++
          retry = 0
          wait = (slow + (fast - slow) * run.ramp) * settings.spawn
        } else {
          wait = spec.retry
          retry += wait
        }
      } else if (alive === 0 && !run.hold && !guest?.holds) {
        if (guest || run.final) run.phase = 'clear'
        else {
          index++
          sent = 0
          run.phase = 'break'
          wait = journey.intermission
        }
        events.push(run.phase)
      }
      return events
    },
  }
  return run
}
