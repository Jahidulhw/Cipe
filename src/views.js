import { MathUtils, Vector3 } from 'three'
import { avatar, fan, furniture, room } from './config.js'
import { doorSolid } from './player.js'

const spec = avatar.camera
const inset = spec.margin + room.baseDepth
const maxX = room.width / 2 - inset
const maxZ = room.depth / 2 - inset
const maxY = room.height - fan.drop - fan.tube - spec.margin
const minY = Math.max(furniture.chair.h, furniture.bed.footHigh,
  furniture.desk.h + furniture.desk.monitorHeight) + spec.margin
const { clamp, lerp, smoothstep } = MathUtils

function cornerWeight(centre, lens, half) {
  return (centre - clamp(centre, -half, half)) *
    (spec.corner + Math.max(0, Math.sign(centre) * lens - half))
}

// Slide on the supporting plane through the closest point of the obstacle.
// Both ends of the boom stay on the player's side of that plane, even around
// a corner. Unlike a first-hit ray the length doesn't snap at grazing angles.
function slide(origin, end, { x, z, w, d, angle = 0 }) {
  const c = Math.cos(angle), s = Math.sin(angle)
  const dx = origin.x - x, dz = origin.z - z
  const u = dx * c + dz * s, v = dz * c - dx * s
  // At a corner, favour the face the lens already clears. Otherwise the
  // plane can turn across a clear boom as the player walks past the corner.
  const ex = end.x - x, ez = end.z - z
  const lensU = ex * c + ez * s, lensV = ez * c - ex * s
  const a = cornerWeight(u, lensU, w / 2)
  const b = cornerWeight(v, lensV, d / 2)
  const distance = Math.hypot(a, b)
  if (!distance) return
  const nx = (a * c - b * s) / distance, nz = (a * s + b * c) / distance
  const gap = (a * lensU + b * lensV - Math.abs(a) * w/2 - Math.abs(b) * d/2) / distance
  const push = Math.max(0, spec.margin - gap)
  end.x += push * nx
  end.z += push * nz
}

// Keep the eye camera authoritative for movement, reach, and the PC close-up.
// The boom swings above the bed and chair, but under the ceiling fan.
export function createViews(eye, obstacles) {
  const follow = eye.clone()
  follow.layers.enable(furniture.dresser.mirror.bodyLayer)
  const walls = obstacles.filter(box => box.top > minY - spec.margin)
    .map(box => box.name === 'coats' ? doorSolid : box)
  const target = new Vector3()
  const desired = new Vector3()
  const origin = new Vector3()
  let third = false
  let ready = false
  let focus = spec.focus

  function clearPath(end) {
    // Repeat at concave corners where one slide can run into a second face.
    for (let i = 0; i < 24; i++) {
      const x = end.x, z = end.z
      for (const box of walls) slide(origin, end, box)
      end.x = clamp(end.x, -maxX, maxX)
      end.z = clamp(end.z, -maxZ, maxZ)
      if (Math.abs(x - end.x) + Math.abs(z - end.z) < 1e-6) break
    }
    // Move up progressively when squeezed against a wall. Never switch
    // cameras here: a small reversal should retrace the same shoulder arc.
    const distance = Math.hypot(end.x - origin.x, end.z - origin.z)
    const lift = spec.minLift * (1 - smoothstep(distance, 0.28, 0.68))
    end.y = clamp(Math.max(end.y, origin.y + lift), minY, maxY)
  }

  function cameraFor(controls, atPC, dt = 1 / 60, aimDistance = spec.focus) {
    if (!third || atPC) {
      ready = false
      return eye
    }
    if (follow.aspect !== eye.aspect) {
      follow.aspect = eye.aspect
      follow.updateProjectionMatrix()
    }
    const bed = controls.bedPose
    const blend = bed ? controls.restWeight : 0
    const pitch = bed ? controls.standPose.pitch : eye.rotation.x
    const yaw = bed ? controls.standPose.yaw : eye.rotation.y
    const c = Math.cos(yaw), s = Math.sin(yaw)
    origin.copy(eye.position)
    const tilt = clamp(pitch, -1.2, 0.48)
    const back = spec.back * Math.cos(tilt)
    // Swing wider when looking down at the hands. Keep the reticle aligned
    // with the eye ray at pickup distance, easing back after a pickup.
    const shoulder = spec.shoulder + smoothstep(-tilt, 0.25, 1.1) * 0.25
    focus = ready ? MathUtils.damp(focus, aimDistance, spec.ease, dt) : aimDistance
    desired.set(s * back + c * shoulder, spec.lift - spec.back * Math.sin(tilt),
      c * back - s * shoulder).add(bed ? controls.standPose.position : origin)
    if (bed) {
      // Start the move at the *constrained* shoulder position. Interpolating
      // from beyond a wall instead can snag the arm on the door mid-turn.
      origin.copy(controls.standPose.position)
      clearPath(desired)
      origin.copy(eye.position)
      desired.x = lerp(desired.x, bed.eye.x + 0.84, blend)
      desired.y = lerp(desired.y, spec.bedHeight, blend)
      desired.z = lerp(desired.z, bed.eye.z + 0.94, blend)
    }
    const aim = clamp(pitch, -1.45, 1.4)
    const depth = focus * Math.cos(aim)
    target.set(lerp(-s * depth, 0.65, blend), focus * Math.sin(aim) * (1 - blend),
      -c * depth * (1 - blend)).add(origin)

    clearPath(desired)
    const pos = follow.position
    // Smooth extension but immediately respect any new constraint (moving door).
    if (ready) pos.lerp(desired, 1 - Math.exp(-spec.ease * dt))
    else pos.copy(desired)
    clearPath(pos)
    ready = true
    follow.lookAt(target)
    return follow
  }
  return {
    cameraFor,
    toggle() { third = !third },
    // Start the shoulder camera from here, coming back through the doorway.
    seed(position) {
      follow.position.copy(position)
      ready = true
    },
    get thirdPerson() { return third },
  }
}
