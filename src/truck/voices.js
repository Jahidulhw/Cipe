import { MathUtils } from 'three'
import { clownHunt as h, combat, player } from '../config.js'
import { guide } from '../guide/settings.js'
import { createVoice } from '../guide/voice.js'
import { createLight } from '../story/light.js'
import { navigation } from '../world/monsters.js'
import { segmentClear } from '../world/space.js'
import { sites } from './sites.js'

const v = h.voices
const gap = (a, b) => Math.hypot(a.x - b.x, a.z - b.z)

export function flowerPower(cipe, yaw, pip, decoy) {
  const alignment = p => ((cipe.x - p.x) * Math.sin(yaw) + (cipe.z - p.z) * Math.cos(yaw)) / (gap(cipe, p) || 1)
  const lobe = point => Math.max(0, alignment(point)) ** v.focus
  const difference = lobe(pip) - lobe(decoy)
  return MathUtils.lerp(v.rest, difference > 0 ? v.bright : v.dim, Math.min(1, Math.abs(difference)))
}

export function createVoices({ layout, look, scene, trip, hunt, sounds, random }) {
  const settings = { ...guide, voice: { ...guide.voice, ...v.voice }, lines: {}, sounds: {} }
  const real = createVoice({ sounds, settings })
  const fake = createVoice({ sounds, settings, load: async () => real.clip('hum') })
  const light = createLight({ scene })
  let pip, decoy, elapsed, result, glow, found

  async function prepare(pause) {
    await real.prepare(pause, ['hum'])
    await fake.prepare(pause, ['hum'])
  }

  function start(cipe) {
    // Use the player's component with the actual doorposts and seal in place.
    const nav = navigation(layout, layout.boxes, player.radius)
    const reach = nav.route(cipe, 0)
    const points = sites({ ...layout, grid: nav.grid, reach }, cipe, 2, v.range, random)
    for (const p of points) p.y = layout.terrain.elevation(p.x, p.z) + v.height
    ;[pip, decoy] = random() < .5 ? points : points.reverse()
    elapsed = 0
    result = null
    glow = v.rest
    real.hum(true)
  }

  function update(dt, { cipe, yaw }) {
    elapsed += dt
    hunt.tickScare(dt)
    if (!result) {
      fake.hum(elapsed >= v.echo)
      real.update(dt, pip, cipe, yaw)
      fake.update(dt, decoy, cipe, yaw)
      glow = flowerPower(cipe, yaw, pip, decoy)
      const nearest = gap(pip, cipe) < gap(decoy, cipe) ? pip : decoy
      if (gap(nearest, cipe) <= v.reach && segmentClear(layout.boxes, cipe.x, cipe.z, nearest.x, nearest.z)) {
        real.stop()
        fake.stop()
        found = elapsed
        result = nearest === pip ? 'pip' : 'clown'
        if (result === 'pip') trip.heal(combat.health)
        else hunt.catchPlayer()
      }
    }
    if (result) {
      const left = 1 - MathUtils.smoothstep(elapsed - found, 0, v.glimpse)
      glow = MathUtils.lerp(v.rest, result === 'pip' ? v.bright : v.dim, left)
      if (result === 'pip') light.update(dt, left, pip)
    }
    look.flower?.(cipe, yaw, glow)
  }

  function stop() {
    real.stop()
    fake.stop()
    light.out()
    look.flower?.(null, 0, 0)
  }

  return {
    prepare, start, update, stop, light,
    get pip() { return pip }, get decoy() { return decoy },
    get result() { return result }, get glow() { return glow },
    pause(on) { real.pause(on); fake.pause(on) },
    dispose() { stop(); light.dispose() },
  }
}
