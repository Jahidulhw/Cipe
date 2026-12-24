import { Group } from 'three'
import { createActor } from '../clown/actor.js'
import { createBoss } from '../clown/boss.js'
import { clown } from '../clown/settings.js'
import { createEyes } from '../clown/eyes.js'
import { siteOf } from '../story/ending.js'
import { createPlace } from '../guide/place.js'
import { createVoice } from '../guide/voice.js'
import { createBody } from '../guide/tour.js'
import { guide } from '../guide/settings.js'
import { protectFlower } from './protect.js'
import { createBloom } from '../story/bloom.js'
import { createColour, spreadTime } from './colour.js'
import { createFarewell } from './farewell.js'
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

  const voice = createVoice({
    sounds, settings: { ...guide, voice: { ...guide.voice, near: guide.tour.close.far, fade: 0.45 } },
  })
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

  const colour = createColour(built.scene, renderer, bloom.at)
  let phase = 'walk', hud, time = 0
  const farewell = createFarewell({ place, site, body, built, renderer, voice, speaker, change })
  function change(to) {
    phase = to
    time = 0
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

  function afterFight(dt, cipe, view) {
    if (phase === 'won') {
      // Keep the original beat of silence and the full piano after the
      // finisher. Progress even if the browser has no audio device.
      boss.update(dt, cipe, view)
      body.dark = Math.min(1, time / clown.boss.finish.tune * 1.4)
      if (time <= clown.boss.finish.tune) return
      actor.vanish()
      if (boss.lost) boss.lost.lump.visible = false
      bodies.dispose()
      blood?.clear()
      stain(0)
      bay.restore()
      after.light = guide.after.light
      change('colour')
    } else if (phase === 'colour') {
      body.dark = Math.max(0, 1 - time, Math.min(1, time - spreadTime + 1))
      if (time >= spreadTime) farewell.sit(bloom.at)
    } else farewell.update(phase, time, dt, cipe, view, hud, bloom.at)
  }

  return {
    body, bloom, actor, boss, speaker, touring: true, rewards: false,
    preview: bay.preview,
    get encounter() { return { phase: 'boss', final: true, locked: phase === 'fight' } },
    start() {
      entered()
      garden.visible = true
      // The entrance disappears behind him. No invisible posts left there.
      layout.seal(false)
      for (const box of layout.boxes.filter(b => b.kind === 'door')) layout.boxes.splice(layout.boxes.indexOf(box), 1)
      hud = createVisitHud()
      change('walk')
      return true
    },
    update(dt, { cipe, yaw, view }) {
      if (dt <= 0) return
      time += dt
      if (phase === 'walk') walk(dt, cipe, yaw, view)
      else if (phase === 'fight') {
        defense.update(dt, boss.monster, cipe)
        hud.update(view, defense.active ? memories.next : null)
        if (defense.result === 'saved') after.light = 1
        if (defense.result === 'missed') after.light = 0.08
        boss.update(dt, cipe, view)
        if (boss.phase === 'over') {
          Object.assign(body, { armed: false, still: true, ask: '', share: null })
          hud.update(view)
          change('won')
        }
      } else afterFight(dt, cipe, view)
      if (phase === 'black') return
      actor.update(dt, cipe)
      bloom.update(dt, cipe, yaw)
      speaker.update(cipe, yaw)
    },
    draw(view) {
      if (phase !== 'colour') return farewell.draw(phase, time, view.aspect, bloom.at)
      colour.draw(time, view.aspect)
      return true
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
      colour.dispose()
    },
    get state() { return { phase, time, protection: defense.result, boss: boss.phase, door: phase === 'door' ? farewell.door : null, next: memories.next.name, line: voice.caption?.id } },
  }
}
