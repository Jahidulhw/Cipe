import { Color, DirectionalLight, Fog, HemisphereLight, MathUtils, PerspectiveCamera } from 'three'
import { createLens } from '../../blood/lens.js'
import { bay } from '../../config.js'
import { environment, finishes } from './render.js'
import { grass, landscape, water } from './land.js'
import { foliage } from './foliage.js'
import { architecture } from './city.js'
import { atmosphere } from './air.js'
import { createInterference } from './corruption.js'
import { pooled } from './gore.js'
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
  const lens = createLens()
  const interference = createInterference(renderer,uniforms,lens.uniforms)
  let gloom = 0, dusk = 0, cut = corruption.cut, breaking = false
  return {
    uniforms, lens,
    // How much blood Cipe steps in here once it has turned, besides the marks.
    bloody: (x,z) => pooled(x,z,uniforms.elapsed.value),
    // A cloud over the sun, from 0 to 1, before anything has happened.
    gloom(to) { gloom = to },
    // The day breaks. source is where the water turns first. In her story it
    // is slower, and the sky cracks from a direction, a unit vector.
    corrupt({ source = null, crack = null } = {}) {
      if (uniforms.elapsed.value >= 0) return
      uniforms.elapsed.value = 0
      if (source) uniforms.source.value.copy(source)
      if (!crack) return
      uniforms.crackAt.value.copy(crack)
      cut = corruption.slow
      breaking = true
    },
    // Return this same bay to daylight, including the retired leaf batches.
    restore() {
      uniforms.elapsed.value = -1
      uniforms.storm.value = uniforms.cracked.value = gloom = dusk = 0
      breaking = false
      trees.update(-1)
      float(uniforms.time.value)
      scene.fog = fog.clone()
      ambient.intensity = 2.12
      sunlight.intensity = 2.15
    },
    finishFrame:interference.draw, compile:interference.compile,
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
        // Never lighter again than the cloud it began under.
        const t = Math.max(dusk*corruption.gloom,MathUtils.smoothstep(uniforms.elapsed.value,0,cut))
        uniforms.storm.value = t
        if (breaking) uniforms.cracked.value = 1-(1-Math.min(1,uniforms.elapsed.value/corruption.breaks))**2.4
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
