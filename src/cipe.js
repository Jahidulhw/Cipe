import { Group, MathUtils, Matrix4, Quaternion, Vector3 } from 'three'
import { GLTFLoader } from 'three/addons/loaders/GLTFLoader.js'
import { avatar, furniture, player } from './config.js'
import { angleDelta, createGait, joint } from './gait.js'
import { footprint } from './player.js'

const side = new Vector3(1, 0, 0)
const up = new Vector3(0, 1, 0)
const forward = new Vector3(0, 0, 1)
const scale = player.eyeHeight / avatar.eyeHeight
const { clamp, damp, lerp, smoothstep } = MathUtils
const armObstacles = [furniture.chair, furniture.bed, furniture.desk].map(footprint)

// Fit the upper body once in the bind pose. Scaling across each arm's local
// Y axis keeps its length, wrist and grip intact as the elbow bends.
function fitBuild(model) {
  const { chest, upperArm, forearm, shoulderIn, shoulderDrop } = avatar.build
  const skeleton = model.getObjectByName('Sleeves').skeleton
  const torso = new Matrix4().makeScale(chest, 1, 0.96)
  const upper = new Matrix4().makeScale(upperArm, 1, upperArm)
  const lower = new Matrix4().makeScale(forearm, 1, forearm)
  // Clones of this rig can share their original inverse bind matrices.
  const fitted = skeleton.boneInverses.map((inverse, index) => {
    const { name } = skeleton.bones[index]
    if (/^spine0[123]$/.test(name)) return inverse.clone().multiply(torso)
    if (name.startsWith('upperarm')) return inverse.clone().premultiply(upper)
    if (name.startsWith('lowerarm')) return inverse.clone().premultiply(lower)
    return inverse
  })
  model.traverse(node => {
    if (node.isSkinnedMesh) node.skeleton.boneInverses = fitted
  })
  for (const sign of [-1, 1]) {
    const bone = model.getObjectByName(sign > 0 ? 'clavicleL' : 'clavicleR')
    const offset = new Vector3(-sign * shoulderIn, -shoulderDrop, 0.012)
    bone.position.add(offset.applyQuaternion(bone.parent.getWorldQuaternion(new Quaternion()).invert()))
  }
}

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
  const wrist = joint(model, 'wrist' + suffix)
  const fingers = [2, 3, 4, 5].map(i => hinge(model, 'finger' + i + '-1' + suffix, forward))
  const rotation = new Quaternion(), tuck = new Quaternion()
  const forearm = new Quaternion()

  return ({ swing, lean, seated, low, hold, pillow, close }) => {
    const carry = sign < 0 ? hold : pillow
    const arm = lerp(sign * swing * 0.28 * (1 - low * 0.72) + low * 0.44 - seated * 0.16,
      -0.26 + low * 0.67 + close * 0.55, carry)
    // Fold the forearms over the knees, keeping the wrists above the armrests.
    rotation.setFromAxisAngle(side, arm - lean)
    tuck.setFromAxisAngle(forward, -sign * (0.095 - 0.02 * seated + 0.205 * low + 0.05 * close * carry))
    shoulder(rotation.multiply(tuck))
    forearm.copy(rotation)
    const fold = lerp(-0.1 * Math.abs(swing) - low * 1.96 - seated * 0.93, -1.25 - low * 0.84 - close * 0.79, carry)
    rotation.setFromAxisAngle(side, fold)
    tuck.setFromAxisAngle(up, -sign * (low * 0.42 + close * carry * 0.6))
    elbow(rotation.premultiply(tuck))
    // Counter-rotate the wrists as the elbows fold to keep the load level.
    forearm.multiply(rotation)
    rotation.setFromAxisAngle(side, -1.51 - lean)
    tuck.setFromAxisAngle(up, sign * pillow * 1.23)
    rotation.multiply(tuck)
    wrist(forearm.invert().multiply(rotation).slerp(tuck.identity(), 1 - carry))
    for (const curl of fingers) curl(-sign * (carry - pillow) * 0.55)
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
  fitBuild(model)
  const gait = createGait(model, scale)
  const nod = hinge(model, 'neck01')
  const turn = hinge(model, 'neck02', up)
  const waist = hinge(model, 'spine05')
  const chest = hinge(model, 'spine02')
  const left = arm(model, 'L', 1), right = arm(model, 'R', -1)
  const lids = ['L', 'R'].map(suffix => ({
    upper: hinge(model, 'orbicularis03' + suffix), lower: hinge(model, 'orbicularis04' + suffix),
  }))

  // Give the palm a frame aligned with the model at rest. Props inherit the
  // animated wrist transform in both the direct and reflected render passes.
  const wrist = model.getObjectByName('wristR')
  const palm = new Group()
  palm.name = 'rightPalm'
  palm.quaternion.copy(wrist.getWorldQuaternion(new Quaternion())).invert()
  wrist.add(palm)
  const grip = new Group()
  palm.add(grip)
  model.scale.setScalar(scale)

  let time = 0, hold = 0, pillow = 0
  function update(eye, controls, dt, item) {
    time += dt
    const rest = controls.restWeight
    const bed = controls.bedPose ? rest : 0
    const seated = controls.seated() ? rest : 0
    const height = controls.standPose?.position.y ?? eye.position.y
    const low = clamp((player.eyeHeight - height) / (player.eyeHeight - player.crouchHeight), 0, 1) * (1 - rest)
    const turnWeight = bed ? smoothstep(bed, 0, 0.42) : rest
    const { facing, swing } = gait.update(eye, dt, low, turnWeight, furniture.chair.yaw)
    const recline = smoothstep(bed, 0.16, 1) * Math.PI / 2
    model.rotation.set(-recline, facing, 0, 'YXZ')
    model.position.copy(eye.position)
    model.position.y -= player.eyeHeight - 0.025 * seated
    if (bed) model.position.y = (height - player.eyeHeight) * (1 - bed)
    const back = avatar.crouchBack * low
    model.position.x -= back * Math.sin(facing)
    model.position.z -= back * Math.cos(facing)
    gait.pose(model.position, facing, seated, bed)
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
    const blink = smoothstep(blinkTime, 0.78, 0.85) * (1 - smoothstep(blinkTime, 0.86, 0.98))
    for (const lid of lids) {
      lid.upper(0.43 * blink)
      lid.lower(-0.13 * blink)
    }
    const lean = low * 0.26 + seated * 0.075
    waist(lean)
    chest(-0.017 * breath)
    const relative = angleDelta(facing, eye.rotation.y + Math.PI)
    const pitch = controls.bedPose ? lerp(controls.standPose.pitch, -controls.bedPose.chin, bed) : eye.rotation.x
    nod(-clamp(pitch, -avatar.headPitch, avatar.headPitch) - lean)
    // Looking backwards, let the head follow the shoulders. Fading out the
    // twist before +/- pi avoids a left-to-right snap when reversing.
    const tracking = 1 - smoothstep(Math.abs(relative), 1.65, Math.PI)
    const twist = lerp(relative * tracking, controls.bedPose?.turn ?? 0, bed)
    turn(clamp(twist, -avatar.headTurn, avatar.headTurn))

    hold = damp(hold, item ? 1 : 0, avatar.armEase, dt)
    pillow = damp(pillow, item === 'pillow' ? 1 : 0, avatar.armEase, dt)
    const close = hold > 0.001 ? reachLimit(eye, facing) * (1 - rest - low) : 0
    const pose = { swing, lean, low, seated, hold, pillow, close }
    left(pose)
    right(pose)
    // A can sits inside the curled fingers. The pillow lies across both
    // upturned palms. Undo the forearm pitch so the label stays upright.
    if (item === 'pillow') {
      grip.rotation.set(0, 1.23 * pillow, 0)
      grip.rotateX(1.51)
      grip.position.set(0.22 - 0.04 * low - 0.06 * close, 0.075, 0.12).applyQuaternion(grip.quaternion)
    } else {
      grip.rotation.set(1.51, 0, 0)
      grip.position.set(0.046, -0.087, 0.012)
    }
  }
  return { model, update, grip }
}

export async function loadCipe() {
  const { scene } = await new GLTFLoader().loadAsync('/models/cipe.glb')
  return createCipe(scene)
}
