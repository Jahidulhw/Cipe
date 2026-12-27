import { Vector3 } from 'three'
import { bay, keepsake as carried } from '../config.js'
import { createActor } from '../clown/actor.js'
import { createBoss } from '../clown/boss.js'
import { createBunch } from '../clown/bunch.js'
import { createEyes } from '../clown/eyes.js'
import { createHints } from '../clown/hints.js'
import { clown } from '../clown/settings.js'
import { rate, recipes } from '../clown/synth.js'
import { createSpeaker } from '../world/speaker.js'
import { createGuide } from '../guide/index.js'
import { createPlace } from '../guide/place.js'
import { guide as settings } from '../guide/settings.js'
import { createBody } from '../guide/tour.js'
import { createFlower } from '../models/flower.js'
import { createBloom } from './bloom.js'
import { createChapters, starts } from './chapters.js'
import { createCloseUp, createScare } from './scare.js'
import { createProps } from './props.js'
import { pebbleMesh } from './stones.js'

// The story of the Eco map. It is told once in a save, on the first trip
// there. After that there is only what it left behind.
export function createStory({ sounds, save, search = '' }) {
  const guide = createGuide({ sounds })
  const query = new URLSearchParams(search)
  const speaker = createSpeaker(sounds, recipes, clown.sounds, { rate })
  const { glow, hold, height, daylight } = carried
  const keepsake = createFlower({ toneMapped: false, height, daylight, bloody: true })
  let again = query.has('tour') // once more, whatever the save says
  let from = save.escape ? 'turn' : query.get('part') // and from this part on
  let later = null // or a later trip, whatever the save says: all of it, or its last fight
  let ending = null // or a part of the last visit
  const here = id => id === settings.tour.map
  const waiting = id => here(id) && !later && (again || save.chapter === 'tour' || save.chapter === 'finale')
  function finished() {
    again = false
    from = null
    if (!save.escape) save.escapeAt('rain')
  }

  // Her story, from the door or from a later part.
  async function tell({ built, renderer, layout, sounds: soundtrack, pause, blood, stain, trip }) {
    const { scene } = built
    const body = createBody()
    const place = createPlace(layout)
    const actor = createActor({ scene, ground: layout.terrain.elevation, speaker, seed: layout.seed })
    await pause()
    const eyes = createEyes(layout)
    const props = createProps({ scene, sounds, place, palms: () => visitor.rig.palms, music: soundtrack, speaker, actor, eyes, blood, look: built.look, keepsake, stain })
    props.trip = trip
    // Rebuild the chase without playing the loss, the pop or a second
    // headline. A reload before the rain still gets the warning.
    if (save.escape) props.resume = save.escape === 'rain' ? 0 : bay.corruption.rain[1]
    props.bunch = createBunch({ scene, ground: layout.terrain.elevation, blood, speaker })
    trip.targets.push(props.bunch)
    const start = starts[from]
    const visitor = await guide.join({ scene, layout, sounds: soundtrack, place, body, chapters: createChapters(props), from: start ? from : null, at: start?.her })
    props.her = visitor.rig
    body.hands = start?.hands ?? null
    const hints = createHints({ actor, eyes, body })
    const scare = createScare(() => {
      save.escapeAt('scared')
      speaker.play('scream')
    }, save.escape === 'scared')
    const closeUp = renderer && createCloseUp(actor.rig, renderer)
    let over = false
    return {
      body, visitor, scare,
      drawScare(aspect) { if (scare.active) closeUp(scare.progress, aspect) },
      get touring() { return visitor.touring },
      // The day has broken, so she is gone: from here on it has been told.
      get over() { return over },
      // He has her flower on him once he has picked it up again.
      get carries() { return (over && !props.flower.lies) },
      get glow() { return over || visitor.tour.scene === 'gone' ? glow.dim : glow.given },
      // Where Cipe begins, if not at the door, and where she is from there.
      begin: start ? { at: start.him, her: start.her } : null,
      start() {
        visitor.start()
        return true
      },
      // Returns 'end' when her story is over.
      update(dt, seen) {
        const { cipe, yaw, view } = seen, { tour } = visitor
        props.camera = view
        props.update(dt, cipe)
        const told = visitor.update(dt, seen)
        if (!over && tour.scene === 'turn') {
          over = true
          finished()
          if (props.resume) built.look.uniforms.elapsed.value = props.resume
        }
        if (over && save.escape === 'rain' && built.look.uniforms.elapsed.value >= bay.corruption.rain[0]) save.escapeAt('run')
        if (dt > 0) hints.update(dt, { cipe, view, part: tour.part, scene: tour.scene })
        actor.update(dt, cipe)
        speaker.update(cipe, yaw)
        return told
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
  }

  // Later on. Once he has planted her flower it stays there, and hums. The
  // clown is the last to come, and this time Cipe can do something about it.
  async function visit({ built, layout, sounds: soundtrack, pause, blood, stain, trip, bodies }) {
    const { scene } = built, place = createPlace(layout), body = createBody()
    const last = ['boss', 'finish'].includes(later), { him: at, her } = starts[last ? 'boss' : 'later']
    const actor = createActor({ scene, ground: layout.terrain.elevation, speaker, seed: layout.seed })
    await pause()
    const boss = createBoss({ scene, actor, eyes: createEyes(layout), layout, blood, speaker, sounds, music: soundtrack, trip, body, stain, nearly: later === 'finish' })
    bodies.boss = boss.arrive
    const bloom = save.planted ? createBloom({ scene, place, sounds, music: soundtrack }) : null
    await bloom?.prepare(pause)
    bloom?.begin()
    return {
      body, last, touring: false, over: false,
      begin: later ? { at, her } : null,
      start() {
        later = null
        return false
      },
      update(dt, { cipe, yaw, view }) {
        boss.update(dt, cipe, view)
        actor.update(dt, cipe)
        if (bloom) {
          bloom.hush = boss.tune
          bloom.update(dt, cipe, yaw)
        }
        speaker.update(cipe, yaw)
        return null
      },
      pause(on) {
        bloom?.pause(on)
        speaker.pause(on)
      },
      leave() {
        boss.leave()
        bloom?.leave()
        speaker.silence()
        actor.dispose()
      },
      actor, bloom, boss, speaker, state: null,
    }
  }

  return {
    waiting, speaker, keepsake,
    // For testing: what the next trip there is. A part of her story, 'start'
    // for all of it, 'later' for a trip after it, 'boss' or 'finish' for the
    // end of that one, 'grab' or 'plant' for a part of the last visit, or null
    // for what is due.
    next(part) {
      later = ['later', 'boss', 'finish'].includes(part) ? part : null
      ending = ['grab', 'plant'].includes(part) ? part : null
      again = Boolean(part) && !later && !ending
      from = again && part in starts ? part : null
    },
    // Home again: nothing he carries has blood on it.
    wash() { keepsake.stain(0) },
    // Put it in a world: the map, what was built of it, its blood, and trip,
    // what the story can ask of the game there. stain() puts blood on his
    // hands. Returns what the game needs of it, or null on another map.
    async join(world) {
      if (!here(world.map.id)) return null
      speaker.prepare(world.pause)
      if (save.chapter === 'finale' && !again && !later) {
        const { createFinalVisit } = await import('../ending/index.js')
        return createFinalVisit(world, { sounds, speaker, keepsake, from: ending, started() { ending = null } })
      }
      return waiting(world.map.id) ? tell(world) : visit(world)
    },
    // What he holds in the world, for his palm and for the first-person view,
    // and where each sits in his fist there.
    held: () => ({
      flower: { object: keepsake.object, offset: new Vector3(...hold) },
      stone: { object: pebbleMesh(), offset: new Vector3(-0.045, 0.05, -0.035) },
    }),
  }
}
