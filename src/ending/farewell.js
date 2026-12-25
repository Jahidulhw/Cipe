import { DoubleSide, MathUtils, Mesh, MeshBasicMaterial, PerspectiveCamera, PlaneGeometry } from 'three'
import { world } from '../config.js'
import { distance } from './memories.js'

const { smoothstep } = MathUtils

// Sitting and standing are the same poses and inputs as at the nap bench.
// The camera includes Cipe even if the fight was played in first person.
export function createFarewell({ place, site, body, built, renderer, voice, speaker, change }) {
  const { at, yaw } = site, { elevation } = place
  const seat = at(-0.4, -0.83), door = at(4.7, -0.83)
  seat.y = elevation(seat.x, seat.z) + 0.09
  door.y = elevation(door.x, door.z)
  door.name = 'Home'
  const camera = new PerspectiveCamera(44, 1, 0.03, world.far)
  const { root } = built.door
  const { width, height } = world.door
  // The portal here leads straight to the credits. It never draws the room.
  const opening = new Mesh(new PlaneGeometry(width, height), new MeshBasicMaterial({
    color: '#fff6ee', side: DoubleSide, toneMapped: false,
  }))
  opening.position.set(0, height / 2, -0.04)
  root.add(opening)
  root.visible = false
  let giggle = false

  function sit(flower) {
    body.put = { ...at(-0.65, -0.83), look: flower }
    body.seat = { ...seat, yaw }
    body.still = false
    body.pressed = false
    change('sit')
  }

  function update(phase, time, dt, cipe, view, hud, flower) {
    if (phase === 'sit') {
      body.dark = 1 - smoothstep(time, 0, 1.3)
      body.look = { ...flower, ease: 3 }
      if (body.seat) return
      body.dark = 0
      root.position.set(door.x, door.y, door.z)
      root.rotation.y = yaw + Math.PI
      root.visible = true
      change('door')
    } else if (phase === 'door') {
      const middle = { ...door, y: door.y + height / 2 }
      body.look = time < 1.15 ? { ...middle, ease: 5 } : null
      const near = distance(cipe, door)
      hud.update(view, near > 2 ? middle : null)
      body.ask = near < 1.9 ? 'Go home' : ''
      if (near < 0.65 || (body.ask && body.pressed)) {
        body.still = true
        body.ask = ''
        hud.update(view)
        change('leave')
      }
      body.pressed = false
    } else if (phase === 'leave') {
      body.dark = smoothstep(time, 0, 1.4)
      if (body.dark === 1) {
        root.visible = false
        change('credits')
      }
    } else if (phase === 'credits') {
      if (hud.credits(time)) {
        speaker.silence(1.2)
        change('flower')
      }
    } else if (phase === 'flower') {
      // No caption or music competing with this one last, small sound.
      body.dark = 1 - smoothstep(time, 0.8, 2)
      if (!giggle && time >= 3.8) {
        voice.say('giggle-1')
        giggle = true
      }
      voice.update(dt, flower, flower, yaw)
      if (giggle && !voice.speaking && voice.quiet > 0.35) {
        body.dark = 1
        change('black')
      }
    }
  }

  function draw(phase, time, aspect, flower) {
    // The ordinary encounter remains sealed. Override its lock on every
    // drawn frame, including the still frame when pausing or resizing.
    if (root.visible) built.door.update(time, false)
    if (phase === 'black' || phase === 'credits') return true
    if (phase !== 'sit' && phase !== 'flower') return false
    const { x, y, z } = flower
    camera.aspect = aspect
    if (phase === 'sit') {
      const eye = at(-2.85, 0.72)
      camera.layers.enable(1)
      camera.fov = 42
      camera.position.set(eye.x, y + 0.86, eye.z)
      camera.lookAt(x - 0.5, y + 0.19, z - 0.35)
    } else {
      camera.layers.disable(1)
      camera.fov = 29
      const t = smoothstep(time, 0, 5)
      camera.position.set(x + 0.28, y + 0.48, z + 0.88 - 0.14 * t)
      camera.lookAt(x, y - 0.05, z)
    }
    camera.updateProjectionMatrix()
    renderer.render(built.scene, camera)
    return true
  }
  return { sit, update, draw, door }
}
