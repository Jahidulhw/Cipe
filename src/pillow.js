import { Quaternion, Vector3 } from 'three'
import { bodyPillow } from './config.js'

// The printed body pillow is the first movable prop.
export function addPillow(items, scene) {
  const object = scene.getObjectByName('movablePillow')
  const rest = new Quaternion().setFromAxisAngle(new Vector3(1, 0, 0), bodyPillow.roll)
  return items.add({
    id: 'pillow',
    name: 'Body pillow',
    object,
    scale: bodyPillow.scale,
    rest,
    spot: bodyPillow.spot,
    hold: { turn: bodyPillow.turn },
  })
}
