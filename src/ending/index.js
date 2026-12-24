import { Group } from 'three'
import { createPlace } from '../guide/place.js'
import { createVoice } from '../guide/voice.js'
import { createBody } from '../guide/tour.js'
import { createBloom } from '../story/bloom.js'
import { breakBay } from './bay.js'
import { createMemories, tracePath } from './memories.js'
import { createVisitHud } from './hud.js'
import './visit.css'

// A separate visit to the same Eco. It owns the encounter clock from the
// threshold onwards, even if the original tour hasn't been played yet.
export async function createFinalVisit(world, { sounds, speaker, entered }) {
  const { built, layout, renderer, sounds: music } = world
  const place = createPlace(layout)
  const body = createBody()
  body.armed = false
  const garden = new Group()
  built.scene.add(garden)
  const bloom = createBloom({ scene: garden, place, sounds })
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

  let phase = 'walk', hud
  return {
    body, bloom, touring: true,
    start() {
      entered()
      hud = createVisitHud()
      document.body.dataset.ending = phase
      return true
    },
    update(dt, { cipe, yaw, view }) {
      if (dt <= 0) return
      trace.update(dt)
      memories.update(dt, cipe, yaw)
      hud.update(view, memories.next, voice.caption)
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
      speaker.silence()
      bloom.leave()
      bay.dispose()
    },
    get state() { return { phase, next: memories.next.name, line: voice.caption?.id } },
  }
}
