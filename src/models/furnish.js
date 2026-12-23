import { batch, group } from './kit.js'
import { woodFinishes, addRug } from './finishes.js'
import { addBed } from './bed.js'
import { addStorage } from './storage.js'
import { addDesk, screenLight } from './desk.js'
import { addShelf } from './shelf.js'
import { addChair } from './chair.js'
import { addCoats } from './coats.js'
import { addCases } from './cases.js'

// Static assemblies have their own roots so objects outside the view can be culled.
export function furnish(scene, walnut, shelfLight, weave) {
  const finishes = { ...woodFinishes(walnut), shelfLight, weave }
  for (const make of [addRug, addBed, addStorage, addShelf, addDesk, addChair, addCoats, addCases]) {
    const root = group(scene)
    root.name = make.name // e.g. 'addChair', for hiding pieces in debug views
    make(root, finishes)
    batch(root)
  }
  screenLight(scene)
}
