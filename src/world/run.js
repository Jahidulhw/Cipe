import { journey, monsters } from '../config.js'
import { difficulty } from './layout.js'

// The clock of one trip through a door: quiet, then the hunt while the
// door closes, then closed. Also when the next monster may appear.
export function createRun(level = 0) {
  const settings = difficulty(level)
  let time = 0
  let spawnIn = monsters.spawn.first
  const run = {
    level, settings,
    phase: 'quiet',
    get time() { return time },
    // Seconds since the monsters appeared.
    get hunt() { return Math.max(0, time - settings.quiet) },
    get quietLeft() { return Math.max(0, settings.quiet - time) },
    get doorLeft() { return Math.max(0, journey.closing - run.hunt) },
    // 0 at the start of the hunt, 1 once the monsters are at full speed.
    get ramp() { return Math.min(1, run.hunt / monsters.ramp) },
    get speed() { return settings.speed * (1 + monsters.rampSpeed * run.ramp) },
    get spawnEvery() {
      const [start, end] = monsters.spawn.every
      return (start + (end - start) * run.ramp) * settings.spawn
    },
    // Advance the clock. Returns the events that happened: 'hunt' when the
    // monsters appear, 'closed' when the door shuts, and 'spawn' when one
    // more monster may appear (alive is how many there are now).
    update(dt, alive = 0) {
      const events = []
      if (run.phase === 'closed') return events
      time += dt
      if (run.phase === 'quiet' && time >= settings.quiet) {
        run.phase = 'hunt'
        events.push('hunt')
      }
      if (run.phase === 'hunt') {
        if (run.doorLeft <= 0) {
          run.phase = 'closed'
          events.push('closed')
          return events
        }
        // Only the part of this step after the quiet time counts, and a
        // long step never builds up a burst of monsters.
        spawnIn -= Math.min(dt, run.hunt)
        if (spawnIn <= 0) {
          if (alive < monsters.max) events.push('spawn')
          spawnIn = Math.max(spawnIn + run.spawnEvery, run.spawnEvery * 0.5)
        }
      }
      return events
    },
  }
  return run
}
