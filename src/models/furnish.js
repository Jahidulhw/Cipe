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
export function furnish(scene, walnut, shelfLight, bed, deskLight, dresserLight) {
  const finishes = { ...woodFinishes(walnut), shelfLight, bed, deskLight, dresserLight }
  for (const make of [addRug, addBed, addShelf, addDesk, addChair, addCoats, addCases]) {
    const root = group(scene)
    root.name = make.name // e.g. 'addChair', for hiding pieces in debug views
    make(root, finishes)
    if (make === addBed) {
      const pillow = group(scene)
      pillow.name = 'movablePillow'
      for (const part of [...bed.children]) {
        if (part.name.startsWith('PrintedPillow')) pillow.attach(part)
      }
      batch(pillow)
    }
    batch(root)
  }
  // The live mirror must retain its own camera and onBeforeRender callback.
  const { cabinet } = addStorage(scene, finishes)
  batch(cabinet)
  screenLight(scene)
}
