import { Box3, MathUtils, Ray, Vector3 } from 'three'
import { avatar, furniture, room } from './config.js'

const spec = avatar.camera
const inset = spec.margin + room.baseDepth
const limit = new Box3(
  new Vector3(-room.width / 2 + inset, spec.margin, -room.depth / 2 + inset),
  new Vector3(room.width / 2 - inset, room.height - inset, room.depth / 2 - inset),
)

// Camera clearance includes things above the floor collision boxes.
function bounds(box, { x, z, w, d, bottom, top, name }) {
  if (name === 'desk') top = furniture.desk.h + furniture.desk.monitorHeight
  if (name === 'bed') top = furniture.bed.footHigh
  box.min.set(x - w / 2, bottom, z - d / 2)
  box.max.set(x + w / 2, top, z + d / 2)
  return box.expandByScalar(spec.margin)
}

// Keep the eye camera authoritative for controls, reach, and the PC close-up.
// A separate lens can move around the player without pushing the player around.
export function createViews(eye, obstacles) {
  const follow = eye.clone()
  follow.layers.enable(furniture.dresser.mirror.bodyLayer)
  const boxes = obstacles.map(solid => bounds(new Box3(), solid))
  const door = obstacles.findIndex(solid => solid.name === 'coats')
  const ray = new Ray()
  const hit = new Vector3()
  const target = new Vector3()
  const offset = new Vector3()
  let third = false

  function clearPath(origin, end) {
    limit.clampPoint(end, end)
    if (door >= 0) bounds(boxes[door], obstacles[door])
    ray.origin.copy(origin)
    // Slide the arm along the first face hit. Recheck the shortened segment
    // for a second obstacle at corners, e.g. where the desk meets the mirror.
    for (let pass = 0; pass < 3; pass++) {
      ray.direction.subVectors(end, origin).normalize()
      let distance = end.distanceToSquared(origin)
      let axis = null, edge = 0
      for (const box of boxes) {
        if (box.containsPoint(origin) || !ray.intersectBox(box, hit)) continue
        const d = hit.distanceToSquared(origin)
        if (d + 1e-7 >= distance) continue
        distance = d
        for (const key of ['x', 'y', 'z']) {
          const face = ray.direction[key] > 0 ? box.min[key] : box.max[key]
          if (Math.abs(hit[key] - face) < 1e-6) {
            axis = key
            edge = face
            break
          }
        }
      }
      if (!axis) break
      end[axis] = edge
    }
    return end
  }

  function cameraFor(controls, atPC) {
    if (!third || atPC || controls.changingPose) return eye
    if (follow.aspect !== eye.aspect) {
      follow.aspect = eye.aspect
      follow.updateProjectionMatrix()
    }
    const pos = follow.position
    if (controls.bedPose) {
      pos.copy(eye.position)
      pos.x += 0.84
      pos.y = spec.bedHeight
      pos.z += 0.94
      target.copy(eye.position)
      target.x += 0.65
    } else {
      eye.getWorldDirection(target).multiplyScalar(spec.focus).add(eye.position)
      const pitch = MathUtils.clamp(eye.rotation.x, -1, 0.5)
      const back = spec.back * Math.cos(pitch)
      const c = Math.cos(eye.rotation.y), s = Math.sin(eye.rotation.y)
      offset.set(s * back + c * spec.shoulder, spec.lift - spec.back * Math.sin(pitch),
        c * back - s * spec.shoulder)
      pos.copy(eye.position).add(offset)
      clearPath(eye.position, pos)
      // If a wall is directly behind the head, lift above the shoulder.
      const space = pos.distanceTo(eye.position)
      if (space < spec.minDistance) {
        pos.y = eye.position.y + spec.minDistance
        clearPath(eye.position, pos)
        if (pos.distanceTo(eye.position) < spec.minDistance * 0.8) return eye
      }
    }
    follow.lookAt(target)
    return follow
  }
  return {
    cameraFor,
    toggle() { third = !third },
    get thirdPerson() { return third },
  }
}
