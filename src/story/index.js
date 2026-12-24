import { Vector3 } from 'three'
import { createActor } from '../clown/actor.js'
import { createBunch } from '../clown/bunch.js'
import { createEyes } from '../clown/eyes.js'
import { createHints } from '../clown/hints.js'
import { clown } from '../clown/settings.js'
import { rate, recipes } from '../clown/synth.js'
import { createSpeaker } from '../world/speaker.js'
import { createGuide } from '../guide/index.js'
import { createPlace } from '../guide/place.js'
import { createBody } from '../guide/tour.js'
import { createFlower } from '../models/flower.js'
import { createChapters, starts } from './chapters.js'
import { createProps } from './props.js'
import { pebbleMesh } from './stones.js'

// The story of the Eco map. It is told once, on the first trip there.
export function createStory({ sounds, storage, search }) {
  const guide = createGuide({ sounds, storage, search })
  const query = new URLSearchParams(search)
  const speaker = createSpeaker(sounds, recipes, clown.sounds, { rate })
  const keepsake = createFlower({ toneMapped: false, height: 0.21, daylight: 0.34, bloody: true })
  return {
    waiting: guide.waiting, speaker,
    // Home again: nothing he carries has blood on it.
    wash() { keepsake.stain(0) },
    // Put it in a world. blood is that world's, stain() puts it on his hands,
    // and trip is what the story can ask of the game there. Returns what the
    // game needs of it.
    async join({ built, layout, sounds: soundtrack, pause, blood, stain, trip }) {
      const { scene } = built
      speaker.prepare(pause)
      const body = createBody()
      const place = createPlace(layout)
      const actor = createActor({ scene, ground: layout.terrain.elevation, speaker, seed: layout.seed })
      await pause()
      const eyes = createEyes(layout)
      const props = createProps({ scene, sounds, place, palms: () => visitor.rig.palms, music: soundtrack, speaker, actor, eyes, blood, look: built.look, keepsake, stain })
      props.trip = trip
      props.bunch = createBunch({ scene, ground: layout.terrain.elevation, blood, speaker })
      trip.targets.push(props.bunch)
      const from = query.get('part') in starts ? query.get('part') : null
      const visitor = await guide.join({ scene, layout, sounds: soundtrack, place, body, chapters: createChapters(props), from, at: starts[from]?.her })
      props.her = visitor.rig
      body.hands = starts[from]?.hands ?? null
      const hints = createHints({ actor, eyes, body })
      return {
        body, visitor,
        get touring() { return visitor.touring },
        // Where Cipe begins, if not at the door.
        begin: starts[from]?.him ?? null,
        start: () => visitor.start(),
        // Returns 'end' when her story is over, or 'skip' when he skipped it.
        update(dt, seen) {
          const { cipe, yaw, view } = seen, { tour } = visitor
          props.camera = view
          props.update(dt, cipe)
          const told = visitor.update(dt, seen)
          if (dt > 0) hints.update(dt, { cipe, view, part: tour.part, scene: tour.scene })
          actor.update(dt, cipe)
          speaker.update(cipe, yaw)
          return told
        },
        skip() {
          visitor.skip()
          hints.leave()
          props.calm()
        },
        pause(on) {
          visitor.pause(on)
          speaker.pause(on)
        },
        leave() {
          visitor.leave()
          hints.leave()
          speaker.silence()
          actor.dispose()
          props.dispose()
        },
        actor, hints, speaker,
        get state() { return { ...visitor.state, ask: body.ask, hands: body.hands, hint: hints.state } },
      }
    },
    // What he holds in the world, for his palm and for the first-person view,
    // and where each sits in his fist there.
    held: () => ({
      flower: { object: keepsake.object, offset: new Vector3(-0.022, -0.1, -0.02) },
      stone: { object: pebbleMesh(), offset: new Vector3(-0.045, 0.05, -0.035) },
    }),
  }
}
