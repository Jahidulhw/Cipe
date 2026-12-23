import { DirectionalLight, Fog, HemisphereLight, PerspectiveCamera } from 'three'
import { bay } from '../../config.js'
import { environment, finishes } from './render.js'
import { grass, landscape, water } from './land.js'
import { foliage } from './foliage.js'
import { architecture } from './city.js'
import { atmosphere } from './air.js'

export const lowGraphics = new URLSearchParams(globalThis.location?.search).get('graphics') === 'low'

export async function buildBay(scene, layout, renderer, pause) {
  const env = await environment(scene, lowGraphics)
  const {uniforms} = env
  const paint = finishes(uniforms)
  const city = architecture(scene,uniforms,paint,lowGraphics)
  const trees = foliage(scene,layout,uniforms,paint,lowGraphics)
  city.skyline()
  await pause()
  await landscape(scene,layout,uniforms,pause,lowGraphics)
  city.sunleaf(trees.plant)
  city.conservatories()
  city.tideHall(trees.plant)
  const spin = city.windFarm()
  city.flush()
  await pause()
  trees.groves()
  trees.flush()
  await renderer.compileAsync(scene,new PerspectiveCamera())
  env.capture(renderer)
  await pause()
  trees.flowers()
  trees.flush()
  water(scene,uniforms)
  grass(scene,uniforms,lowGraphics)
  const float = atmosphere(scene,uniforms,paint,lowGraphics)
  scene.fog = new Fog(0xafecff,40,240)
  scene.add(new HemisphereLight(0xecfaff,0x93aa81,2.12))
  const sunlight = new DirectionalLight(0xfff8ec,2.15)
  sunlight.position.set(...bay.sun)
  scene.add(sunlight)
  return {
    update(dt) {
      uniforms.time.value += dt
      spin(dt)
      float(uniforms.time.value)
    },
    dispose:env.dispose,
  }
}
