import { AdditiveBlending, MathUtils, Mesh, MeshBasicMaterial, PlaneGeometry, Vector3 } from 'three'
import { keepsake as carried } from '../config.js'
import { guide } from '../guide/settings.js'
import { createVoice } from '../guide/voice.js'
import { createFlower, glowTexture } from '../models/flower.js'
import { createLight } from './light.js'

const { lerp, smootherstep } = MathUtils
const { min, sin } = Math

// Her flower, planted where she died. It hums her tune, and it is all there is
// of her on later trips. music is the map's, which gives way to it close by.
export function createBloom({ scene, place, sounds, music = null, settings = guide }) {
  const { after: spec, voice: usual, tune } = settings, { loss: at } = place
  const { volume, near, fade, beat, mood } = spec.hum
  const voice = createVoice({
    sounds, duck: (level, ease) => music?.duck?.(level, ease),
    settings: { ...settings, voice: { ...usual, volume, near, fade, hum: 1 }, tune: { ...tune, beat, mood } },
  })
  const floor = place.elevation(at.x, at.z)
  const flower = createFlower({ toneMapped: false, height: spec.height, daylight: spec.daylight })
  const { object, height } = flower, light = createLight({ scene })
  object.position.set(at.x, floor - 0.02, at.z)
  // Its light on the grass, lying along the slope.
  const pool = new Mesh(new PlaneGeometry(1, 1), new MeshBasicMaterial({ map: glowTexture(), color: '#8ff5ff', transparent: true, depthWrite: false, blending: AdditiveBlending, toneMapped: false, opacity: 0 }))
  const rise = (x, z) => place.elevation(at.x + x, at.z + z) - place.elevation(at.x - x, at.z - z)
  pool.position.set(at.x, floor + 0.07, at.z)
  pool.quaternion.setFromUnitVectors(new Vector3(0, 0, 1), new Vector3(-rise(0.5, 0), 1, -rise(0, 0.5)).normalize())
  pool.scale.setScalar(spec.glow)
  scene.add(object, pool)
  const heart = { x: at.x, y: floor + height * spec.size, z: at.z }
  let time = 0, grown = false, frames = 0, size = 1

  return {
    at: heart, voice,
    hush: false, // it doesn't hum while her tune is played
    prepare: pause => voice.prepare(pause, ['hum']),
    get grown() { return grown },
    // small is as he held it. It grows from there.
    begin({ small = false } = {}) {
      grown = true
      size = small ? 0 : 1
    },
    // cipe is his head, and yaw the way he faces.
    update(dt, cipe, yaw) {
      // Drawn a few times before it is needed, too small to see.
      const waits = !grown && frames++ < 4
      object.visible = pool.visible = grown || waits
      if (grown) size = min(1, size + dt / spec.grows)
      const u = smootherstep(size, 0, 1), full = lerp(carried.height / spec.height, spec.size, u)
      object.scale.setScalar(waits ? 0.0001 : full)
      flower.head.scale.setScalar(lerp(1, spec.head, u))
      if (!grown || dt <= 0) return
      time += dt
      const [far, speed] = spec.sway, breath = 0.86 + 0.14 * sin(time * 1.9)
      object.rotation.set(far * sin(time * speed), 0.6, far * 0.7 * sin(time * speed * 0.71 + 1))
      flower.update(dt)
      flower.shine(breath * 1.15)
      pool.material.opacity = spec.light * breath * u
      light.update(dt, spec.light * u, heart)
      voice.hum(!this.hush)
      voice.update(dt, heart, cipe, yaw)
    },
    pause: on => voice.pause(on),
    leave() {
      voice.stop(0.05)
      object.removeFromParent()
      pool.removeFromParent()
      flower.dispose()
      pool.geometry.dispose()
      pool.material.dispose()
      light.dispose()
    },
  }
}
