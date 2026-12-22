import { Vector3 } from 'three'
import { fan, lighting } from './config.js'

// Scales the soft spill on the ceiling plaster around the fan ring.
export const ceilingGlow = { value: 1 }

// The ceiling ring is the main light. The wall switch by the door turns it
// off: the direct light, the ring's glow, and the share of the baked bounce
// light and reflections that came from it.
export function createCeilingLight(scene) {
  const lamp = scene.getObjectByName('ceilingLight')
  const ring = scene.getObjectByName('bulb')
  const rotor = scene.getObjectByName('rotor')
  const lever = scene.getObjectByName('toggle')
  const plate = scene.getObjectByName('lightSwitch')
  const glow = ring.material.color.clone()
  const power = lamp.intensity
  const reflection = scene.environmentIntensity
  const baked = new Map()
  scene.traverse(mesh => {
    if (mesh.isMesh && mesh.material.lightMap) baked.set(mesh.material, mesh.material.lightMapIntensity)
  })
  // The blades are tinted by the ring's light from below.
  const blades = new Map()
  rotor.traverse(mesh => {
    if (mesh.isMesh && mesh.material.emissive) blades.set(mesh.material, mesh.material.emissive.clone())
  })
  const target = new Vector3()
  const look = new Vector3()
  let on = true

  function set(value) {
    on = value
    const level = on ? 1 : lighting.dark
    lamp.intensity = on ? power : 0
    ring.material.color.copy(glow).multiplyScalar(on ? 1 : 0.035)
    ceilingGlow.value = on ? 1 : 0
    scene.environmentIntensity = reflection * level
    for (const [material, intensity] of baked) material.lightMapIntensity = intensity * level
    for (const [material, tint] of blades) material.emissive.copy(tint).multiplyScalar(on ? 1 : 0.15)
    lever.rotation.x = on ? -0.48 : 0.48
  }

  // The player must stand close to the switch and roughly face it.
  function reachable(camera) {
    plate.getWorldPosition(target).sub(camera.position)
    const distance = target.length()
    camera.getWorldDirection(look)
    return distance < fan.reach && look.dot(target) / distance > 0.8
  }

  return {
    set,
    get on() { return on },
    reachable,
    update(dt) { rotor.rotation.y += fan.speed * dt },
  }
}
