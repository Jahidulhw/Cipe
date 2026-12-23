import { MathUtils, Quaternion, Vector3 } from 'three'
import { GLTFLoader } from 'three/addons/loaders/GLTFLoader.js'
import { avatar, furniture, player } from './config.js'

const side = new Vector3(1, 0, 0)
const up = new Vector3(0, 1, 0)
const scale = player.eyeHeight / avatar.eyeHeight

// Default's bones have different rolls. Convert a model-space hinge axis
// into its parent's rest frame once so each pose is independent of the last.
function hinge(model, name, axis = side) {
  const bone = model.getObjectByName(name)
  const rest = bone.quaternion.clone()
  const local = axis.clone().applyQuaternion(bone.parent.getWorldQuaternion(new Quaternion()).invert())
  return angle => bone.quaternion.setFromAxisAngle(local, angle).multiply(rest)
}

export function createCipe(model) {
  model.name = 'playerBody'
  model.traverse(node => {
    if (!node.isMesh) return
    node.layers.set(furniture.dresser.mirror.bodyLayer)
    node.receiveShadow = true
    // The rest bounds of the individual skinned parts don't follow bent limbs.
    node.frustumCulled = false
  })
  model.updateMatrixWorld(true)
  const nod = hinge(model, 'neck01')
  const turn = hinge(model, 'neck02', up)
  const limbs = ['L', 'R'].map(s => ({
    hip: hinge(model, 'upperleg01' + s),
    knee: hinge(model, 'lowerleg01' + s),
    ankle: hinge(model, 'foot' + s),
    elbow: hinge(model, 'lowerarm01' + s),
  }))
  model.scale.setScalar(scale)

  function update(eye, controls, atPC) {
    model.visible = !atPC && !controls.changingPose
    if (!model.visible) return
    const bed = controls.bedPose
    const seated = controls.seated()
    const yaw = bed ? Math.PI / 2 : seated ? furniture.chair.yaw : eye.rotation.y + Math.PI
    model.rotation.set(bed ? -Math.PI / 2 : 0, yaw, 0, 'YXZ')
    model.position.copy(eye.position)
    if (bed) {
      // The bed's eye position already accounts for the pillows.
      model.position.x += player.eyeHeight
      model.position.y -= avatar.eyeForward * scale
    } else {
      model.position.y -= player.eyeHeight
      const back = seated ? 0 : avatar.eyeForward * scale
      model.position.x -= back * Math.sin(yaw)
      model.position.z -= back * Math.cos(yaw)
    }

    const relative = eye.rotation.y + Math.PI - yaw
    const pitch = bed ? -bed.chin : eye.rotation.x
    nod(-MathUtils.clamp(pitch, -avatar.headPitch, avatar.headPitch))
    turn(MathUtils.clamp(bed ? bed.turn : Math.atan2(Math.sin(relative), Math.cos(relative)),
      -avatar.headTurn, avatar.headTurn))

    // The existing eye height drives the pose. Bend both legs instead of
    // rescaling the face or lowering the standing model through the floor.
    const leg = (avatar.hipHeight - avatar.ankleHeight) * scale
    const bend = bed ? 0 : Math.acos(MathUtils.clamp(1 + model.position.y / leg, 0, 1))
    const thigh = seated ? Math.PI / 2 : bend
    const shin = seated ? 0 : bend
    for (const limb of limbs) {
      limb.hip(-thigh)
      limb.knee(thigh + shin)
      limb.ankle(-shin)
      limb.elbow(seated ? -1.25 : -bend * 0.72)
    }
  }
  return { model, update }
}

export async function loadCipe() {
  const { scene } = await new GLTFLoader().loadAsync('/models/cipe.glb')
  return createCipe(scene)
}
