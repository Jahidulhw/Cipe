import { BoxGeometry, Euler, Mesh, MeshBasicMaterial, Object3D, Quaternion, Vector3 } from 'three'
import { furniture, keepsake } from './config.js'
import { createFlower } from './models/flower.js'
import { createFists, poseHold } from './world/fists.js'

const turned = (axis, angle) => new Quaternion().setFromAxisAngle(axis, angle)
const raised = turned(new Vector3(1, 0, 0), Math.PI / 2) // upright in his palm

// Her flower. Cipe comes home with it in his hand, and from then on it lies on
// the books on the dresser. kept is whether he has it already.
export function addKeepsake(items, { kept }) {
  const { dresser } = furniture, { height, daylight, hold, spot: at, lean, roll, grab, picture } = keepsake
  const flower = createFlower({ height, daylight, toneMapped: false })
  const { object, halo } = flower
  halo.removeFromParent() // not part of its size
  const upright = new Vector3(0, 1, 0)
  const spot = new Vector3(at.x, 0, at.z).applyAxisAngle(upright, dresser.yaw)
  // In his hand it stands in his fist, the way he held it out there.
  const rest = turned(new Vector3(1, 0, 0), Math.PI / 2 - lean).multiply(turned(upright, roll))
  const shown = new Quaternion().setFromUnitVectors(upright, new Vector3(...picture).normalize()).multiply(rest.clone().invert())
  const [, fist] = createFists(), stands = new Object3D(), middle = new Vector3(), offset = new Vector3(...hold)
  const item = items.add({
    id: 'flower', name: 'Her flower', object, rigid: true, away: !kept,
    rest,
    spot: { x: dresser.x + spot.x, z: dresser.z + spot.z, yaw: dresser.yaw + at.yaw, on: 'dresser', top: dresser.h + at.under },
    hold: {
      turn: new Euler().setFromQuaternion(shown).toArray(), hand: fist,
      pose({ object: pivot }) {
        poseHold(fist, performance.now() / 1000, stands, offset)
        pivot.quaternion.copy(stands.quaternion)
        pivot.position.copy(middle).applyQuaternion(pivot.quaternion).add(stands.position)
        pivot.scale.setScalar(1)
      },
      palm(carried, size) {
        carried.quaternion.copy(raised)
        carried.position.copy(middle).applyQuaternion(raised).multiplyScalar(size)
      },
    },
  })
  middle.copy(object.position).negate()
  object.add(halo)
  // The stem is thin, so there is more of it to look at and pick up.
  const more = new Mesh(new BoxGeometry(grab, height * 1.2, grab), new MeshBasicMaterial({ visible: false }))
  more.position.y = height * 0.6
  object.add(more)
  return item
}
