import {
  BufferGeometry, DoubleSide, Float32BufferAttribute, Mesh, TorusGeometry,
} from 'three'
import { windowCover as drape } from './config.js'
import { group, paint, place, turned } from './forms.js'

const halfWidth = drape.width / 2 + drape.overlap
const rodY = drape.top + 0.039
const rings = drape.foldsPerSide
const tau = 2 * Math.PI

// One gathered length of fabric, parameterized from the center seam out.
// The pleats hang almost straight at the header and spread towards the floor.
function panel(side) {
  const positions = []
  const colors = []
  const uv = []
  const indices = []
  const columns = rings * 32
  const rows = 96
  const heights = [0, 0.004, 0.032, 0.034]
  for (let i = 4; i < rows - 3; i++) heights.push(i / rows)
  heights.push(0.965, 0.968, 0.996, 1)

  for (const [j, t] of heights.entries()) {
    for (let i = 0; i <= columns; i++) {
      const u = i / columns
      const wave = u * rings * tau
      const drop = t * t
      const drift = Math.sin(t * 2.6) * (1.4 * Math.sin(8 * u + side + 1.7 * t) + 0.56 * Math.sin(17 * u + 4 * t))
      const seam = Math.min(1, u * 14)
      const phase = wave + seam * (drift + Math.sin(1.7 * wave + 2 * t) * 0.12 + t * Math.sin(u * 12 + side))
      const tuck = phase + 0.38 * Math.sin(phase + side * t)
      const fold = -Math.cos(tuck) * 0.88 + Math.sin(tuck * 2 + 0.2) * 0.12
      const x = side * u * (halfWidth - 0.036 * (1 - drop))
      const y = drape.top - t * (drape.top - drape.bottom) +
        drop * (0.008 * Math.sin(14 * u + side) + fold * 0.012) * seam + Math.cos(wave) * 0.007 * (1 - t)
      const amplitude = 0.76 + 0.20 * Math.sin(18 * u + 2.8 * t + side) + 0.06 * Math.cos(t * 9 + u * 14)
      const creases = Math.sin(t * 45 + phase * 0.68) * (0.0018 + 0.004 * t ** 6)
      const z = drape.rodDepth + (drape.foldDepth * fold * amplitude + creases) * seam -
        (1 - seam) * drape.foldDepth * 0.8
      positions.push(x, y, z)
      uv.push(side * u * 2.5, (1 - t) * 4.7)

      const hem = t === 0.034 || t === 0.965 || i === 2 || i === columns - 2
      const shade = (hem ? 0.7 : 1) * (t < 0.034 || t > 0.965 ? 0.82 : 1) * (0.84 + fold * 0.16)
      colors.push(shade, shade, shade)
      if (!i || !j) continue
      const a = positions.length / 3 - 1
      const b = a - columns - 1
      if (side > 0) indices.push(b - 1, a - 1, a, a, b, b - 1)
      else indices.push(b - 1, b, a, a, a - 1, b - 1)
    }
  }
  const geometry = new BufferGeometry()
  geometry.setAttribute('position', new Float32BufferAttribute(positions, 3))
  geometry.setAttribute('color', new Float32BufferAttribute(colors, 3))
  geometry.setAttribute('uv', new Float32BufferAttribute(uv, 2))
  geometry.setIndex(indices)
  geometry.computeVertexNormals()
  return geometry
}

export function createCurtain(wall) {
  const root = group(wall, drape.z, drape.lift, 0)
  root.scale.y = drape.heightScale
  root.name = 'hardware'
  const fabric = paint(drape.fabric, {
    vertexColors: true, side: DoubleSide, roughness: 1,
  })
  const bronze = paint('#72503b', { metalness: 0.48, roughness: 0.38 })
  const brass = paint('#c29559', { metalness: 0.44, roughness: 0.34 })
  const rodLength = halfWidth + 0.104
  const ring = new TorusGeometry(0.022, 0.0036, 6, 18)
  turned(root, bronze, [
    [0.013, -rodLength], [0.013, rodLength],
  ], 0, rodY, drape.rodDepth, 16).rotation.z = Math.PI / 2

  for (const side of [-1, 1]) {
    const cloth = new Mesh(panel(side), fabric)
    cloth.name = 'curtain'
    root.add(cloth)
    turned(root, bronze, [
      [0.032, 0], [0.032, 0.009], [0.015, 0.016],
      [0.009, 0.024], [0.009, drape.rodDepth],
    ], side * (halfWidth + 0.055), rodY, 0, 16).rotation.x = Math.PI / 2
    turned(root, brass, [
      [0, 0], [0.02, 0.001], [0.022, 0.008], [0.022, 0.013], [0.014, 0.019],
      [0.026, 0.03], [0.031, 0.047], [0.027, 0.064], [0.016, 0.073], [0, 0.078],
    ], side * (rodLength - 0.01), rodY, drape.rodDepth, 16).rotation.z = -side * Math.PI / 2

    for (let i = 0; i <= rings; i++) {
      const x = side * ((halfWidth - 0.036) * i / rings + 0.006)
      const hoop = place(root, new Mesh(ring, brass), x, rodY - 0.008, drape.rodDepth)
      hoop.rotation.y = Math.PI / 2
      turned(root, brass, [[0.004, -0.023], [0.004, 0.018]], x, drape.top, drape.rodDepth - 0.014, 8)
        .rotation.x = 0.85
    }
  }
}
