import {
  AdditiveBlending, Color, DynamicDrawUsage, InstancedBufferAttribute, InstancedBufferGeometry, InstancedMesh, MathUtils, Matrix4, Mesh, MeshPhongMaterial, PlaneGeometry,
  Quaternion, ShaderMaterial, TetrahedronGeometry, Vector3,
} from 'three'
import { grimeTexture } from '../clown/paint.js'
import { truck } from './settings.js'

const { lerp } = MathUtils
const { exp, max, min, PI, sqrt } = Math

// A sheet that always faces the camera, once for each of its places.
function sheets(scene, names, most, paint, order) {
  const geometry = new InstancedBufferGeometry(), sheet = new PlaneGeometry(2, 2)
  geometry.setIndex(sheet.index)
  geometry.setAttribute('position', sheet.attributes.position)
  const attributes = names.map(name => {
    const attribute = new InstancedBufferAttribute(new Float32Array(most * 4), 4).setUsage(DynamicDrawUsage)
    geometry.setAttribute(name, attribute)
    return attribute
  })
  const mesh = new Mesh(geometry, paint)
  mesh.frustumCulled = false
  mesh.renderOrder = order
  scene.add(mesh)
  return {
    mesh, attributes,
    draw(count) {
      geometry.instanceCount = count
      for (const attribute of count ? attributes : []) {
        attribute.clearUpdateRanges()
        attribute.addUpdateRange(0, count * 4)
        attribute.needsUpdate = true
      }
    },
    dispose() {
      mesh.removeFromParent()
      geometry.dispose()
      sheet.dispose()
      paint.dispose()
    },
  }
}

const smokePaint = dusk => new ShaderMaterial({
  transparent: true, depthWrite: false, toneMapped: false, clipping: true,
  uniforms: { grime: { value: grimeTexture() }, dusk },
  vertexShader: `
    #include <clipping_planes_pars_vertex>
    attribute vec4 place, form, tone;
    varying vec2 at;
    varying vec3 what;
    varying vec4 color;
    void main() {
      // place: where, and how big. form: which way up, how much is left, which
      // part of the noise, and how far it is from the eye before it shows.
      at = position.xy;
      what = form.yzw;
      color = tone;
      float s = sin(form.x), c = cos(form.x);
      vec4 mvPosition = viewMatrix*vec4(place.xyz,1.);
      mvPosition.xy += mat2(c,s,-s,c)*at*place.w;
      gl_Position = projectionMatrix*mvPosition;
      #include <clipping_planes_vertex>
    }`,
  fragmentShader: `
    #include <clipping_planes_pars_fragment>
    uniform sampler2D grime;
    uniform float dusk;
    varying vec2 at;
    varying vec3 what;
    varying vec4 color;
    void main() {
      #include <clipping_planes_fragment>
      float r = length(at);
      float n = texture2D(grime,at*.19+what.y*vec2(3.7,1.9)).r*.6+texture2D(grime,at*.55+what.y*vec2(1.3,5.1)).r*.4;
      // It comes apart as it thins out, and is brighter on top.
      float cover = smoothstep(.55-.3*what.x,1.05-.3*what.x,n+.55*(1.-r))*smoothstep(1.,.6,r);
      cover *= color.a*smoothstep(0.,.25,what.x);
      if (cover < .008) discard;
      vec3 light = mix(vec3(1.02,1.,.96),vec3(.4,.43,.58),dusk)*(.8+.22*at.y+.25*(n-.5));
      gl_FragColor = vec4(color.rgb*light,cover);
    }`,
})
const sparkPaint = () => new ShaderMaterial({
  transparent: true, depthWrite: false, toneMapped: false, clipping: true, blending: AdditiveBlending,
  vertexShader: `
    #include <clipping_planes_pars_vertex>
    attribute vec4 place, form;
    varying vec2 at;
    varying float heat;
    void main() {
      // A streak along the way it flies: form is that way and its brightness.
      at = position.xy;
      heat = form.w;
      vec4 mvPosition = viewMatrix*vec4(place.xyz,1.);
      vec3 way = mat3(viewMatrix)*form.xyz;
      vec2 along = length(way.xy) > .0001 ? normalize(way.xy) : vec2(1.,0.);
      float wide = max(place.w,-mvPosition.z*.0011);
      mvPosition.xyz += way*at.x+vec3(-along.y,along.x,0.)*at.y*wide+vec3(along,0.)*at.x*wide;
      gl_Position = projectionMatrix*mvPosition;
      #include <clipping_planes_vertex>
    }`,
  fragmentShader: `
    #include <clipping_planes_pars_fragment>
    varying vec2 at;
    varying float heat;
    void main() {
      #include <clipping_planes_fragment>
      float shape = max(0.,1.-abs(at.y))*smoothstep(-1.,.7,at.x)*smoothstep(1.,.8,at.x);
      gl_FragColor = vec4(mix(vec3(1.,.36,.06),vec3(1.,.93,.7),heat)*shape*min(1.,heat*2.),1.);
    }`,
})

// What flies off the truck: smoke, sparks, and bits of glass, rubber and
// icing. The same few are used again and again.
export function createBits({ scene, dusk, ground = () => 0, random = Math.random }) {
  const { smoke, bits } = truck, between = ([least, most]) => lerp(least, most, random())
  const clouds = sheets(scene, ['place', 'form', 'tone'], smoke.most, smokePaint(dusk), 4)
  const streaks = sheets(scene, ['place', 'form'], bits.most, sparkPaint(), 5)
  clouds.mesh.name = 'smoke'
  streaks.mesh.name = 'sparks'
  const chips = new InstancedMesh(new TetrahedronGeometry(1), new MeshPhongMaterial({ specular: 0xbbbbbb, shininess: 90, toneMapped: false, flatShading: true }), bits.most)
  chips.name = 'chips'
  chips.frustumCulled = false
  chips.instanceMatrix.setUsage(DynamicDrawUsage)
  scene.add(chips)
  const puffs = Array.from({ length: smoke.most }, () => ({ at: new Vector3(), go: new Vector3(), tone: new Color(), age: 1, life: 1 }))
  const sparks = Array.from({ length: bits.most }, () => ({ at: new Vector3(), go: new Vector3(), age: 1, life: 1 }))
  const pieces = Array.from({ length: bits.most }, () => ({ at: new Vector3(), go: new Vector3(), turn: new Quaternion(), axis: new Vector3(1, 0, 0), age: 1, life: 0, bounced: 0 }))
  const next = { puff: 0, spark: 0, piece: 0 }
  const matrix = new Matrix4(), scale = new Vector3(), spin = new Quaternion(), nothing = new Matrix4().makeScale(0, 0, 0), white = new Color(1, 1, 1)
  for (let i = 0; i < bits.most; i++) {
    chips.setMatrixAt(i, nothing)
    chips.setColorAt(i, white)
  }
  let frames = 0
  const take = (list, name) => {
    const one = list[next[name]]
    next[name] = (next[name] + 1) % list.length
    return one
  }
  // A direction near this one. wide is how far off it may be, 1 for anywhere.
  function aim(to, toward, wide) {
    const a = random() * 2 * PI, z = 2 * random() - 1, r = sqrt(1 - z * z)
    return to.set(r * Math.cos(a), z, r * Math.sin(a)).lerp(toward, 1 - wide).normalize()
  }

  return {
    // One puff. up is how fast it rises, or sinks below zero, slows how
    // quickly it stops, and thick how much it hides.
    puff(at, { go = null, up = 0.7, size = 0.3, grows = 2.6, life = 2, tone = 0xffffff, thick = 0.6, slows = 1.4 } = {}) {
      const one = take(puffs, 'puff')
      one.at.copy(at)
      one.go.set(random() - 0.5, 0, random() - 0.5).multiplyScalar(0.3)
      if (go) one.go.add(go)
      one.go.y += up * lerp(0.8, 1.2, random())
      one.tone.set(tone).convertLinearToSRGB()
      Object.assign(one, { up, size: size * lerp(0.75, 1.25, random()), grows, thick, slows, turn: random() * 2 * PI, spin: (random() - 0.5) * 0.7, seed: random(), age: 0, life: life * lerp(0.75, 1.25, random()) })
    },
    // Sparks off metal, thrown along way.
    sparks(at, toward, { count = 8, speed = 6, wide = 0.55, life = 0.32 } = {}) {
      for (let i = 0; i < count; i++) {
        const one = take(sparks, 'spark')
        one.at.copy(at)
        aim(one.go, toward, wide).multiplyScalar(speed * lerp(0.25, 1.2, random()))
        Object.assign(one, { age: 0, life: life * lerp(0.4, 1.3, random()) })
      }
    },
    // Bits of whatever that was. flat is how thin they are, and lift how far
    // up they jump.
    bits(at, toward, { count = 10, speed = 3, wide = 0.7, size = [0.008, 0.03], tone = 0xdfe8ec, flat = 0.4, lift = 1.2 } = {}) {
      for (let i = 0; i < count; i++) {
        const index = next.piece, one = take(pieces, 'piece')
        one.at.copy(at)
        aim(one.go, toward, wide).multiplyScalar(speed * lerp(0.3, 1.1, random()))
        one.go.y += lift * random()
        one.axis.set(random() - 0.5, random() - 0.5, random() - 0.5).normalize()
        one.turn.random()
        Object.assign(one, { size: between(size), flat, rate: 8 + 20 * random(), age: 0, life: bits.life * lerp(0.7, 1.6, random()), bounced: 0 })
        chips.setColorAt(index, white.set(tone).multiplyScalar(lerp(0.7, 1.1, random())))
        chips.instanceColor.needsUpdate = true
      }
    },
    get live() { return puffs.filter(one => one.age < one.life).length },
    update(dt, wind = 0.35) {
      // The first few times each is drawn with nothing in it, so the first
      // real one doesn't hold the game up.
      const least = frames < 4 ? 1 : 0
      if (least) frames++
      let n = 0
      const [place, form, tone] = clouds.attributes
      for (const one of puffs) {
        if ((one.age += dt) >= one.life) continue
        const { at, go } = one, k = one.age / one.life
        const slow = exp(-one.slows * dt)
        go.x = go.x * slow + wind * (1 - slow)
        go.z *= slow
        go.y = go.y * slow + one.up * 0.55 * (1 - slow)
        at.addScaledVector(go, dt)
        const big = one.size * lerp(1, one.grows, 1 - (1 - k) ** 2)
        // Cold air stays on the ground.
        at.y = max(at.y, ground(at.x, at.z) + big * 0.25)
        place.setXYZW(n, at.x, at.y, at.z, big)
        form.setXYZW(n, one.turn + one.spin * one.age, (1 - k) * min(1, one.age * 9 + 0.2), one.seed, 0)
        tone.setXYZW(n++, one.tone.r, one.tone.g, one.tone.b, one.thick)
      }
      clouds.draw(max(n, least))
      clouds.mesh.visible = max(n, least) > 0
      n = 0
      const [spot, streak] = streaks.attributes
      for (const one of sparks) {
        if ((one.age += dt) >= one.life) continue
        const { at, go } = one, left = 1 - one.age / one.life
        go.y -= bits.gravity * dt
        go.multiplyScalar(exp(-1.5 * dt))
        at.addScaledVector(go, dt)
        const floor = ground(at.x, at.z) + 0.01
        if (at.y < floor) {
          at.y = floor
          go.y = Math.abs(go.y) * 0.4
        }
        spot.setXYZW(n, at.x, at.y, at.z, 0.006)
        streak.setXYZW(n++, go.x * 0.014, go.y * 0.014, go.z * 0.014, left)
      }
      streaks.draw(max(n, least))
      streaks.mesh.visible = max(n, least) > 0
      let busy = least > 0
      pieces.forEach((one, i) => {
        if (!one.life) return
        if ((one.age += dt) >= one.life) {
          one.life = 0
          chips.setMatrixAt(i, nothing)
          busy = true
          return
        }
        busy = true
        const { at, go } = one
        if (one.bounced < 3) {
          go.y -= bits.gravity * dt
          at.addScaledVector(go, dt)
          one.turn.premultiply(spin.setFromAxisAngle(one.axis, one.rate * dt))
          const floor = ground(at.x, at.z) + 0.012
          if (at.y < floor) {
            at.y = floor
            one.bounced++
            go.set(go.x * 0.5, Math.abs(go.y) * 0.3, go.z * 0.5)
          }
        }
        const left = min(1, (one.life - one.age) * 4)
        chips.setMatrixAt(i, matrix.compose(at, one.turn, scale.set(one.size, one.size * one.flat, one.size).multiplyScalar(left)))
      })
      chips.visible = busy
      if (busy) chips.instanceMatrix.needsUpdate = true
    },
    dispose() {
      clouds.dispose()
      streaks.dispose()
      chips.removeFromParent()
      chips.geometry.dispose()
      chips.material.dispose()
      chips.dispose()
    },
  }
}
