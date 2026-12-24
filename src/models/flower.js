import { AdditiveBlending, CylinderGeometry, DataTexture, Group, LinearFilter, Mesh, MeshLambertMaterial, SphereGeometry, Sprite, SpriteMaterial } from 'three'
import { mergeGeometries } from 'three/addons/utils/BufferGeometryUtils.js'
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

const petal = new SphereGeometry(1, 12, 8)
{
  // Cupped, with the tip turned up.
  const { position } = petal.attributes
  for (let i = 0; i < position.count; i++) {
    const x = position.getX(i), y = position.getY(i), z = position.getZ(i)
    position.setXYZ(i, x * 0.4 * (1 - 0.25 * z), y * 0.07 + 0.32 * (z * 0.5 + 0.5) ** 2 + 0.16 * x * x, z * 0.6 + 0.66)
  }
  petal.computeVertexNormals()
}
// All six, every other one a little smaller and higher.
const crown = mergeGeometries(Array.from({ length: 6 }, (_, i) => {
  const size = i % 2 ? 0.038 : 0.043
  return petal.clone().scale(size, size, size).rotateY(i * PI / 3).translate(0, i % 2 ? 0.002 : 0, 0)
}))
const stalk = new CylinderGeometry(0.5, 0.62, 1, 8), heart = new SphereGeometry(1, 14, 10)
// Only light: nothing can touch it.
class Halo extends Sprite {
  raycast() {}
}

// The flower Pip gives him: six pale petals around a warm heart, and a light
// of its own. Its stem starts at the origin. toneMapped is off beyond the
// door, where colours are used as they are. daylight is how much it takes of
// the light around it, and shine() sets its own, 0 to 1. stain() puts blood
// on it, 0 to 1, if it was made to take any.
export function createFlower({ toneMapped = true, height = 0.17, daylight = 1, bloody = false } = {}) {
  const root = new Group()
  root.name = 'flower'
  const paint = (color, emissive, strength) => {
    const material = new MeshLambertMaterial({ color, emissive, emissiveIntensity: strength, toneMapped })
    material.color.multiplyScalar(daylight)
    return material
  }
  const petals = paint('#a2f3ee', '#35c9e0', 0.55), middle = paint('#fff0b8', '#ffc45c', 0.9), green = paint('#3f9d6b', '#0b3a24', 0.4)
  const soaked = { value: 0 }
  // More of it on one side.
  if (bloody) soak(petals, soaked, '.7+6.*p.x+3.*p.z', 2.6)
  const stem = new Mesh(stalk, green)
  stem.scale.set(0.0052, height, 0.0052)
  stem.position.y = height / 2
  root.add(stem)
  for (const [y, a] of [[0.36, 0.4], [0.5, 3.3]]) {
    const leaf = new Mesh(petal, green)
    leaf.position.set(0.004 * sin(a), height * y, 0.004 * cos(a))
    leaf.rotation.set(0, a, 0)
    leaf.scale.set(0.018, 0.03, 0.026)
    root.add(leaf)
  }
  const head = new Group()
  head.position.y = height
  head.rotation.x = 0.22
  head.add(new Mesh(crown, petals))
  const bud = new Mesh(heart, middle)
  bud.scale.set(0.0125, 0.0105, 0.0125)
  bud.position.y = 0.009
  head.add(bud)
  root.add(head)
  const halo = new Halo(new SpriteMaterial({ map: glowTexture(), color: '#8ff5ff', transparent: true, depthWrite: false, blending: AdditiveBlending, toneMapped, opacity: 0.5 }))
  halo.scale.setScalar(0.34)
  halo.position.y = height + 0.012
  root.add(halo)
  return {
    object: root, head, halo, height,
    shine(level) {
      petals.emissiveIntensity = 0.55 * level
      middle.emissiveIntensity = 0.9 * level
      halo.material.opacity = 0.5 * level
    },
    stain(level) { soaked.value = level },
    dispose() {
      for (const material of [petals, middle, green, halo.material]) material.dispose()
    },
  }
}
