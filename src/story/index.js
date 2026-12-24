import { Vector3 } from 'three'
import { createActor } from '../clown/actor.js'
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
  return {
    waiting: guide.waiting,
    // Put it in a world. Returns what the game needs of it there.
    async join({ built, layout, sounds: soundtrack, pause }) {
      const { scene } = built
      speaker.prepare(pause)
      const body = createBody()
      const place = createPlace(layout)
      const actor = createActor({ scene, ground: layout.terrain.elevation, speaker, seed: layout.seed })
      await pause()
      const props = createProps({ scene, sounds, place, palms: () => visitor.rig.palms, music: soundtrack, speaker, actor })
      const from = query.get('part') in starts ? query.get('part') : null
      const visitor = await guide.join({ scene, layout, sounds: soundtrack, place, body, chapters: createChapters(props), from, at: starts[from]?.her })
      body.hands = starts[from]?.hands ?? null
      const hints = createHints({ actor, eyes: createEyes(layout), body })
      return {
        body, visitor,
        get touring() { return visitor.touring },
        // Where Cipe begins, if not at the door.
        begin: starts[from]?.him ?? null,
        start: () => visitor.start(),
        // Returns 'end' when her story is over, or 'skip' when he skipped it.
        update(dt, seen) {
          const { cipe, yaw, view } = seen, { tour } = visitor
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
      flower: { object: createFlower({ toneMapped: false, height: 0.21, daylight: 0.34 }).object, offset: new Vector3(-0.022, -0.1, -0.02) },
      stone: { object: pebbleMesh(), offset: new Vector3(-0.045, 0.05, -0.035) },
    }),
  }
}
