import { MathUtils, PerspectiveCamera, SRGBColorSpace, Vector3, WebGLRenderTarget } from 'three'
import { door, furniture, homecoming as spec } from '../config.js'
import { createBalloon } from '../clown/balloon.js'
import { createClown } from '../clown/rig.js'
import { clown } from '../clown/settings.js'
import { lookingInMirror } from '../opening.js'

const { feed, mirror, balloon } = spec
const { lerp, smootherstep } = MathUtils

// Only the rear camera sees this layer. The monitor must not sample its
// own render target, and this camera never renders the mirror glass.
export function createFeed(renderer, scene, screen) {
  const [width, height] = feed.size
  const target = new WebGLRenderTarget(width, height, { colorSpace: SRGBColorSpace })
  const lens = new PerspectiveCamera(feed.angle, width / height, .03, 12)
  lens.layers.enable(furniture.dresser.mirror.bodyLayer)
  lens.layers.enable(feed.layer)
  lens.position.fromArray(feed.eye)
  lens.lookAt(...feed.aim)
  const desktop = screen.material.map
  screen.material.map = target.texture
  return {
    draw() {
      const previous = renderer.getRenderTarget()
      screen.visible = false
      try {
        renderer.setRenderTarget(target)
        renderer.render(scene, lens)
      } finally {
        renderer.setRenderTarget(previous)
        screen.visible = true
      }
    },
    dispose() {
      screen.material.map = desktop
      target.dispose()
    },
  }
}

// In the leaf's local coordinates, so the knot swings with the brass knob.
function tieBalloon(scene) {
  const leaf = scene.getObjectByName('doorLeaf')
  const knot = new Vector3(door.width - door.knobInset, door.knobHeight, door.knobDepth - door.hingeDepth)
  const red = createBalloon({ ...clown.balloon, string: balloon.string, wind: balloon.wind })
  leaf.add(red.object)
  return {
    update(dt) {
      // Keep the inflated end clear of the panel.
      red.position.z = Math.max(red.position.z, knot.z + balloon.gap)
      red.update(dt, knot)
    },
    dispose: red.dispose,
  }
}

export function createHomecoming({ scene, camera, renderer, screen, screenMiddle, ceilingLight, controls, desktop, checkpoint = () => {} }) {
  const stand = new Vector3(...spec.stand), beside = new Vector3(...mirror.besideChair)
  const glass = new Vector3(...mirror.stand), monitor = new Vector3(...screenMiddle)
  const close = monitor.clone()
  close.x -= feed.distance
  const shot = camera.clone(), start = camera.clone(), aim = camera.clone()
  const tint = screen.material.color.clone()
  const rear = new Vector3(...feed.eye), look = new Vector3(), direction = new Vector3()
  let phase = '', time = 0, gaze = 0, live, ghost, red

  function endFeed() {
    live.dispose()
    ghost.dispose()
    live = ghost = null
    screen.material.color.setScalar(0)
    checkpoint('mirror')
  }

  function change(next) {
    phase = next
    time = gaze = 0
    start.copy(camera, false)
    if (phase === 'feed') {
      checkpoint('feed')
      live = createFeed(renderer, scene, screen)
      screen.material.color.copy(tint)
      ghost = createClown()
      ghost.root.traverse(node => node.layers.set(feed.layer))
      scene.add(ghost.root)
    }
    if (phase === 'lean') {
      if (live) endFeed()
      controls.resumeRoom(0, 0)
    }
    if (phase === 'dark') {
      ghost.dispose()
      ghost = null
      ceilingLight.set(false)
    }
    if ((phase === 'balloon' || phase === 'door') && !red) {
      checkpoint('door')
      ceilingLight.set(true)
      screen.material.color.copy(tint)
      red = tieBalloon(scene)
      camera.position.fromArray(balloon.stand)
      camera.lookAt(...balloon.aim)
    }
    if (phase === 'open') desktop.pause(false)
  }

  function approachGlass(dt) {
    // Come around the chair and face the glass, even from a glancing view.
    const step = smootherstep(time, 0, mirror.step)
    if (start.position.z > beside.z && start.position.x < beside.x) {
      if (step < .5) camera.position.lerpVectors(start.position, beside, 2 * step)
      else camera.position.lerpVectors(beside, glass, 2 * step - 1)
    } else camera.position.lerpVectors(start.position, glass, step)
    aim.position.copy(glass)
    aim.lookAt(...mirror.aim)
    camera.quaternion.slerpQuaternions(start.quaternion, aim.quaternion, step)
    if (step < 1) return
    if (!ghost) {
      // Once he appears in the glass, a reload may go straight to lights up.
      checkpoint('balloon')
      ghost = createClown()
      ghost.root.traverse(node => node.layers.set(mirror.layer))
      scene.add(ghost.root)
    }
    const lean = smootherstep(time - mirror.step, 0, mirror.lean)
    const [x, z] = mirror.behind
    ghost.update(dt, {
      x, z, yaw: mirror.yaw, look: aim.position, size: mirror.scale, calm: true, sharp: true,
      hunch: mirror.bend * lean, kneel: mirror.kneel * lean, knock: [0, 0, mirror.tilt * lean],
    })
    if (lean === 1) change('dark')
  }

  return {
    get phase() { return phase },
    get locked() { return Boolean(phase && phase !== 'open') },
    get directing() { return this.locked && phase !== 'mirror' && phase !== 'door' },
    start(from = 'quiet') {
      controls.stand()
      controls.resumeRoom(0, 0)
      desktop.pause(true)
      ceilingLight.set(true)
      screen.material.color.setScalar(0)
      // Resume the live monitor without replaying the camera move. Never
      // restore a dark screen, a half-finished pose, or an open, empty portal.
      if (from === 'feed' || from === 'mirror') {
        camera.position.copy(stand)
        camera.lookAt(monitor)
        if (from === 'feed') change('feed')
        change('mirror')
      } else change(from)
    },
    update(dt, ready, doorway) {
      if (!phase || dt <= 0) return
      time += dt
      if (phase === 'quiet') {
        const t = smootherstep(time, 0, spec.walk)
        camera.position.lerpVectors(start.position, stand, t)
        aim.position.copy(stand)
        aim.lookAt(monitor)
        camera.quaternion.slerpQuaternions(start.quaternion, aim.quaternion, t)
        if (time >= spec.quiet) change('feed')
      }
      if (live) {
        const [x, z] = feed.corner
        const turn = phase === 'mirror' ? 1 : smootherstep(time, feed.move, feed.seconds - feed.move)
        look.lerpVectors(camera.position, rear, turn)
        ghost.update(dt, { x, z, yaw: Math.PI, look, size: feed.scale, calm: true })
      }
      if (phase === 'feed' && time >= feed.seconds) change('mirror')
      if (phase === 'mirror') {
        // Keep showing his movements until he looks away from the screen.
        if (live && camera.getWorldDirection(direction).dot(look.subVectors(monitor, camera.position).normalize()) < feed.glance) endFeed()
        gaze = lookingInMirror(camera) ? gaze + dt : 0
        if (gaze >= mirror.gaze) change('lean')
      } else if (phase === 'lean') approachGlass(dt)
      else if (phase === 'dark' && time >= spec.dark) change('balloon')
      if (red) red.update(dt)
      if (phase === 'balloon' && time >= balloon.reveal) change('door')
      if (phase === 'door' && ready) {
        if (!doorway.open) doorway.toggle()
        change('open')
      }
    },
    // Render after Cipe has moved for this frame. The shot approaches the
    // glass without moving his body into the desk or changing the user's FOV.
    cameraFor(normal) {
      if (!this.locked) return normal
      live?.draw()
      if (phase !== 'feed' && phase !== 'lean') return camera
      shot.copy(camera, false)
      if (phase === 'feed') {
        const t = smootherstep(Math.min(time, feed.seconds - time), 0, feed.move)
        shot.position.lerp(close, t)
        shot.position.y += feed.lift * Math.sin(Math.PI * t)
        shot.lookAt(monitor)
        shot.fov = lerp(camera.fov, feed.fov, t)
      } else shot.fov = lerp(camera.fov, mirror.fov, smootherstep(time, 0, mirror.step))
      shot.updateProjectionMatrix()
      return shot
    },
    leave() {
      if (!phase) return
      live?.dispose()
      ghost?.dispose()
      red?.dispose()
      live = ghost = red = null
      screen.material.color.copy(tint)
      ceilingLight.set(true)
      desktop.pause(false)
      phase = ''
    },
  }
}
