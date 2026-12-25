import { yard } from '../../config.js'
import { truck } from '../../truck/settings.js'
import { layout } from './layout.js'
import { createSounds } from './sounds.js'
import { turn } from './turn.js'

export default {
  id: 'schoolyard', name: yard.name, finished: true,
  lowPixelRatio: yard.low.pixelRatio,
  layout, createSounds, turn,
  // The truck supplies the entire cast for this lap, including their models.
  monsters: truck.monsters,
  loadLook: () => import('./look.js'),
  loadGuest: () => import('../../truck/index.js'),
}
