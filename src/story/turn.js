import { MathUtils } from 'three'
import { alongTheWay } from '../clown/bunch.js'
import { clown } from '../clown/settings.js'
import { clownBody, createStalker } from '../clown/stalker.js'
import { hangBalloon, restOf, siteOf } from './ending.js'

const { lerp, smoothstep } = MathUtils
const { hypot, max, min } = Math

// The day breaks, and Cipe has to run home. The last of her chapters: it goes
// on until he is through the door, or falls.
export function createTurn(props) {
  return {
    *turn(stage) {
      const { her, him, body, place, wait, random } = stage, spec = clown.turn
      const { actor, blood, trip, bunch } = props
      const site = siteOf(place), { at, yaw } = site, floor = place.elevation(place.loss.x, place.loss.z)
      const rest = restOf(site, floor), sound = (...what) => props.sounds3d?.play(...what)
      // Started here, everything before it has already happened.
      if (stage.scene !== 'gone') {
        Object.assign(her, { limp: 1 })
        stage.be({ mood: 'calm', facing: null, focus: null })
        props.hush()
        props.fade(1)
        props.gloom(1)
        props.wound(at)
        props.after(at)
        hangBalloon(actor, site, floor)
        body.put = { ...at(-0.44), look: { ...at(5, 1), y: floor + 1.4 }, low: 1 }
        Object.assign(body, { kneel: { ...at(-0.44), yaw }, hands: 'her', still: true })
        props.held = 1
        stage.scene = 'gone'
      }
      let held = props.held ?? 0
      stage.pin = () => rest.pin(held)
      let from
      if (props.resume !== undefined) {
        from = actor.burst()
        held = 0
        body.put = { ...at(-.44), look: { ...trip.door, y: floor } }
      } else {
        yield* wait(spec.still)
        // His balloon creaks, and pops. That breaks the world.
        sound('rubber', { at: actor.balloon.position })
        const { x, y, z } = actor.balloon.position
        const stare = { x, y, z, ease: 3.4 }
        for (let t = 0; t < spec.creaks; t += stage.dt) {
          body.look = stare
          yield
        }
        from = actor.burst()
        sound('pop', { at: from })
        sound('crack')
        blood.burst?.(from, { size: 1.15, count: 170 })
      }
      const toward = from.clone().sub(him).normalize()
      toward.y = max(0.22, toward.y + 0.16)
      trip.turn({ source: from, crack: toward.normalize() })
      // It rains for a little while.
      let rain = !props.resume && sound('patter', { loop: true, rise: 1.4, delay: 1.2 })

      // He is there while the picture is torn, bloody up to his smile.
      let t = props.resume ?? 0, stalker = null, waltz = null, piano = null, open = false, up = false, next = spec.small.first, mix = 0
      // The small ones come out from behind something beside his way home, or
      // up out of the grass in front of him. A few come after him.
      const more = () => {
        const type = random() < spec.small.stout ? 'brute' : 'runner', { share, metres, aside, door } = spec.small.ahead
        let seen = null
        for (let i = 0; i < 8 && random() < share; i++) {
          const [spot] = alongTheWay(trip.layout, him, [lerp(...metres, random())], lerp(...aside, random()) * (random() < 0.5 ? -1 : 1))
          if (!spot) break
          const p = { x: spot[0], z: spot[1] }
          if (hypot(p.x - trip.door.x, p.z - trip.door.z) < door || hypot(p.x - him.x, p.z - him.z) < metres[0] * 0.8) continue
          if (!props.eyes.framed(props.camera, p, 1.5) || props.eyes.covered(him, p, 1.5)) return trip.place(type, p)
          seen ??= p
        }
        return seen ? trip.place(type, seen) : trip.spawn(type)
      }
      const flowing = () => {
        t += stage.dt
        if (t > spec.look) body.look = null
        if (!stalker && t > spec.appears) {
          const spot = at(...spec.from)
          actor.rig.paint.uniforms.blood.value = 1.15
          const m = trip.place('stalker', spot, clownBody({ actor }))
          m.held = spec.stands
          actor.appear(spot.x, spot.z, m.facing, { loud: 1, look: actor.state.look })
          stalker = createStalker({ m, actor, eyes: props.eyes, layout: trip.layout, blood, random })
          waltz = sound('waltz', { at: actor.chest, loop: true, rise: 0.8 })
        }
        // He lays her down and gets up.
        if (t > spec.rises) held = max(0, held - stage.dt / spec.down)
        if (!up && t > spec.rises) {
          up = true
          body.kneel = null
          Object.assign(body, { hands: 'flower', low: 0 })
          props.flower.show(false)
        }
        if (body.still && t > spec.rises + spec.down) body.still = false
        if (!open && t > spec.opens) {
          open = true
          trip.open()
          bunch?.tie(alongTheWay(trip.layout, him, spec.balloons.along, spec.balloons.aside))
        }
        if (!body.armed && t > spec.calm) Object.assign(body, { armed: true, hands: null })
      }
      stage.scene = 'turn'
      while (true) {
        flowing()
        if (rain && t > spec.rains) {
          rain.stop(2.4)
          rain = null
        }
        // Her tune comes in as he runs, and his waltz never quite goes away.
        const { near, far, after, rise } = spec.music
        if (!piano && t > after) piano = sound('piano', { loop: true, rise, volume: spec.music.piano[0] })
        if ((mix -= stage.dt) < 0) {
          mix = 0.4
          const home = 1 - smoothstep(hypot(him.x - trip.door.x, him.z - trip.door.z), near, far)
          if (t > after + rise) piano?.to(lerp(...spec.music.piano, home), 0.8)
          waltz?.to(lerp(...spec.music.waltz, min(1, max(0, (t - after) / rise))), 0.8)
        }
        stalker?.update(stage.dt, { cipe: him, view: props.camera, home: trip.door })
        if ((next -= stage.dt) < 0) {
          next = trip.alive < spec.small.most && more() ? lerp(...spec.small.every, random()) : 0.4
        }
        yield
      }
    },
  }
}
