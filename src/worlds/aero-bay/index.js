import { bay } from '../../config.js'
import { layout } from './layout.js'
import { loot } from './loot.js'
import { skins } from './skins.js'
import { createSounds } from './sounds.js'
import { turn } from './turn.js'

export default {
  id: 'aero-bay', name: bay.name, finished: true,
  lowPixelRatio: bay.low.pixelRatio,
  layout, loot, skins, createSounds, turn,
  loadLook: () => import('./look.js'),
}
