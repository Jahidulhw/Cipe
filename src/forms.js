import {
  BoxGeometry, BufferGeometry, Float32BufferAttribute, Group,
  LatheGeometry, Mesh, MeshStandardMaterial, PlaneGeometry, Vector2,
} from 'three'
import { RoundedBoxGeometry } from 'three/addons/geometries/RoundedBoxGeometry.js'

export function paint(color, options) {
  return new MeshStandardMaterial({ color, roughness: 0.8, ...options })
}

export function place(parent, object, x = 0, y = 0, z = 0) {
  object.position.set(x, y, z)
  parent.add(object)
  return object
}

export function group(parent, x, y, z) {
  return place(parent, new Group(), x, y, z)
}

export function box(parent, material, w, h, d, x, y, z, bevel = 0) {
  const shape = bevel ? new RoundedBoxGeometry(w, h, d, 1, bevel) : new BoxGeometry(w, h, d)
  return place(parent, new Mesh(shape, material), x, y, z)
}

export function plane(parent, material, w, h, x, y, z) {
  return place(parent, new Mesh(new PlaneGeometry(w, h), material), x, y, z)
}

export function turned(parent, material, profile, x, y, z, segments = 24) {
  const points = profile.map(([radius, height]) => new Vector2(radius, height))
  return place(parent, new Mesh(new LatheGeometry(points, segments), material), x, y, z)
}

// Each profile step describes an inset from the outer edge and a depth off the wall.
// Join the four sides at 45 degrees, leaving the bottom open for door casings.
export function frame(parent, material, w, h, profile, x, y, z = 0, open = false) {
  const vertices = []
  const rings = profile.map(([inset, depth]) => {
    const a = w / 2 - inset
    const b = h / 2 - inset
    const bottom = open ? -h / 2 : -b
    return [[a, bottom, depth], [a, b, depth], [-a, b, depth], [-a, bottom, depth]]
  })
  for (let i = 1; i < rings.length; i++) {
    const outer = rings[i - 1]
    const inner = rings[i]
    for (let j = 0; j < (open ? 3 : 4); j++) {
      const k = (j + 1) % 4
      vertices.push(...outer[j], ...outer[k], ...inner[k], ...inner[k], ...inner[j], ...outer[j])
    }
  }
  const geo = new BufferGeometry()
  geo.setAttribute('position', new Float32BufferAttribute(vertices, 3))
  geo.computeVertexNormals()
  return place(parent, new Mesh(geo, material), x, y, z)
}
