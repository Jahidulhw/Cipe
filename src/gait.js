import { MathUtils, Quaternion, Vector3 } from 'three'
import { avatar, player } from './config.js'
import { constrain, floorSolids } from './player.js'

const up = new Vector3(0, 1, 0)
const forward = new Vector3(0, 0, 1)
const across = new Vector3(1, 0, 0)
const { clamp, lerp, smoothstep } = MathUtils
// Where the feet may land and how fast the body can move before a jump
// counts as a teleport. The worlds beyond the door replace the room's.
const roomGround = { floor: toe => constrain(toe, floorSolids, 0.075), speed: player.speed }
let ground = roomGround
export function setGround(next) { ground = next ?? roomGround }

export const angleDelta = (from, to) => Math.atan2(Math.sin(to - from), Math.cos(to - from))

// Apply a rotation expressed in the rig's rest axes. The two halves of a
// limb have different local rolls and twist bones between the joints.
export function joint(model, name) {
  const bone = model.getObjectByName(name)
  const rest = bone.quaternion.clone()
  const parent = bone.parent.getWorldQuaternion(new Quaternion())
  const inverse = parent.clone().invert()
  return rotation => bone.quaternion.copy(inverse).multiply(rotation).multiply(parent).multiply(rest)
}

function makeLeg(model, side) {
  const hip = joint(model, 'upperleg01' + side)
  const knee = joint(model, 'lowerleg01' + side)
  const foot = joint(model, 'foot' + side)
  const point = name => model.getObjectByName(name + side).getWorldPosition(new Vector3())
  const start = point('upperleg01'), mid = point('lowerleg01'), end = point('foot')
  const thigh = mid.clone().sub(start), shin = end.clone().sub(mid)
  const a = thigh.length(), b = shin.length()
  thigh.normalize()
  shin.normalize()
  const direction = new Vector3(), bend = new Vector3(), lower = new Vector3()
  const upperQ = new Quaternion(), lowerQ = new Quaternion(), footQ = new Quaternion(), pitchQ = new Quaternion()

  // Solve the knee analytically, then cancel the shin rotation at the ankle.
  // This keeps the sole level as the hips lower to crouch or sit.
  // pitch points the toes down, for kneeling.
  function pose(target, yaw, pitch = 0) {
    direction.subVectors(target, start)
    const length = clamp(direction.length(), Math.abs(a - b) + 0.001, a + b)
    direction.normalize()
    const along = (a*a + length*length - b*b) / (2*length)
    const height = Math.sqrt(Math.max(0, a*a - along*along))
    bend.copy(forward).addScaledVector(direction, -direction.z).normalize()
      .multiplyScalar(height).addScaledVector(direction, along)
    lower.copy(direction).multiplyScalar(length).sub(bend)
    upperQ.setFromUnitVectors(thigh, bend.normalize())
    lowerQ.setFromUnitVectors(shin, lower.normalize())
    footQ.setFromAxisAngle(up, yaw)
    if (pitch) footQ.multiply(pitchQ.setFromAxisAngle(across, pitch))
    hip(upperQ)
    knee(upperQ.invert().multiply(lowerQ))
    foot(lowerQ.invert().multiply(footQ))
  }

  return { start, end, reach: a + b, pose, ankle: new Vector3(), planted: new Vector3(), yaw: 0 }
}

// One foot stays fixed in world space while the other swings. Stride timing
// comes from actual displacement (including wall slides), never keyboard time.
export function createGait(model, scale) {
  const legs = ['L', 'R'].map(side => makeLeg(model, side))
  // Place the ankles under the hips at rest, including on shorter rigs.
  const stance = (legs[0].start.x - legs[1].start.x) * scale / 2
  const last = new Vector3(), velocity = new Vector3(), home = new Vector3()
  const from = new Vector3(), landing = new Vector3(), toe = new Vector3()
  let initialized = false, swing = 0, phase = 1, startYaw = 0
  let yaw = 0, weight = 0, step = 0, run = 0, airborne = false

  // air is how high the feet are off the ground in a jump.
  function update(eye, dt, low, rest, restYaw, air = 0) {
    const pos = eye.position
    velocity.subVectors(pos, last).setY(0)
    // Landing from a jump, the feet come down under the hips.
    const landed = airborne && air <= 0
    airborne = air > 0
    const reset = !initialized || landed || velocity.length() > ground.speed * player.maxStepSeconds * 2
    last.copy(pos)
    if (reset || rest > 0) velocity.setScalar(0)
    const speed = dt > 0 ? velocity.length() / dt : 0
    // 0 walking, 1 at a full sprint. Eased, so a frame's hitch doesn't jolt the stride.
    const running = smoothstep(speed, avatar.run.from, avatar.run.to) * (1 - low)
    run = MathUtils.damp(run, running, 8, dt)
    const moving = speed > 0.015
    const direction = moving ? Math.atan2(velocity.x, velocity.z) : eye.rotation.y + Math.PI
    if (reset) yaw = direction
    const turn = dt * avatar.turnSpeed
    if (!rest) yaw += clamp(angleDelta(yaw, direction), -turn, turn)
    const facing = yaw + angleDelta(yaw, restYaw) * rest
    const stride = lerp(lerp(avatar.stride, avatar.crouchStride, low), avatar.run.stride, run)
    weight = MathUtils.damp(weight, moving ? 1 : 0, 14, dt)
    const c = Math.cos(facing), s = Math.sin(facing)
    let error = 0, trailing = 0
    for (const [i, leg] of legs.entries()) {
      const side = i ? -stance : stance
      home.set(pos.x + side * c, 0, pos.z - side * s)
      if (reset || rest) {
        leg.planted.copy(home)
        leg.yaw = facing
      }
      const gap = leg.planted.distanceTo(home)
      if (gap > error) { error = gap; trailing = i }
    }
    if (rest || reset) phase = 1
    // In the air the legs stay tucked: no new steps until landing.
    else if (airborne) { /* hold */ }
    else if (phase >= 1 && (moving || error > 0.024)) {
      swing = error > 0.024 ? trailing : 1 - swing
      from.copy(legs[swing].planted)
      startYaw = legs[swing].yaw
      // A start from parallel feet needs only half a step. A full first
      // stride would drag the hips down to reach the trailing ankle.
      const support = legs[1 - swing].planted
      const behind = (pos.x - support.x) * s + (pos.z - support.z) * c
      step = clamp(stride * 0.5 - behind + speed * dt, stride * 0.45, stride)
      phase = 0
    }
    if (phase < 1 && !airborne) {
      const leg = legs[swing]
      const side = swing ? -stance : stance
      const previous = phase
      phase = Math.min(1, phase + dt * (moving ? clamp(speed / step, 3, lerp(8, avatar.run.rate, run)) : 5))
      const k = smoothstep(phase, 0, 1)
      // Land half a step ahead so the body can pass over the supporting foot.
      const lead = moving ? ((1 - phase) * step + stride / 2) * Math.min(1, speed / (step * 3)) : 0
      home.set(pos.x + side * c, 0, pos.z - side * s).addScaledVector(velocity.normalize(), lead)
      if (!previous) landing.copy(home)
      else landing.lerp(home, (1 - Math.exp(-22 * dt)) * (1 - smoothstep(phase, 0.65, 1)))
      leg.yaw = startYaw + k * angleDelta(startYaw, facing)
      leg.planted.lerpVectors(from, landing, k)
      // Leave room for the toes, even on the final step into the bed frame.
      const tx = Math.sin(leg.yaw) * 0.14, tz = Math.cos(leg.yaw) * 0.14
      toe.set(leg.planted.x + tx, 0, leg.planted.z + tz)
      ground.floor(toe)
      leg.planted.set(toe.x - tx, 0, toe.z - tz)
    }
    initialized = true
    return { facing, swing: Math.cos(phase * Math.PI) * (swing ? 1 : -1) * weight, run }
  }

  function pose(root, facing, seated, bed, air = 0, kneel = 0) {
    const c = Math.cos(facing), s = Math.sin(facing)
    // Lower the pelvis just enough for the supporting leg to reach the floor.
    // Running, it drops only a little: the trailing foot leaves the ground.
    const base = root.y
    const drop = lerp(10, avatar.run.drop, run)
    const stepHeight = lerp(avatar.stepHeight, avatar.run.lift, run)
    for (const [i, leg] of legs.entries()) {
      const x = leg.planted.x - root.x, z = leg.planted.z - root.z
      const lift = i === swing ? stepHeight * Math.sin(phase * Math.PI) : 0
      const ankle = leg.ankle
      ankle.set(lerp((c*x - s*z) / scale, leg.end.x, seated), leg.end.y + lift / scale,
        lerp((s*x + c*z) / scale, 0.41, seated))
      const horizontal = (ankle.x - leg.start.x)**2 + (ankle.z - leg.start.z)**2
      const extension = Math.sqrt(Math.max(0, leg.reach**2 - horizontal))
      const floor = Math.max(scale * (ankle.y + extension - leg.start.y), base - drop)
      if (air <= 0) root.y = lerp(Math.min(root.y, floor), root.y, seated + bed)
    }
    // Jumping: the feet tuck up under the hips, the first one a little ahead.
    const tuck = smoothstep(air, 0, 0.12)
    for (const [i, leg] of legs.entries()) {
      if (tuck > 0) {
        leg.ankle.x = lerp(leg.ankle.x, leg.end.x, tuck)
        leg.ankle.y = lerp(leg.ankle.y - root.y / scale, leg.end.y + avatar.tuck / scale, tuck) + root.y / scale
        leg.ankle.z = lerp(leg.ankle.z, (i ? -0.06 : 0.1) / scale, tuck)
      }
    }
    // On his knees, sitting back on his heels.
    if (kneel > 0) legs.forEach((leg, i) => {
      const { ankle, heel } = avatar.kneel
      leg.ankle.x = lerp(leg.ankle.x, (i ? -1 : 1) * stance * 0.86 / scale, kneel)
      leg.ankle.y = lerp(leg.ankle.y, ankle / scale, kneel) + 0.05 * Math.sin(Math.PI * kneel)
      leg.ankle.z = lerp(leg.ankle.z, -heel / scale, kneel)
    })
    for (const leg of legs) {
      leg.ankle.y -= root.y / scale
      // Lying down, draw the heels up inside the footboard and bend the knees.
      leg.ankle.y = lerp(leg.ankle.y, 0.32, bed) + 0.46 * Math.sin(Math.PI * bed)
      leg.ankle.z = lerp(leg.ankle.z, 0.02, bed)
      leg.pose(leg.ankle, angleDelta(facing, leg.yaw), avatar.kneel.toes * kneel)
    }
  }
  return { update, pose }
}
