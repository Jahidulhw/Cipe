import { Group } from 'three'
import { createActor } from '../clown/actor.js'
import { createBoss } from '../clown/boss.js'
import { createEyes } from '../clown/eyes.js'
import { siteOf } from '../story/ending.js'
import { createPlace } from '../guide/place.js'
import { createVoice } from '../guide/voice.js'
import { createBody } from '../guide/tour.js'
import { guide } from '../guide/settings.js'
import { protectFlower } from './protect.js'
import { createBloom } from '../story/bloom.js'
import { breakBay } from './bay.js'
import { createMemories, distance, tracePath } from './memories.js'
import { createVisitHud } from './hud.js'
import './visit.css'

// A separate visit to the same Eco. It owns the encounter clock from the
// threshold onwards, even if the original tour hasn't been played yet.
export async function createFinalVisit(world, { sounds, speaker, entered }) {
  const { built, layout, renderer, sounds: music, blood, trip, bodies, stain } = world
  const place = createPlace(layout)
  const body = createBody()
  body.armed = false
  const garden = new Group()
  built.scene.add(garden)
  const after = { ...guide.after }
  const bloom = createBloom({ scene: garden, place, sounds, settings: { ...guide, after } })
  bloom.hush = true
  bloom.begin()
  const bay = breakBay(built, renderer, garden)
  music.hush()
  built.loot.length = 0
  built.takeFigure()

  const voice = createVoice({ sounds })
  const memories = createMemories(place, voice)
  const trace = tracePath(built.scene, place)
  await memories.prepare(world.pause)

  // He's in the grass before Cipe gets there. The horde takes charge of
  // this same actor only when the walk ends, so he can't stalk the tour.
  const site = siteOf(place), waiting = site.at(0.4)
  const actor = createActor({ scene: built.scene, ground: place.elevation, speaker, seed: layout.seed })
  actor.appear(waiting.x, waiting.z, site.yaw, { hunch: 0.3 })
  actor.watch(() => bloom.at)
  const boss = createBoss({
    scene: built.scene, actor, eyes: createEyes(layout), layout, blood,
    speaker, sounds, music, trip, body, stain,
  })
  bodies.boss = boss.arrive
  const defense = protectFlower({ actor, flower: bloom.at, speaker, body })

  let phase = 'walk', hud
  function change(to) {
    phase = to
    document.body.dataset.ending = to
  }
  function walk(dt, cipe, yaw, view) {
    trace.update(dt)
    memories.update(dt, cipe, yaw)
    hud.update(view, memories.next, voice.caption)
    if (!memories.ready || distance(cipe, bloom.at) > 8) return
    trace.hide()
    voice.stop()
    hud.update(view)
    body.armed = true
    defense.begin(trip.place('boss', waiting))
    change('fight')
  }

  return {
    body, bloom, actor, boss, speaker, touring: true, rewards: false,
    get encounter() { return { phase: 'boss', final: true, locked: phase === 'fight' } },
    start() {
      entered()
      hud = createVisitHud()
      change('walk')
      return true
    },
    update(dt, { cipe, yaw, view }) {
      if (dt <= 0) return
      if (phase === 'walk') walk(dt, cipe, yaw, view)
      else {
        if (phase === 'fight') {
          defense.update(dt, boss.monster, cipe)
          hud.update(view, defense.active ? memories.next : null)
          if (defense.result === 'saved') after.light = 1
          if (defense.result === 'missed') after.light = 0.08
        }
        boss.update(dt, cipe, view)
        if (phase === 'fight' && boss.phase === 'over') {
          body.armed = false
          change('won')
        }
      }
      actor.update(dt, cipe)
      bloom.update(dt, cipe, yaw)
      speaker.update(cipe, yaw)
    },
    pause(on) {
      voice.pause(on)
      speaker.pause(on)
      bloom.pause(on)
    },
    leave() {
      delete document.body.dataset.ending
      hud?.dispose()
      trace.dispose()
      voice.stop()
      boss.leave()
      actor.dispose()
      speaker.silence()
      bloom.leave()
      bay.dispose()
    },
    get state() { return { phase, protection: defense.result, boss: boss.phase, next: memories.next.name, line: voice.caption?.id } },
  }
}
