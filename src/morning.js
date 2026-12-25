import { MathUtils, Quaternion, Vector3 } from 'three'
import { furniture, morning } from './config.js'

// The opening shot watches Cipe from the side of the bed. The eye camera still
// follows the normal bed-to-standing pose and ends up looking at the switch.
// lit: the light was already on when he last played, so it stays on.
export function startMorning({ camera, controls, scene, ceilingLight, alarm, lit = false }) {
  const plate = scene.getObjectByName('lightSwitch').getWorldPosition(new Vector3())
  const projected = new Vector3()
  const startLook = new Quaternion()
  const startPosition = new Vector3(...morning.stand)
  const closeUp = new Vector3(...morning.switchView)
  const closeLook = new Quaternion()
  const shot = camera.clone()
  shot.layers.enable(furniture.dresser.mirror.bodyLayer)
  shot.fov = morning.fov
  shot.position.fromArray(morning.camera)
  shot.lookAt(...morning.focus)
  shot.updateProjectionMatrix()
  const fade = document.getElementById('wake-fade')
  const objective = document.getElementById('objective')
  let time = 0
  let ringing = false
  let rising = false
  let awake = false
  let done = false
  let pullingBack = false
  let blend = 0
  camera.position.copy(startPosition)
  camera.lookAt(plate)
  ceilingLight.set(lit)
  controls.lieDown(true)
  document.body.classList.add('waking')
  fade.style.opacity = 1

  return {
    get waking() { return !awake },
    get asleep() { return !rising },
    get complete() { return done },
    pause(paused) { if (ringing) alarm?.pause(paused) },
    update(dt) {
      if (done && blend === 1) return
      if (!awake) {
        if (!ringing) {
          alarm?.start()
          ringing = true
        }
        time += dt
        if (!rising && time >= morning.riseAt) {
          rising = true
          controls.getUp(morning.riseTime)
        }
        if (rising && !controls.resting()) {
          alarm?.stop()
          ringing = false
          awake = true
          time = 0
          // The shelf overhang hides the toggle at standing height. Glance under
          // it until the first movement or interaction, then return to the player.
          startLook.copy(camera.quaternion)
          shot.layers.disable(furniture.dresser.mirror.bodyLayer)
          shot.position.copy(closeUp)
          shot.lookAt(plate)
          closeLook.copy(shot.quaternion)
          document.body.classList.remove('waking')
          objective.hidden = lit
        }
      } else time += dt
      const open = 1 - MathUtils.smoothstep(time, 0, morning.blink)
      const cut = awake ? 0 : MathUtils.smoothstep(time - morning.riseAt, morning.riseTime - morning.blink, morning.riseTime)
      fade.style.opacity = Math.max(open, cut)
      if (awake && !done && ceilingLight.on) {
        done = true
        objective.hidden = true
        fade.style.opacity = 0
      }
      if (awake) {
        if (done || camera.position.distanceToSquared(startPosition) > 1e-6 ||
          camera.quaternion.angleTo(startLook) > 0.01) pullingBack = true
        if (pullingBack) blend = Math.min(1, blend + dt / morning.pullBack)
      }
    },
    cameraFor(view) {
      if (blend === 1 && done) return view
      if (shot.aspect !== camera.aspect) {
        shot.aspect = camera.aspect
        shot.updateProjectionMatrix()
      }
      if (!awake) return shot
      if (blend < 1) {
        const t = MathUtils.smootherstep(blend, 0, 1)
        shot.position.lerpVectors(closeUp, view.position, t)
        shot.quaternion.slerpQuaternions(closeLook, view.quaternion, t)
        shot.fov = MathUtils.lerp(morning.fov, view.fov, t)
        shot.updateProjectionMatrix()
        view = shot
      }
      if (!done) {
        view.updateMatrixWorld()
        projected.copy(plate).project(view)
        const visible = Math.abs(projected.x) < .8 && Math.abs(projected.y) < .7 && Math.abs(projected.z) < 1
        objective.classList.toggle('aimed', visible)
        objective.style.left = visible ? (1 + projected.x) * 50 + '%' : '50%'
        objective.style.top = visible ? (1 - projected.y) * 50 + '%' : '16%'
        objective.querySelector('kbd').hidden = !ceilingLight.reachable(camera)
      }
      return view
    },
  }
}
