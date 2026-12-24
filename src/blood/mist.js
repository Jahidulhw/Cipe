import { DynamicDrawUsage, InstancedBufferAttribute, InstancedBufferGeometry, MathUtils, Mesh, PlaneGeometry, ShaderMaterial, Vector3 } from 'three'
import { grimeTexture } from '../clown/paint.js'
import { blood } from './settings.js'

const { lerp } = MathUtils
const { exp, PI } = Math

// A fine mist where something bursts. It spreads, sinks a little and is gone
// in a moment. All of it is one draw.
export function createMist({ scene, random = Math.random, spec = blood.mist }) {
  const geometry = new InstancedBufferGeometry(), sheet = new PlaneGeometry(2, 2)
  geometry.setIndex(sheet.index)
  geometry.setAttribute('position', sheet.attributes.position)
  const [place, form] = ['place', 'form'].map(name => {
    const attribute = new InstancedBufferAttribute(new Float32Array(spec.most * 4), 4).setUsage(DynamicDrawUsage)
    geometry.setAttribute(name, attribute)
    return attribute
  })
  const paint = new ShaderMaterial({
    transparent: true, depthWrite: false, toneMapped: false, clipping: true,
    uniforms: { grime: { value: grimeTexture() } },
    vertexShader: `
      #include <clipping_planes_pars_vertex>
      attribute vec4 place, form;
      varying vec2 at;
      varying vec3 what;
      void main() {
        // place: where, and how big. form: which way up, how much is left, and
        // which part of the noise.
        at = position.xy;
        what = form.yzw;
        float s = sin(form.x), c = cos(form.x);
        vec4 mvPosition = viewMatrix*vec4(place.xyz,1.);
        mvPosition.xy += mat2(c,s,-s,c)*at*place.w;
        gl_Position = projectionMatrix*mvPosition;
        #include <clipping_planes_vertex>
      }`,
    fragmentShader: `
      #include <clipping_planes_pars_fragment>
      uniform sampler2D grime;
      varying vec2 at;
      varying vec3 what;
      void main() {
        #include <clipping_planes_fragment>
        float r = length(at);
        float n = texture2D(grime,at*.21+what.y*vec2(3.7,1.9)).r*.62+texture2D(grime,at*.62+what.y*vec2(1.3,5.1)).r*.38;
        // It comes apart as it thins out.
        float cover = smoothstep(.62-.3*what.x,1.02-.3*what.x,n+.52*(1.-r))*smoothstep(1.,.7,r)*what.x;
        if (cover < .01) discard;
        gl_FragColor = vec4(mix(vec3(.24,.012,.016),vec3(.12,.003,.006),cover),cover*what.z);
      }`,
  })
  const mesh = new Mesh(geometry, paint)
  mesh.name = 'bloodMist'
  mesh.frustumCulled = false
  mesh.renderOrder = 4
  scene.add(mesh)
  const all = Array.from({ length: spec.most }, () => ({ at: new Vector3(), go: new Vector3(), size: 0, turn: 0, seed: 0, age: 1, life: 1 }))
  let next = 0, frames = 0
  return {
    // way is where most of it goes, if anywhere.
    puff(at, { way = null, count = 1, size = 1, speed = 1.5 } = {}) {
      for (let i = 0; i < count; i++) {
        const one = all[next]
        next = (next + 1) % all.length
        one.go.set(random() - 0.5, random() - 0.35, random() - 0.5).multiplyScalar(way ? 0.9 : 1.7)
        if (way) one.go.add(way)
        one.go.multiplyScalar(speed)
        one.at.copy(at).addScaledVector(one.go, 0.04)
        Object.assign(one, { size: size * lerp(...spec.size, random()), turn: random() * 2 * PI, seed: random(), age: 0, life: lerp(...spec.life, random()) })
      }
    },
    update(dt) {
      if (frames < 4) frames++
      let n = 0
      for (const one of all) {
        if ((one.age += dt) >= one.life) continue
        const { at, go, size, turn, seed } = one, k = one.age / one.life
        go.multiplyScalar(exp(-4 * dt))
        go.y -= 0.8 * dt
        at.addScaledVector(go, dt)
        place.setXYZW(n, at.x, at.y, at.z, size * lerp(0.55, spec.grows, 1 - (1 - k) ** 2.4))
        form.setXYZW(n++, turn, 1 - k, seed, spec.thick)
      }
      geometry.instanceCount = n
      mesh.visible = n > 0 || frames < 4
      if (!n) return
      for (const attribute of [place, form]) {
        attribute.clearUpdateRanges()
        attribute.addUpdateRange(0, n * 4)
        attribute.needsUpdate = true
      }
    },
    clear() {
      for (const one of all) one.age = one.life
    },
    dispose() {
      mesh.removeFromParent()
      geometry.dispose()
      sheet.dispose()
      paint.dispose()
    },
  }
}
