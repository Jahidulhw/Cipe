import { DirectionalLight, HemisphereLight, MathUtils } from 'three'
import { clownHunt, yard } from '../../config.js'
import { builder, sunlight } from './render.js'
import { paint, span } from './paint.js'
import { school } from './school.js'
import { fixtures } from './fixtures.js'
import { leafSpray, trees } from './trees.js'

export async function buildLook(scene, layout, renderer, pause, low) {
  const textures = await paint(layout,low,pause)
  textures.leaf = leafSpray()
  const b = builder(scene,textures,low)
  b.add(b.pane,'ground',0xffffff,0,0,0,span,span,1,0,-Math.PI/2)
  school(b,layout)
  fixtures(b,layout)
  await pause()
  trees(b,low)
  b.flush()
  await pause()
  const shade = sunlight(scene,renderer,b.uniforms,b.size)
  b.sky()

  // Shared characters, drops and the portal respond to the same change of light.
  const ambient = new HemisphereLight(0xe8efff,0xc9b89f,1.65)
  const key = new DirectionalLight(0xffebcc,1.95)
  key.position.copy(b.uniforms.sun.value)
  scene.add(ambient,key)
  let elapsed = 0, hunting = false
  return {
    uniforms: b.uniforms,
    blackout(amount) {
      b.uniforms.blackout.value = amount
      const t = b.uniforms.dusk.value
      ambient.intensity = MathUtils.lerp(1.65 - .55*t, clownHunt.ambient, amount)
      key.intensity = MathUtils.lerp(1.95 - 1.51*t, clownHunt.key, amount)
    },
    dusk() { hunting = true },
    update(dt) {
      if (!hunting || elapsed >= yard.duskSeconds) return
      elapsed += dt
      const t = MathUtils.smoothstep(elapsed,0,yard.duskSeconds)
      b.uniforms.dusk.value = t
      ambient.intensity = 1.65 - .55*t
      key.intensity = 1.95 - 1.51*t
      key.color.setRGB(1-.46*t,.83-.25*t,.6+.4*t)
    },
    dispose() {
      shade.dispose()
      b.dispose()
    },
  }
}
