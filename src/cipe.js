import { Group, MathUtils, Quaternion, Vector3 } from 'three'
import { GLTFLoader } from 'three/addons/loaders/GLTFLoader.js'
import { clone } from 'three/addons/utils/SkeletonUtils.js'
import { avatar, furniture, keepsake, player } from './config.js'
import { angleDelta, createGait, joint } from './gait.js'
import { footprint } from './player.js'
import { createGunGrip } from './firearms/grip.js'

const side = new Vector3(1, 0, 0)
const up = new Vector3(0, 1, 0)
const forward = new Vector3(0, 0, 1)
const scale = avatar.scale
const { clamp, damp, lerp, smoothstep } = MathUtils
const armObstacles = [furniture.chair, furniture.bed, furniture.desk].map(footprint)

// Raise the carried prop closer to the chest when the normal reach would
// run into furniture. Use the same bend for both arms supporting the pillow.
function reachLimit(eye, facing) {
  const c = Math.cos(facing), s = Math.sin(facing)
  let limit = 0
  for (const box of armObstacles) {
    for (const side of [-0.22, 0.22]) {
      const x = eye.position.x + side * c + s * 0.4
      const z = eye.position.z - side * s + c * 0.4
      const dx = Math.max(0, Math.abs(x - box.x) - box.w / 2)
      const dz = Math.max(0, Math.abs(z - box.z) - box.d / 2)
      limit = Math.max(limit, 1 - smoothstep(Math.hypot(dx, dz), 0.08, 0.28))
    }
  }
  return limit
}

function hinge(model, name, axis = side) {
  const rotate = joint(model, name)
  const rotation = new Quaternion()
  return angle => rotate(rotation.setFromAxisAngle(axis, angle))
}

function arm(model, suffix, sign) {
  const shoulder = joint(model, 'upperarm01' + suffix)
  const elbow = joint(model, 'lowerarm01' + suffix)
  const lower = joint(model, 'lowerarm02' + suffix)
  const wrist = joint(model, 'wrist' + suffix)
  const fingers = [2, 3, 4, 5].map(i => hinge(model, 'finger' + i + '-1' + suffix, forward))
  const rotation = new Quaternion(), tuck = new Quaternion()
  const forearm = new Quaternion(), half = new Quaternion(), relaxed = new Quaternion()

  return ({ swing, lean, seated, low, hold, pillow, close, gripPitch, inward, run = 0, guard = 0, punch = [0, 0], aim = 0, both = 0, look = 0 }) => {
    const carry = sign < 0 ? hold : pillow
    // Holding a gun up to aim: the right arm out in front, tilting with the
    // view; the left comes across to the fore-end of a long gun.
    const raise = sign < 0 ? aim : aim * both
    // Fists up: both hands by the chin. A punch drives one straight out.
    const jab = punch[sign < 0 ? 1 : 0]
    const ready = guard * (1 - carry)
    const stride = sign * swing * (1 - low) * (1 - carry) * lerp(1, avatar.run.arms, run) * (1 - ready)
    let arm = lerp(0.02 - seated * 0.41, -0.24 + close * 0.20, carry)
    arm = lerp(lerp(arm, -0.42, ready), -1.42, jab)
    arm = lerp(arm, (sign < 0 ? -1.3 : -1.12) - look * 0.9, raise)
    // Fold the forearms over the knees, keeping the wrists above the armrests.
    rotation.setFromAxisAngle(side, lerp(arm, 0.26, low) + stride * 0.24 - lean)
    tuck.setFromAxisAngle(forward, sign * (0.055 * Math.max(0, stride) - 0.018 * seated + 0.042 * low))
    rotation.multiply(tuck)
    rotation.premultiply(tuck.setFromAxisAngle(up, -sign * (sign < 0 ? 0.22 : 0.62) * raise))
    shoulder(rotation)
    forearm.copy(rotation)
    let fold = lerp(seated * 0.77, 1.25 + close * 0.8, carry) + run * avatar.run.bend * (1 - carry)
    fold = lerp(lerp(fold, 2.05, ready), 0.12, jab)
    fold = lerp(fold, sign < 0 ? 0.3 : 0.85, raise)
    rotation.setFromAxisAngle(side, -lerp(fold, 2.2, low) - 0.08 * Math.abs(stride))
    tuck.setFromAxisAngle(up, -sign * (low * 0.23 + seated * 0.34 + close * carry * 0.46))
    rotation.premultiply(tuck)
    // The two pivots straddle the elbow. Together they give the wrist
    // the full rotation without folding the sleeve onto itself.
    half.identity().slerp(rotation, 0.5)
    elbow(half)
    lower(half)
    // Counter-rotate the wrists as the elbows fold to keep the load level.
    forearm.multiply(rotation)
    rotation.setFromAxisAngle(side, -gripPitch - lean)
    tuck.setFromAxisAngle(up, sign * pillow * 1.23)
    rotation.multiply(tuck)
    rotation.premultiply(tuck.setFromAxisAngle(up, -sign * inward))
    const hanging = 1 - low - seated
    relaxed.setFromAxisAngle(forward, sign * (0.075 * hanging - 0.25 * low))
    relaxed.multiply(tuck.setFromAxisAngle(up, -sign * (0.19 * hanging + 1.1 * seated)))
    relaxed.multiply(tuck.setFromAxisAngle(side, -low * 0.16))
    wrist(forearm.invert().multiply(rotation).slerp(relaxed, 1 - carry * carry))
    const curl = lerp(0.55 * (carry - pillow) + 0.09 * hanging * (1 - carry), 1.35, ready)
    for (const finger of fingers) finger(-sign * curl)
  }
}

export function createCipe(model) {
  model.name = 'playerBody'
  model.traverse(node => {
    if (!node.isMesh) return
    node.layers.set(furniture.dresser.mirror.bodyLayer)
    node.receiveShadow = true
    node.frustumCulled = false
  })
  model.updateMatrixWorld(true)
  const gait = createGait(model, scale)
  const nod = hinge(model, 'neck01')
  const turn = hinge(model, 'neck02', up)
  const tilt = hinge(model, 'neck03')
  const waist = hinge(model, 'spine05')
  const chest = hinge(model, 'spine02')
  const left = arm(model, 'L', 1), right = arm(model, 'R', -1)
  const lids = ['L', 'R'].map(suffix => ({
    upper: hinge(model, 'orbicularis03' + suffix), lower: hinge(model, 'orbicularis04' + suffix),
  }))

  // Give the palm a frame aligned with the model at rest. Props inherit the
  // animated wrist transform in both the direct and reflected render passes.
  const upright = (name, bone) => {
    const frame = new Group(), parent = model.getObjectByName(bone)
    frame.name = name
    frame.quaternion.copy(parent.getWorldQuaternion(new Quaternion())).invert()
    parent.add(frame)
    return frame
  }
  // A narrow stem needs a closer grip than the other props. Fold the
  // fingertips around it, and release them again when slot 6 is stowed.
  function curl(bone, angle, axis = forward) {
    const bend = hinge(model, 'finger' + bone + 'R', axis)
    return amount => bend(angle * amount)
  }
  const tips = [
    curl('1-1', keepsake.thumb[0], side),
    curl('1-2', keepsake.thumb[1], side),
    curl('1-3', keepsake.thumb[2]),
    ...[2, 3, 4, 5].flatMap(i => keepsake.curl.map((angle, j) => curl(i + '-' + (j + 2), angle))),
  ]
  const palm = upright('rightPalm', 'wristR')
  const grip = new Group()
  grip.poseGun = createGunGrip(model)
  palm.add(grip)
  model.scale.setScalar(scale)

  let time = 0, hold = 0, pillow = 0, guard = 0, aim = 0, both = 0
  // motion, beyond the door: air (jump height), fists (slot 1 is selected),
  // punch (0-1 for the left and right fist) and kneel (0-1, down on his knees).
  function update(eye, controls, dt, item, motion = {}) {
    // facing is the way a seat faces, if not the desk chair's.
    const { air = 0, fists = false, punch = [0, 0], gun = null, facing: seatFacing = furniture.chair.yaw, kneel = 0 } = motion
    time += dt
    const rest = controls.restWeight
    const bed = controls.bedPose ? rest : 0
    const seated = controls.seated() ? rest : 0
    const height = controls.standPose?.position.y ?? eye.position.y
    const low = clamp((player.eyeHeight - height) / (player.eyeHeight - player.crouchHeight), 0, 1) * (1 - rest) * (1 - kneel)
    const turnWeight = bed ? smoothstep(bed, 0, 0.42) : motion.facing === undefined ? rest : Math.max(rest, kneel)
    const { facing, swing, run } = gait.update(eye, dt, low, turnWeight, seatFacing, air)
    const recline = smoothstep(bed, 0.16, 1) * Math.PI / 2
    model.rotation.set(-recline, facing, 0, 'YXZ')
    model.position.copy(eye.position)
    model.position.y -= player.eyeHeight - 0.025 * seated
    if (bed) model.position.y = (height - player.eyeHeight) * (1 - bed)
    const back = avatar.crouchBack * low
    model.position.x -= back * Math.sin(facing)
    model.position.z -= back * Math.cos(facing)
    gait.pose(model.position, facing, seated, bed, air, kneel)
    if (bed) {
      // Lift the feet onto the mattress after solving the legs. Otherwise
      // the floor constraint pulls them down through the bed as the body rolls.
      const length = player.eyeHeight * Math.sin(recline)
      model.position.x += length * Math.sin(facing)
      model.position.z += length * Math.cos(facing)
      const hip = 0.89
      const pillow = eye.position.y - player.eyeHeight + bed * (player.eyeHeight - avatar.eyeForward * scale)
      model.position.y = pillow + hip * (1 - bed - Math.cos(recline)) + 0.17 * Math.sin(Math.PI * bed)
    }

    const breath = Math.sin(time * 2 * Math.PI / avatar.breathe)
    const blinkTime = time % avatar.blink
    const blink = motion.asleep ? 1 : smoothstep(blinkTime, 0.78, 0.85) * (1 - smoothstep(blinkTime, 0.86, 0.98))
    for (const lid of lids) {
      lid.upper(0.43 * blink)
      lid.lower(-0.13 * blink)
    }
    const bend = low * 0.26 + seated * 0.075 + run * avatar.run.lean + kneel * avatar.kneel.lean
    const slouch = avatar.slouch * (1 - bed - low) - 0.017 * breath
    const lean = bend + slouch
    waist(bend)
    chest(slouch)
    const relative = angleDelta(facing, eye.rotation.y + Math.PI)
    const pitch = controls.bedPose ? lerp(controls.standPose.pitch, -controls.bedPose.chin, bed) : eye.rotation.x
    // Counter the back lean at the base of the neck. Share the nod
    // with the upper joint and ease off the twist near full pitch.
    const look = clamp(pitch, -avatar.headPitch, avatar.headPitch)
    const lift = Math.max(0, look) * 0.65
    nod(-lean - look + lift)
    tilt(-lift)
    // Looking backwards, let the head follow the shoulders. Fading out the
    // twist before +/- pi avoids a left-to-right snap when reversing.
    const tracking = 1 - smoothstep(Math.abs(relative), 1.65, Math.PI)
    const twist = lerp(relative * tracking, controls.bedPose?.turn ?? 0, bed)
    const limit = avatar.headTurn / (1 + 2.6 * (look / avatar.headPitch) ** 2)
    turn(clamp(twist, -limit, limit))

    hold = damp(hold, item ? 1 : 0, avatar.armEase, dt)
    guard = damp(guard, fists ? 1 : 0, avatar.armEase, dt)
    aim = damp(aim, gun ? 1 : 0, avatar.armEase, dt)
    both = damp(both, gun?.support ? 1 : 0, avatar.armEase, dt)
    pillow = damp(pillow, item === 'pillow' ? 1 : 0, avatar.armEase, dt)
    const close = hold > 0.001 ? reachLimit(eye, facing) * (1 - rest - low) : 0
    const gripPitch = 1.51 + low * 0.77 + close * 0.41
    const inward = low * 0.42 + close * 0.46 * pillow
    const pose = { swing, lean, low, seated, hold, pillow, close, gripPitch, inward, run, guard, punch, aim: aim * (1 - rest - low), both, look }
    left(pose)
    right(pose)
    for (const bend of tips) bend(item === 'flower' ? hold : 0)
    // A can sits inside the curled fingers. The pillow lies across both
    // upturned palms. Undo the forearm pitch so the label stays upright.
    if (item === 'pillow') {
      grip.rotation.set(0, 1.23 * pillow, 0)
      grip.rotateX(gripPitch)
      grip.rotateY(-inward)
      grip.position.set(0.22 - 0.04 * low - 0.06 * close, 0.075, 0.12).applyQuaternion(grip.quaternion)
    } else {
      grip.rotation.set(gripPitch, 0, 0)
      grip.position.set(0.046, -0.087, 0.012)
    }
  }
  // His own view leaves his body out, except for his arms when they're needed.
  const arms = ['Hands', 'Cuffs', 'Sleeves'].map(name => model.getObjectByName(name)).filter(Boolean)
  function showArms(on) { for (const mesh of arms) on ? mesh.layers.enable(0) : mesh.layers.disable(0) }
  return { model, update, grip, showArms }
}

export async function loadCipe() {
  const { scene } = await new GLTFLoader().loadAsync('/models/cipe.glb')
  // Clone before animating so every guest gets an independent skeleton in its rest pose.
  const spawn = () => createCipe(clone(scene))
  return { ...spawn(), spawn }
}
