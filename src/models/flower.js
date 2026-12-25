import { AdditiveBlending, BufferGeometry, Color, CylinderGeometry, DataTexture, Float32BufferAttribute, Group, LinearFilter, Mesh, MeshLambertMaterial, Points, PointsMaterial, SphereGeometry, Sprite, SpriteMaterial } from 'three'
import { mergeGeometries } from 'three/addons/utils/BufferGeometryUtils.js'
import { keepsake as spec } from '../config.js'
import { soak } from '../blood/soak.js'

const { cos, sin, PI } = Math

let glow = null
// A soft round light, made once: how bright it is from the middle to the rim.
export function glowTexture() {
  if (glow) return glow
  const size = 64, data = new Uint8Array(size * size * 4).fill(255)
  const steps = [[0, 1], [0.12, 0.62], [0.34, 0.2], [0.68, 0.045], [1, 0]]
  for (let i = 0; i < size * size; i++) {
    const d = Math.hypot(i % size + 0.5 - size / 2, Math.floor(i / size) + 0.5 - size / 2) / (size / 2)
    const n = Math.max(1, steps.findIndex(([at]) => at >= d))
    const [[a, from], [b, to]] = d >= 1 ? [steps.at(-1), [2, 0]] : [steps[n - 1], steps[n]]
    data[i * 4 + 3] = 255 * (from + (to - from) * (d - a) / (b - a))
  }
  glow = new DataTexture(data, size, size)
  glow.magFilter = glow.minFilter = LinearFilter
  glow.needsUpdate = true
  return glow
}

// Bend a closed surface from the base to the tip. Keep colour in the mesh
// so the luminous edge follows the folds on both sides of each petal.
function sculpt(geometry, shape) {
  const { position } = geometry.attributes
  const colors = new Float32BufferAttribute(new Float32Array(position.count * 3), 3)
  for (let i = 0; i < position.count; i++) {
    const x = position.getX(i), y = position.getY(i), z = position.getZ(i)
    const [a, b, c, tint] = shape(x, y, z)
    position.setXYZ(i, a, b, c)
    colors.setXYZ(i, tint.r, tint.g, tint.b)
  }
  geometry.setAttribute('color', colors)
  geometry.computeVertexNormals()
  return geometry
}

function ring(count, angle, radius, width, rise, lift, root, tip) {
  const petal = sculpt(new SphereGeometry(1, 16, 12), (x, y, z) => {
    const t = .5 + y/2, u = x, v = -z
    const fold = .006*u*u + .002*v + .0015*cos(10*u)*sin(PI*t)
    const tint = new Color(root).lerp(new Color(tip), t**1.7)
    tint.lerp(new Color('#f4ffff'), .34 * (u*u + .23*t))
    return [u*width*(.56+.68*t), lift + rise*t*t + fold, .004 + t*radius, tint]
  })
  return Array.from({ length: count }, (_, i) => petal.clone()
    .rotateX(.06*sin(4*i)).rotateY(angle + i*2*PI/count))
}

const petals = mergeGeometries([
  ...ring(9, .14, .066, .018, .006, 0, '#103b97', '#47dbfb'),
  ...ring(8, .52, .055, .016, .019, .002, '#0874ab', '#8ffff4'),
  ...ring(6, .24, .038, .012, .024, .004, '#0daebf', '#dcffdc'),
])

// A domed seed head with a ring of gold-tipped stamens and tiny pollen grains.
const core = sculpt(new SphereGeometry(1, 20, 12), (x, y, z) =>
  [.015*x, .012 + .012*y, .015*z, new Color('#da5a06').lerp(new Color('#ffdb45'), Math.max(0,y)**2)])
const pollen = sculpt(new SphereGeometry(1, 7, 5), (x, y, z) =>
  [x, y, z, new Color('#ffa00d').lerp(new Color('#fff7a9'), .5 + .5*y)])
const heart = mergeGeometries([core, ...Array.from({ length: 37 }, (_, i) => {
  const outer = i < 14, a = outer ? i*PI/7 : i*2.4
  const d = outer ? .016 : .013*Math.sqrt((i-14)/23)
  const r = outer ? .0024 : .0016, h = outer ? .016 : .012 + .012*Math.sqrt(1-(d/.015)**2)
  return pollen.clone().scale(r, outer ? .005 : r, r).translate(sin(a)*d, h, cos(a)*d)
})])

const bend = t => .008*sin(2*PI*t)*t
function greenery(height) {
  const stalk = sculpt(new CylinderGeometry(.0027, .0035, height, 10, 16), (x, y, z) => {
    const t = .5 + y/height
    return [x+bend(t), height*t, z, new Color('#137158').lerp(new Color('#91dc64'), t*t)]
  })
  const leaf = sculpt(new SphereGeometry(1, 16, 12), (x, y, z) => {
    const t = .5 + .5*y, w = x*sin(PI*t)**.35
    const tint = new Color('#04745e').lerp(new Color('#9def65'), t)
    if (Math.abs(x) < .01) tint.lerp(new Color('#d6ff80'), .58)
    return [.018*w, .035*t + .007*sin(PI*t) - .006*Math.abs(w) - .0012*z, .061*t, tint]
  })
  const blades = [[.58, -1.28, 1.11], [.63, 1.43, .92], [.53, .57, .62]]
  return mergeGeometries([stalk, ...blades.map(([t, a, s]) =>
    leaf.clone().scale(s, s, s).rotateY(a).translate(bend(t), height*t, 0))])
}

// A four-point glint with a soft falloff. Draw all the floating sparks in
// one pass. Cipe's palm and first-person copy share the animated buffer.
function glintTexture() {
  const size = 64, data = new Uint8Array(size*size*4).fill(255)
  for (let i = 0; i < size*size; i++) {
    const x = Math.abs((i%size+.5)/size*2-1), y = Math.abs((Math.floor(i/size)+.5)/size*2-1)
    const star = Math.max(0, 1 - x - y - 16*x*y)
    data[i*4+3] = 255*Math.min(1, star*2 + .29*Math.exp(-9*(x*x+y*y)))
  }
  const texture = new DataTexture(data, size, size)
  texture.magFilter = texture.minFilter = LinearFilter
  texture.needsUpdate = true
  return texture
}
const glint = glintTexture()
class Halo extends Sprite {
  raycast() {}
}

export function createFlower({ toneMapped = true, height = .17, daylight = 1, bloody = false } = {}) {
  const root = new Group(), head = new Group()
  root.name = 'flower'
  head.position.y = height
  head.rotation.x = spec.tilt
  root.add(head)

  function paint(strength) {
    const material = new MeshLambertMaterial({ vertexColors: true, emissive: 0xffffff, emissiveIntensity: strength, toneMapped })
    material.color.multiplyScalar(daylight)
    material.onBeforeCompile = shader => {
      shader.fragmentShader = shader.fragmentShader.replace('vec3 totalEmissiveRadiance = emissive;',
        'vec3 totalEmissiveRadiance = emissive * vColor.rgb;')
    }
    return material
  }
  const bloom = paint(1), gold = paint(1), green = paint(.22)
  const soaked = { value: 0 }
  if (bloody) soak(bloom, soaked, '.7+6.*p.x+3.*p.z', 2.6)
  const stem = greenery(height)
  root.add(new Mesh(stem, green))
  head.add(new Mesh(petals, bloom), new Mesh(heart, gold))

  const light = { transparent: true, depthWrite: false, blending: AdditiveBlending, toneMapped, alphaTest: .01 }
  const halo = new Halo(new SpriteMaterial({ ...light, map: glowTexture(), color: '#67f6ff' }))
  halo.scale.setScalar(spec.halo)
  halo.position.y = .012
  head.add(halo)
  const count = spec.sparks
  const dots = new BufferGeometry()
  const position = new Float32BufferAttribute(new Float32Array(count*3), 3)
  const color = new Float32BufferAttribute(new Float32Array(count*3), 3)
  dots.setAttribute('position', position)
  dots.setAttribute('color', color)
  const sparks = new Points(dots, new PointsMaterial({ ...light, map: glint, vertexColors: true, size: spec.sparkSize }))
  sparks.frustumCulled = false
  sparks.raycast = () => {}
  root.add(sparks)
  let time = 0
  function update(dt) {
    time += dt
    for (let i = 0; i < count; i++) {
      const t = (time * spec.rise + i/count) % 1, a = 2.4*i + time*.56
      const d = .076 + .013*cos(3*a), shine = sin(PI*t)**2 * (.78+.22*cos(7*time+i))
      position.setXYZ(i, d*cos(a), height-.042+.134*t, d*sin(a))
      color.setXYZ(i, shine, shine, shine*(i%2 ? .39 : 1))
    }
    position.needsUpdate = color.needsUpdate = true
  }
  function shine(level) {
    bloom.emissiveIntensity = .58 * level
    gold.emissiveIntensity = .86 * level
    halo.material.opacity = .66 * level
    sparks.material.opacity = level
  }
  update(0)
  shine(1)
  return {
    object: root, head, halo, height, shine, update,
    stain(level) { soaked.value = level },
    dispose() {
      for (const resource of [stem, dots, bloom, gold, green, halo.material, sparks.material]) resource.dispose()
    },
  }
}
