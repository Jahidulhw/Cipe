import { yard } from '../../config.js'
import { truck } from '../../truck/settings.js'
import { layout } from './layout.js'
import { loot } from './loot.js'
import { skins } from './skins.js'
import { createSounds } from './sounds.js'
import { turn } from './turn.js'

export default {
  id: 'schoolyard', name: yard.name, finished: true,
  lowPixelRatio: yard.low.pixelRatio,
  layout, loot, skins, createSounds, turn,
  // The clown comes by in his ice cream truck, with more of them in the back.
  monsters: truck.monsters,
  loadLook: () => import('./look.js'),
  loadGuest: () => import('../../truck/index.js'),
}
