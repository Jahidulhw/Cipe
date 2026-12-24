import { createClownBodies } from '../../clown/body.js'
import { clown } from '../../clown/settings.js'
import { bay } from '../../config.js'
import { layout } from './layout.js'
import { loot } from './loot.js'
import { skins } from './skins.js'
import { createSounds } from './sounds.js'
import { turn } from './turn.js'
import { createWalls } from './walls.js'

export default {
  id: 'aero-bay', name: bay.name, finished: true,
  lowPixelRatio: bay.low.pixelRatio,
  layout, loot, skins, createSounds, turn, walls: createWalls,
  // The clown's own come here instead of the usual monsters.
  monsters: clown.monsters, createBodies: createClownBodies,
  loadLook: () => import('./look.js'),
}
