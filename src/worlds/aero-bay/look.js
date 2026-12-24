import { Color, DirectionalLight, Fog, HemisphereLight, MathUtils, PerspectiveCamera } from 'three'
import { bay } from '../../config.js'
import { environment, finishes } from './render.js'
import { grass, landscape, water } from './land.js'
import { foliage } from './foliage.js'
import { architecture } from './city.js'
import { atmosphere } from './air.js'
import { createInterference } from './corruption.js'
import { landmarks } from './props.js'

export async function buildLook(scene, layout, renderer, pause, lowGraphics) {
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
  landmarks(scene,uniforms,paint,lowGraphics)
  water(scene,uniforms)
  grass(scene,uniforms,lowGraphics)
  const float = atmosphere(scene,uniforms,paint,lowGraphics)
  scene.fog = new Fog(0xafecff,40,240)
  const ambient = new HemisphereLight(0xecfaff,0x93aa81,2.12)
  const sunlight = new DirectionalLight(0xfff8ec,2.15)
  sunlight.position.set(...bay.sun)
  scene.add(ambient,sunlight)
  const {corruption} = bay
  const fog = scene.fog.clone(), grey = new Color(corruption.fog.color)
  const interference = createInterference(renderer,uniforms)
  let gloom = 0, dusk = 0
  return {
    uniforms,
    // A cloud over the sun, from 0 to 1, before anything has happened.
    gloom(to) { gloom = to },
    corrupt() {
      if (uniforms.elapsed.value < 0) uniforms.elapsed.value = 0
    },
    finishFrame:interference.draw,
    update(dt) {
      uniforms.time.value += dt
      if (uniforms.elapsed.value < 0 && (gloom || dusk)) {
        dusk = MathUtils.damp(dusk,gloom,1.6,dt)
        uniforms.storm.value = dusk*corruption.gloom
        ambient.intensity = MathUtils.lerp(2.12,1.5,dusk)
        sunlight.intensity = MathUtils.lerp(2.15,1.1,dusk)
      }
      if (uniforms.elapsed.value >= 0) {
        uniforms.elapsed.value += dt
        trees.update(uniforms.elapsed.value)
        const t = MathUtils.smoothstep(uniforms.elapsed.value,0,corruption.cut)
        uniforms.storm.value = t
        ambient.intensity = MathUtils.lerp(2.12,corruption.ambient,t)
        sunlight.intensity = MathUtils.lerp(2.15,corruption.key,t)
        scene.fog.color.lerpColors(fog.color,grey,t)
        scene.fog.near = MathUtils.lerp(fog.near,corruption.fog.near,t)
        scene.fog.far = MathUtils.lerp(fog.far,corruption.fog.far,t)
      }
      spin(dt*(1-uniforms.storm.value))
      float(uniforms.time.value)
    },
    dispose() {
      interference.dispose()
      trees.dispose()
      env.dispose()
    },
  }
}
