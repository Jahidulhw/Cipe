import {
  BufferGeometry, CanvasTexture, CatmullRomCurve3, CylinderGeometry, DoubleSide, Float32BufferAttribute,
  Mesh, RepeatWrapping, SphereGeometry, SRGBColorSpace, TubeGeometry, Vector3,
} from 'three'
import { mergeGeometries } from 'three/addons/utils/BufferGeometryUtils.js'
import { box, group, paint, place } from '../forms.js'
export { group, paint, place, plane, turned, frame } from '../forms.js'

const materials = new Map()
export function mat(color) {
  if (color.isMaterial) return color
  if (!materials.has(color)) materials.set(color, paint(color))
  return materials.get(color)
}

export const metal = paint('#ccc9c5', { metalness: 0.82, roughness: 0.28 })
export const black = paint('#18191e', { roughness: 0.54 })
export const rubber = paint('#111118')
export const brass = paint('#d79e57', { roughness: 0.35, metalness: 0.76 })

export function block(root, m, x, y, z, w, h, d, bevel = 0) {
  return box(root, mat(m), w, h, d, x, y, z, bevel)
}

export function oval(root, m, x, y, z, w, h, d, segments = 16) {
  const shape = new SphereGeometry(1, segments, Math.max(8, segments * 0.65 | 0))
  const obj = place(root, new Mesh(shape, mat(m)), x, y, z)
  obj.scale.set(w / 2, h / 2, d / 2)
  return obj
}

export function cylinder(root, m, x, y, z, radius, height, top = radius, segments = 24) {
  const shape = new CylinderGeometry(top, radius, height, segments)
  return place(root, new Mesh(shape, mat(m)), x, y, z)
}

export function wire(root, m, radius, points, segments = 18, sides = 7) {
  const path = new CatmullRomCurve3(points.map(p => new Vector3(...p)))
  return place(root, new Mesh(new TubeGeometry(path, segments, radius, sides), mat(m)))
}

export function sheet(root, material, cols, rows, point) {
  const geo = new BufferGeometry()
  const xyz = [], uv = [], indices = []
  for (let j = 0; j <= rows; j++) {
    for (let i = 0; i <= cols; i++) {
      const u = i / cols, v = j / rows
      xyz.push(...point(u, v))
      uv.push(u, v)
      if (i && j) {
        const a = j * (cols + 1) + i, b = a - cols - 1
        indices.push(b - 1, b, a, a, a - 1, b - 1)
      }
    }
  }
  geo.setIndex(indices)
  geo.setAttribute('position', new Float32BufferAttribute(xyz, 3))
  geo.setAttribute('uv', new Float32BufferAttribute(uv, 2))
  geo.computeVertexNormals()
  return place(root, new Mesh(geo, material))
}

export function printed(width, height, draw) {
  if (typeof document === 'undefined') return null
  const canvas = document.createElement('canvas')
  canvas.width = width
  canvas.height = height
  draw(canvas.getContext('2d'), width, height)
  const texture = new CanvasTexture(canvas)
  texture.colorSpace = SRGBColorSpace
  texture.anisotropy = 8
  texture.wrapS = texture.wrapT = RepeatWrapping
  return texture
}

export function fabric(color, map = null) {
  const m = paint(color, { map, roughness: 0.95, side: DoubleSide })
  m.name = 'textile'
  return m
}

const solid = paint('#ffffff', { vertexColors: true })

// Convert a rigid assembly into one draw per material. Moving parts stay in
// separate groups so a static shelf of miniatures never costs hundreds of draws.
export function batch(root) {
  root.updateWorldMatrix(true, true)
  const inverse = root.matrixWorld.clone().invert()
  const bins = new Map()
  root.traverse(obj => {
    if (!obj.isMesh) return
    const g = obj.geometry.clone()
    const count = g.attributes.position.count
    if (!g.index) g.setIndex(Array.from({ length: count }, (_, i) => i))
    g.applyMatrix4(inverse.clone().multiply(obj.matrixWorld))
    if (!g.attributes.uv) g.setAttribute('uv', new Float32BufferAttribute(new Float32Array(count * 2), 2))
    let material = obj.material
    if (material.isMeshStandardMaterial && !material.map && !material.metalness &&
        !material.transparent && !material.emissive.getHex() && !material.vertexColors &&
        material.roughness === solid.roughness && material.side === solid.side) {
      const colors = new Float32Array(count * 3)
      for (let i = 0; i < count; i++) material.color.toArray(colors, i * 3)
      g.setAttribute('color', new Float32BufferAttribute(colors, 3))
      material = solid
    }
    if (!bins.has(material)) bins.set(material, [])
    bins.get(material).push(g)
  })
  root.clear()
  for (const [m, geometries] of bins) {
    const mesh = new Mesh(mergeGeometries(geometries), m)
    mesh.castShadow = mesh.receiveShadow = !m.transparent
    root.add(mesh)
  }
  return root
}

export function stand(parent, x, y, z, scale = 1, rotation = 0) {
  const root = group(parent, x, y, z)
  root.scale.setScalar(scale)
  root.rotation.y = rotation
  return root
}

export function noise(seed) {
  return () => ((seed = Math.imul(1664525, seed) + 1013904223 >>> 0) / 4294967296)
}
