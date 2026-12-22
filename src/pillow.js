import { Quaternion, Vector3 } from 'three'
import { bodyPillow } from './config.js'

// The printed body pillow is the first movable prop. It goes back to its spot
// along the wall whenever it is set down anywhere on the bed.
export function addPillow(items, scene) {
  const object = scene.getObjectByName('movablePillow')
  const bed = scene.getObjectByName('addBed')
  const rest = new Quaternion().setFromAxisAngle(new Vector3(1, 0, 0), bodyPillow.roll)
  return items.add({
    id: 'pillow',
    name: 'Body pillow',
    object,
    scale: bodyPillow.scale,
    rest,
    home: { position: bodyPillow.position },
    homeSurface: mesh => Boolean(bed.getObjectById(mesh.id)),
    hold: { turn: bodyPillow.turn },
  })
}
