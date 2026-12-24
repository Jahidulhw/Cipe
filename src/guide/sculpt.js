import { BufferGeometry, Color, Float32BufferAttribute, Mesh, Vector3 } from 'three'
import { place } from '../forms.js'

// A closed series of cross sections. Share the seam vertices so specular
// highlights continue all the way around a lock of hair or a sleeve.
export function rings(parent, material, rows, sides, point) {
  const positions = [], colors = [], indices = [], uv = []
  for (let j = 0; j <= rows; j++) {
    for (let i = 0; i < sides; i++) {
      const angle = i * Math.PI * 2 / sides
      const [x, y, z, color] = point(j / rows, angle, j)
      positions.push(x, y, z)
      if (color) colors.push(color.r, color.g, color.b)
      uv.push(0.5 + x / 280, 0.5 + y / 280)
      if (!j) continue
      const a = sides * (j - 1) + i, b = sides * (j - 1) + (i + 1) % sides
      indices.push(a, b, b + sides, a, b + sides, a + sides)
    }
  }
  const geometry = new BufferGeometry()
  geometry.setIndex(indices)
  geometry.setAttribute('position', new Float32BufferAttribute(positions, 3))
  if (colors.length) geometry.setAttribute('color', new Float32BufferAttribute(colors, 3))
  geometry.setAttribute('uv', new Float32BufferAttribute(uv, 2))
  geometry.computeVertexNormals()
  return place(parent, new Mesh(geometry, material))
}

// Bottom to top, with optional fore/aft offset and tint at each hem.
export function profile(parent, material, rows, sides = 40) {
  return rings(parent, material, rows.length - 1, sides, (_, a, i) => {
    const [y, x, z, offset = 0, tint] = rows[i]
    return [x * Math.sin(a), y, offset + z * Math.cos(a), tint && new Color(tint)]
  })
}

// Interpolate the radii along with the centre line using a uniform cubic.
export function sample(points, t) {
  const end = points.length - 1
  const p = Math.max(0, Math.min(1, t)) * end
  const i = Math.min(Math.floor(p), end - 1), f = p - i
  return points[i].map((b, k) => {
    const a = points[Math.max(0, i - 1)][k]
    const c = points[i + 1][k], d = points[Math.min(end, i + 2)][k]
    return b + f * 0.5 * (c - a + f * (2*a - 5*b + 4*c - d + f * (3*(b - c) + d - a)))
  })
}

// A tapered oval swept along a spline. Parallel transport keeps a curl's
// wide face from flipping when the tangent swings through vertical.
export function lock(parent, material, path, tint, sides = 18, normal = [0, 0, 1]) {
  const steps = (path.length - 1) * 6
  const up = new Vector3(...normal), tangent = new Vector3(), across = new Vector3()
  let center, width, depth
  return rings(parent, material, steps, sides, (t, a) => {
    if (a === 0) {
      center = sample(path, t)
      width = Math.max(0.03, center[3])
      depth = Math.max(0.03, center[4])
      tangent.fromArray(sample(path, t + 0.001)).sub(new Vector3().fromArray(sample(path, t - 0.001))).normalize()
      across.crossVectors(tangent, up).normalize()
      up.crossVectors(across, tangent).normalize()
    }
    const x = Math.sin(a) * width, z = Math.cos(a) * depth
    return [center[0] + x*across.x + z*up.x, center[1] + x*across.y + z*up.y,
      center[2] + x*across.z + z*up.z, tint(t, a)]
  })
}
