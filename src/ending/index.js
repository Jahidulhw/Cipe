import { memoryScore } from './score.js'
import { Group, ReplaceStencilOp } from 'three'
import { createActor } from '../clown/actor.js'
import { keepsake as carried } from '../config.js'
import { createBoss } from '../clown/boss.js'
import { clown } from '../clown/settings.js'
import { createEyes } from '../clown/eyes.js'
import { siteOf } from '../story/ending.js'
import { createPlace } from '../guide/place.js'
import { createVoice } from '../guide/voice.js'
import { createBody } from '../guide/tour.js'
import { guide } from '../guide/settings.js'
import { createPlanting } from './plant.js'
import { protectFlower } from './protect.js'
import { starts } from '../story/chapters.js'
import { createBloom } from '../story/bloom.js'
import { createColour, spreadTime } from './colour.js'
import { createFarewell } from './farewell.js'
import { breakBay } from './bay.js'
import { createMemories, distance, tracePath } from './memories.js'
import { createVisitHud } from './hud.js'

const settles = 3 // seconds on his knees beside it before the colour spreads

// The visit after the truck owns the encounter clock from the threshold.
// keepsake is the flower on him, which he brings back to her. from is a part to
// begin at, for testing: 'grab' or 'plant'.
export async function createFinalVisit(world, { sounds, speaker, keepsake, from = null, started = () => {} }) {
  const { built, layout, renderer, sounds: music, blood, trip, bodies, stain } = world
  const place = createPlace(layout)
  const body = createBody()
  body.armed = false
  const garden = new Group()
  built.scene.add(garden)
  const bloom = createBloom({ scene: garden, place, sounds })
  bloom.hush = true
  const bay = breakBay(built, renderer, garden)
  music.hush()
  const score = memoryScore()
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
    speaker, sounds, music, trip, body, stain, quiet: true,
  })
  bodies.boss = boss.arrive
  const defense = protectFlower({ actor, speaker, body })
  const planting = createPlanting({ site, body, spot: { ...place.loss, y: place.elevation(place.loss.x, place.loss.z) } })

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
    if (!from && (!memories.ready || distance(cipe, bloom.at) > 8)) return
    trace.hide()
    voice.stop()
    hud.update(view)
    if (from === 'plant') {
      actor.vanish()
      return change('plant')
    }
    body.armed = true
    const monster = trip.place('boss', waiting)
    if (from) monster.health = monster.maxHealth * 0.51
    defense.begin(monster)
    change('fight')
  }
  // He is gone, and whatever is left of him.
  function clear() {
    actor.vanish()
    if (boss.lost) boss.lost.lump.visible = false
    bodies.dispose()
    blood?.clear()
    stain(0)
    keepsake.stain(0)
  }

  function afterFight(dt, cipe, view) {
    if (phase === 'won') {
      // A beat of silence. If he fell on the bare patch, he is gone after
      // a blink.
      boss.update(dt, cipe, view)
      const { x, z } = boss.monster, blocks = distance({ x, z }, bloom.at) < 1.9
      body.dark = blocks && time > clown.boss.finish.tune - 0.2 ? 1 : 0
      if (time <= clown.boss.finish.tune) return
      if (blocks) clear()
      Object.assign(body, { still: false, dark: 0 })
      change('plant')
    } else if (phase === 'plant') {
      boss.update(dt, cipe, view)
      const planted = planting.update(dt, cipe)
      hud.update(view, body.ask || planted ? null : memories.last)
      if (!planted) return
      // Only now her tune, and her light.
      bloom.begin({ small: true })
      speaker.play('piano', { loop: true, rise: 2 })
      change('planted')
    } else if (phase === 'planted') {
      body.dark = Math.max(0, time - settles + 1)
      if (time < settles) return
      clear()
      mark(false)
      bay.restore()
      Object.assign(body, { kneel: null, look: null, round: 0, dark: 1 })
      change('colour')
    } else if (phase === 'colour') {
      body.dark = Math.max(0, 1 - time, Math.min(1, time - spreadTime + 1))
      if (time >= spreadTime) farewell.sit(bloom.at)
    } else farewell.update(phase, time, dt, cipe, view, hud, bloom.at)
  }

  // The one on him keeps its colour too.
  function mark(on) {
    keepsake.object.traverse(({ material }) => {
      if (material) Object.assign(material, { stencilWrite: on, stencilRef: 1, stencilZPass: ReplaceStencilOp })
    })
  }

  const { glow } = carried, begin = starts.later
  return {
    body, bloom, actor, boss, speaker, touring: true, finale: true,
    begin: from ? { at: begin.him, her: begin.her } : null,
    get carries() { return !bloom.grown },
    get glow() { return glow[defense.result] ?? glow.dim },
    preview: bay.preview,
    get encounter() { return { phase: 'boss', final: true, locked: phase === 'fight' } },
    start() {
      started()
      if (!from) score.start()
      garden.visible = true
      mark(true)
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
      score.update(dt, phase === 'walk', voice.speaking)
      if (phase === 'black' && time >= 2) return 'finished'
      if (phase === 'walk') walk(dt, cipe, yaw, view)
      else if (phase === 'fight') {
        defense.update(dt, boss.monster, cipe)
        hud.update(view)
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
      score.pause(on)
      voice.pause(on)
      speaker.pause(on)
      bloom.pause(on)
    },
    leave() {
      score.leave()
      delete document.body.dataset.ending
      mark(false)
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
