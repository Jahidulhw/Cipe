import { Vector3 } from 'three'
import { arrowTo, createGuideHud } from './hud.js'
import { createPlace } from './place.js'
import { loadGuide } from './rig.js'
import { guide } from './settings.js'
import { createTour } from './tour.js'
import { createVoice } from './voice.js'

const pause = () => new Promise(resolve => setTimeout(resolve, 0))

// The tour guide in the game. She is loaded with the first world that needs
// her, kept for the session, and stands in one world at a time.
export function createGuide({ sounds, storage = null, search = '', settings = guide }) {
  const { tour: spec } = settings
  const again = new URLSearchParams(search).has('tour')
  let seen = false
  try { seen = storage?.getItem(spec.storageKey) === 'seen' } catch { /* storage blocked: show the tour */ }
  function finished() {
    seen = true
    try { storage?.setItem(spec.storageKey, 'seen') } catch { /* see above */ }
  }

  let loading = null, music = null
  function load() {
    loading ??= loadGuide(settings).then(rig => {
      const voice = createVoice({ sounds, settings, duck: (level, ease) => music?.duck?.(level, ease) })
      // Lines asked for before this is through are made on the spot.
      voice.prepare(pause)
      return { rig, voice, hud: createGuideHud(spec) }
    })
    return loading
  }
  // Not her voice: her landing on the path.
  const effects = {
    thump() {
      sounds.tone({ from: 150, to: 58, length: 0.16, peak: 0.24 })
      sounds.hiss({ from: 900, to: 260, length: 0.13, peak: 0.12, q: 0.7 })
    },
  }

  return {
    // Is the tour still to be seen on this map?
    waiting: id => id === spec.map && (again || !seen),
    // Put her in a world, hiding, or at the start of a later part. body is
    // what Cipe does and holds in her scenes. Returns what the game needs.
    async join({ scene, layout, sounds: soundtrack, place = createPlace(layout), body, chapters, from = null, at = null }) {
      const { rig, voice, hud } = await load()
      const tour = createTour({ place: Object.assign(place, effects), voice, settings, eyes: rig.eyes, body, chapters, from })
      if (at) tour.stage.put(...at)
      const lens = new Vector3(), toward = new Vector3()
      const sight = { x: 0, y: 0, z: 0, dx: 0, dy: 0, dz: -1 }
      let started = false, ended = false, held = 0, frames = 0
      music = soundtrack
      scene.add(rig.root)
      rig.root.visible = true
      rig.update(0, tour.her, place.elevation)
      // Drawn once even out of view, so she is ready when she looks out.
      const culled = on => rig.root.traverse(node => { node.frustumCulled = on })
      culled(false)

      return {
        get touring() { return started && !tour.done },
        start() {
          started = true
          hud.show(true)
        },
        // cipe is his head, view the active camera, and skip whether the key
        // is down. Returns 'end' in the frame the tour ends, and 'skip' once
        // he has held the key: then the game fades out and calls skip().
        update(dt, { cipe, yaw, view, skip }) {
          if (dt <= 0 || !started || ended) return null
          if (++frames === 4) culled(true)
          held = skip && !tour.done && tour.scene !== 'turn' ? held + dt : 0
          view.getWorldPosition(lens)
          view.getWorldDirection(toward)
          Object.assign(sight, { x: lens.x, y: lens.y, z: lens.z, dx: toward.x, dy: toward.y, dz: toward.z })
          tour.update(dt, cipe, sight)
          const head = tour.head()
          voice.update(dt, head, cipe, yaw)
          rig.update(dt, tour.her, place.elevation)
          // Never fill the screen with the back of her head.
          rig.root.visible = tour.scene === 'carried' || lens.distanceTo(head) > 0.42

          hud.say(tour.name, voice.caption)
          hud.skipping(tour.done || tour.scene === 'turn' ? null : held / spec.skip.hold)
          hud.point(tour.name, tour.done || ['carried', 'loss', 'gone', 'turn'].includes(tour.scene) || (tour.scene === 'peek' && !voice.caption) ? null : arrowTo(view, head, innerWidth, innerHeight))
          if (tour.done) {
            ended = true
            hud.point('', null)
            finished()
            return 'end'
          }
          return held >= spec.skip.hold ? 'skip' : null
        },
        skip() {
          tour.skip()
          ended = true
          rig.root.visible = false
          hud.say('', null)
          hud.skipping(null)
          hud.point('', null)
          finished()
        },
        pause: on => voice.pause(on),
        leave() {
          voice.stop(0.05)
          hud.show(false)
          hud.say('', null)
          rig.root.removeFromParent()
          music = null
        },
        get state() {
          const { x, z, mood, trip } = tour.her
          return { scene: tour.scene, part: tour.part, done: tour.done, progress: tour.progress, name: tour.name, x, z, mood, trip,
            caption: voice.caption?.says ?? null, humming: voice.humming, mouth: tour.her.open }
        },
        tour, voice, rig,
      }
    },
  }
}
