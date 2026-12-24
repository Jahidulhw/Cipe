import { Group, MathUtils, Matrix4, Quaternion, Vector3 } from 'three'
import { batch, block, group, mat, oval, turned } from '../models/kit.js'
import { fistView } from '../config.js'

// Right fist in millimetres. +Y runs from wrist to knuckles, +Z is
// the back of the hand. Mirror the finished assembly for the left.
export function createFists() {
  const hand = new Group()
  const skin = '#de956b', knuckle = '#e9a47c', palm = '#c97954'
  const sleeve = group(hand, 0, -44, 0)
  sleeve.rotation.z = 0.1
  turned(sleeve, mat('#24232f'), [
    [69, -540], [48, -79], [51, -63], [49, -55], [42, -49],
    [45, -42], [44, -35], [38, -29], [35, -23],
  ])
  turned(sleeve, mat('#343240'), [[40, -35], [40, -6], [38, -2], [30, -2]])
  for (const y of [-29, -21, -13]) {
    turned(sleeve, mat('#454152'), [[40, y - 1], [40.5, y], [40, y + 1]])
  }
  turned(hand, mat(skin), [[33, -64], [34, -37], [39, -12], [38, 4]]).scale.z = 0.82
  block(hand, skin, 0, 1, 3, 89, 81, 60, 24)
  // Each knuckle flows into a bent finger, tucked back against the palm.
  const fingers = [
    [-33, 36, 24], [-10, 39, 25], [13, 35, 23], [34, 28, 21],
  ]
  for (const [x, y, width] of fingers) {
    block(hand, knuckle, x, y, -4, width, 30, 64, 11).rotation.x = 0.12
    block(hand, skin, x, y - 17, -31, width, 46, 26, 11).rotation.x = -0.18
    block(hand, palm, x, y - 34, -23, width, 22, 31, 10)
  }
  // The thumb closes over the index and middle fingers.
  oval(hand, skin, -35, -8, -13, 42, 66, 50).rotation.x = -0.64
  block(hand, skin, -44, 3, -31, 27, 30, 51, 13).rotation.x = 0.69
  block(hand, knuckle, -30, 15, -47, 50, 25, 23, 11).rotation.z = -0.12
  oval(hand, '#ffc2a1', -19, 14, -58.3, 17, 15, 2.5).rotation.z = -0.12
  batch(hand)
  hand.scale.setScalar(0.001)
  const left = hand.clone()
  left.scale.x *= -1
  return [left, hand]
}

// The right hand holding something upright, such as a stem, or a pebble
// between its thumb and finger. offset is from the middle of the fist.
const upright = new Quaternion().setFromRotationMatrix(new Matrix4().makeBasis(
  new Vector3(0.03, -0.96, -0.27), new Vector3(-0.42, 0.23, -0.88), new Vector3(0.905, 0.14, -0.4)))
export function poseHold(hand, seconds, object, offset) {
  hand.position.set(0.2, -0.205 + 0.004 * Math.sin(seconds * 1.7), -0.43)
  hand.quaternion.copy(upright)
  object.position.copy(hand.position).add(offset)
  object.rotation.set(0.26, 0, 0.1)
}

// grab brings both hands up around something in front of him, from 0 to 1.
export function poseFist(hand, extension, seconds, grab = 0) {
  const { guard, jab, hold, bob, frequency } = fistView
  const side = Math.sign(hand.scale.x)
  const at = key => MathUtils.lerp(MathUtils.lerp(guard[key], jab[key], extension), hold[key], grab)
  const drift = Math.sin(seconds * frequency + side) * bob * (1 - extension)
  hand.position.set(side * at('x'), at('y') + drift, at('z'))
  hand.rotation.set(at('pitch'), side * at('yaw'), side * at('roll'), 'ZXY')
}
