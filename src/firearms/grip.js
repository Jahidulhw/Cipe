import { MathUtils, Quaternion, Vector3 } from 'three'
import { avatar } from '../config.js'
import { joint } from '../gait.js'

const x = new Vector3(1, 0, 0)
const y = new Vector3(0, 1, 0)
const z = new Vector3(0, 0, 1)
const faceForward = new Quaternion().setFromAxisAngle(y, Math.PI)
const palm = new Quaternion().setFromAxisAngle(x, -Math.PI / 2)
const cradle = new Quaternion().setFromAxisAngle(y, -0.85)
  .multiply(new Quaternion().setFromAxisAngle(z, -Math.PI / 2)).multiply(palm)

// Solve shoulder and elbow in the animated chest's frame. Both wrists
// follow the same gun even when the body turns independently of the camera.
function gunArm(model, suffix, sign) {
  const shoulder = model.getObjectByName('upperarm01' + suffix)
  const rotateShoulder = joint(model, shoulder.name)
  const rotateElbow = joint(model, 'lowerarm01' + suffix)
  const rotateLower = joint(model, 'lowerarm02' + suffix)
  const rotateWrist = joint(model, 'wrist' + suffix)
  const fingers = [2, 3, 4, 5].map(i => joint(model, 'finger' + i + '-1' + suffix))
  const point = name => model.getObjectByName(name + suffix).getWorldPosition(new Vector3())
  const upper = point('lowerarm01').sub(point('upperarm01'))
  const lower = point('wrist').sub(point('lowerarm01'))
  const a = upper.length() * avatar.scale, b = lower.length() * avatar.scale
  upper.normalize()
  lower.normalize()
  const rest = shoulder.parent.getWorldQuaternion(new Quaternion())
  const origin = new Vector3(), direction = new Vector3(), elbow = new Vector3()
  const frame = new Quaternion(), arm = new Quaternion(), forearm = new Quaternion()
  function solve(target, orientation, hand) {
    shoulder.parent.getWorldQuaternion(frame).invert().premultiply(rest)
    direction.subVectors(target, origin).applyQuaternion(frame)
    const d = MathUtils.clamp(direction.length(), Math.abs(a - b) + 0.001, a + b)
    direction.normalize()
    const along = (a * a + d * d - b * b) / (2 * d)
    const bend = Math.sqrt(Math.max(0, a * a - along * along))
    elbow.set(sign * 0.58, -1, -0.2)
    elbow.addScaledVector(direction, -direction.dot(elbow)).normalize()
      .multiplyScalar(bend).addScaledVector(direction, along)
    forearm.setFromUnitVectors(lower, direction.multiplyScalar(d).sub(elbow).normalize())
    arm.setFromUnitVectors(upper, elbow.normalize())
    rotateShoulder(arm)
    rotateElbow(arm.invert().multiply(forearm))
    rotateLower(arm.identity())
    rotateWrist(forearm.invert().multiply(frame).multiply(orientation).multiply(hand))
    arm.setFromAxisAngle(z, -sign * 0.95)
    for (const finger of fingers) finger(arm)
  }
  return { position: () => shoulder.getWorldPosition(origin), solve }
}

export function createGunGrip(model) {
  const right = gunArm(model, 'R', -1), left = gunArm(model, 'L', 1)
  const center = new Vector3(), target = new Vector3()
  const axis = new Quaternion(), pitch = new Quaternion()
  return (camera, spec, reach, kick) => {
    axis.copy(camera.quaternion).multiply(faceForward).multiply(pitch.setFromAxisAngle(x, -kick))
    center.lerpVectors(right.position(), left.position(), 0.5)
    // Pull long stocks into the shoulder so the support arm can reach.
    const depth = spec.support ? Math.min(0.28, 0.495 - spec.support * 0.001) : 0.39
    const lateral = spec.support ? -0.102 : -0.035
    center.add(target.set(lateral, spec.support ? -0.06 : 0.015, depth).applyQuaternion(axis))
    right.solve(target.set(-0.046, -0.012, -0.087).applyQuaternion(axis).add(center), axis, palm)
    if (spec.support) target.set(0.075, 0.048, reach * 0.001 - 0.101)
    else target.set(0.065, -0.03, -0.055)
    left.solve(target.applyQuaternion(axis).add(center), axis, spec.support ? cradle : palm)
  }
}
