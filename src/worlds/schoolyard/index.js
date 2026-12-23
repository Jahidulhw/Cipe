import { yard } from '../../config.js'
import { layout } from './layout.js'
import { loot } from './loot.js'
import { skins } from './skins.js'
import { createSounds } from './sounds.js'
import { turn } from './turn.js'

export default {
  id: 'schoolyard', name: yard.name, finished: true,
  lowPixelRatio: yard.low.pixelRatio,
  layout, loot, skins, createSounds, turn,
  loadLook: () => import('./look.js'),
}
