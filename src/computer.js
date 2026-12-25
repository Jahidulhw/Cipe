import { Box3, MathUtils, Quaternion, Raycaster, Vector3 } from 'three'
import { computer, furniture } from './config.js'

// What a key does while he uses the PC: O leaves it, unless it is being typed
// into a text box. Esc only steps out of the box.
export function computerKey({ code, target, repeat, ctrlKey, metaKey, altKey }) {
  const typing = Boolean(target?.matches?.('input, textarea, [contenteditable]'))
  if (code === 'Escape') return typing ? 'blur' : 'ignore'
  return code === 'KeyO' && !typing && !(repeat || ctrlKey || metaKey || altKey) ? 'leave' : null
}

// Both the ray and the close-up use the actual curved glass after batching.
// Size the view at the nearer edges. Windows fit inside the shorter centre.
export function createComputerView(camera, screen) {
  const ray = new Raycaster(undefined, undefined, 0, computer.reach)
  const box = new Box3().setFromObject(screen, true)
  const { x: bow, y: height, z: width } = box.getSize(new Vector3())
  const rotation = new Quaternion().setFromAxisAngle(new Vector3(0, 1, 0), furniture.desk.yaw)
  const seat = box.getCenter(new Vector3())
  seat.add(new Vector3(0, 0, computer.distance - bow / 2).applyQuaternion(rotation))
  const edge = computer.distance - bow
  let origin = null
  let progress = 0
  let leaving = false

  function inView() {
    camera.getWorldPosition(ray.ray.origin)
    camera.getWorldDirection(ray.ray.direction)
    return ray.intersectObject(screen, false).length > 0
  }

  function enter() {
    if (origin || !inView()) return false
    origin = { eye: camera.position.clone(), rotation: camera.quaternion.clone(), zoom: camera.zoom }
    leaving = false
    return true
  }

  function update(dt) {
    if (!origin) return
    progress = MathUtils.clamp(progress + (leaving ? -dt : dt) / computer.ease, 0, 1)
    const k = MathUtils.smootherstep(progress, 0, 1)
    const span = Math.max(width / camera.aspect, height) / computer.frame
    const zoom = 2 * edge * Math.tan(MathUtils.degToRad(camera.fov / 2)) / span
    camera.position.lerpVectors(origin.eye, seat, k)
    camera.quaternion.slerpQuaternions(origin.rotation, rotation, k)
    camera.zoom = MathUtils.lerp(origin.zoom, zoom, k)
    camera.updateProjectionMatrix()
    if (!progress && leaving) origin = null
    return {
      width: width / (span * camera.aspect),
      height: height / span * edge / computer.distance,
    }
  }

  return {
    inView, enter, update,
    leave() { leaving = true },
    get active() { return Boolean(origin) },
    get focused() { return !leaving && progress === 1 },
    get using() { return Boolean(origin) && !leaving },
  }
}
