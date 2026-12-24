import { Group } from 'three'
import { createPlace } from '../guide/place.js'
import { createBody } from '../guide/tour.js'
import { createBloom } from '../story/bloom.js'
import { breakBay } from './bay.js'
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

  let phase = 'walk'
  return {
    body, bloom, touring: true,
    start() {
      entered()
      document.body.dataset.ending = phase
      return true
    },
    update(dt, { cipe, yaw }) {
      bloom.update(dt, cipe, yaw)
      speaker.update(cipe, yaw)
    },
    pause(on) {
      speaker.pause(on)
      bloom.pause(on)
    },
    leave() {
      delete document.body.dataset.ending
      speaker.silence()
      bloom.leave()
      bay.dispose()
    },
    get state() { return { phase } },
  }
}
