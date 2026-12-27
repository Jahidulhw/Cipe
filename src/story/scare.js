import { DirectionalLight, Group, HemisphereLight, MathUtils, PerspectiveCamera, Scene } from 'three'
import { escape } from '../config.js'

const spec = escape.scare

// At the start he is still looking at the balloon, facing away from home.
// Arm on the way out of that pose, once he has actually looked towards home.
export function createScare(trigger, fired = false) {
  let headingHome = false, left = 0
  return {
    get active() { return left > 0 },
    get progress() { return 1 - left / spec.duration },
    update(dt, eye, yaw, door) {
      if (dt <= 0) return
      if (fired) {
        left = Math.max(0, left - dt)
        return
      }
      const dx = door.x - eye.x, dz = door.z - eye.z, distance = Math.hypot(dx, dz)
      const along = -Math.sin(yaw) * dx - Math.cos(yaw) * dz
      if (along > spec.facing * distance) headingHome = true
      if (distance > spec.approach && !(headingHome && along < spec.behind * distance)) return
      fired = true
      left = spec.duration
      trigger()
    },
  }
}

// His real head and paint, drawn once more in front of either lens. Nothing
// moves in the horde and this image has no hit box, attack or light flashes.
export function createCloseUp(rig, renderer) {
  const scene = new Scene(), camera = new PerspectiveCamera(spec.fov, 1, .01, 2)
  const head = rig.bones.head.clone(), pivot = new Group()
  head.rotation.set(0, 0, 0)
  head.position.set(0, rig.shape.parts.head.pivot.y - rig.shape.eyes + spec.belowEyes, 0)
  pivot.add(head)
  const key = new DirectionalLight(0xffdfd7, 2.6)
  key.position.set(-.7, -.6, 1)
  scene.add(pivot, key, new HemisphereLight(0xb6ccff, 0x7b2935, 1.3))
  renderer.compileAsync(scene, camera)
  return (progress, aspect) => {
    camera.aspect = aspect
    camera.updateProjectionMatrix()
    pivot.position.z = -MathUtils.lerp(...spec.depth, MathUtils.smoothstep(progress, 0, spec.lunge))
    pivot.rotation.z = MathUtils.lerp(...spec.tilt, progress)
    const auto = renderer.autoClear
    renderer.autoClear = false
    try {
      renderer.clearDepth()
      renderer.render(scene, camera)
    } finally {
      renderer.autoClear = auto
    }
  }
}
