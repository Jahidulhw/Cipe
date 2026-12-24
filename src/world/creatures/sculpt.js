import { BufferGeometry, CatmullRomCurve3, Color, Euler, Float32BufferAttribute, Vector3 } from 'three'

// Build the rest pose in metres, facing +Z. All surfaces attached to a
// joint share one indexed mesh. Only the luminous parts draw separately.
const tau = Math.PI * 2
const point = (x, y, z) => new Vector3(x, y, z)
const palette = {
  bone: '#cbb696', fang: '#f9e4c2', root: '#785243', ridge: '#847071',
  hide: '#302635', horn: '#453744', black: '#100c16', pit: '#09050a',
  gum: '#922f3c', sinew: '#993e43', blood: '#521b28', ember: '#ff3910', eye: '#ffce58',
}

function surface(pivot) {
  const position = [], color = [], uv = [], indices = [], seams = [], tags = []
  return {
    tag: null,
    rings(tint, rows, sides, sample, capStart = false, capEnd = false) {
      const start = position.length / 3
      const c = new Color(tint)
      for (let j = 0; j < rows; j++) {
        const t = j / (rows - 1)
        const head = start + j * (sides + 1)
        seams.push(head)
        for (let i = 0; i <= sides; i++) {
          const a = tau * i / sides
          const [p, shade] = sample(j, a, t)
          const v = shade * (0.94 + 0.06 * Math.sin(p.x * 72 + p.y * 61 + p.z * 39))
          color.push(c.r * v, c.g * v, c.b * v)
          position.push(p.x - pivot.x, p.y - pivot.y, p.z - pivot.z)
          uv.push(i / sides, t)
          if (this.tag) tags.push(...this.tag)
          if (i === sides || j === rows - 1) continue
          const k = head + i, l = k + sides + 1
          indices.push(k, l, k + 1, k + 1, l, l + 1)
        }
        seams.push(head + sides)
      }
      const end = start + (rows - 1) * (sides + 1)
      for (let i = 1; i < sides-1; i++) {
        if (capStart) indices.push(start, start+i, start+i+1)
        if (capEnd) indices.push(end, end+i+1, end+i)
      }
    },
    finish() {
      if (!indices.length) return null
      const geo = new BufferGeometry()
      geo.setIndex(indices)
      geo.setAttribute('position', new Float32BufferAttribute(position, 3))
      geo.setAttribute('color', new Float32BufferAttribute(color, 3))
      geo.setAttribute('uv', new Float32BufferAttribute(uv, 2))
      // What each part is made of, and where it sits in the whole creature,
      // for a skin that is painted by its shader.
      if (tags.length) {
        geo.setAttribute('tag', new Float32BufferAttribute(tags, 2))
        geo.setAttribute('rest', new Float32BufferAttribute(position.map((v, i) => v + [pivot.x, pivot.y, pivot.z][i % 3]), 3))
      }
      geo.computeVertexNormals()
      const normals = geo.attributes.normal
      const n = new Vector3(), m = new Vector3()
      for (let i = 0; i < seams.length; i += 2) {
        const a = seams[i], b = seams[i + 1]
        n.fromBufferAttribute(normals, a).add(m.fromBufferAttribute(normals, b)).normalize()
        normals.setXYZ(a, n.x, n.y, n.z)
        normals.setXYZ(b, n.x, n.y, n.z)
      }
      return geo
    },
  }
}

export function sculpt(skin) {
  const colors = { ...palette, skin: skin.color, ...skin }
  const joints = []
  function joint(name, origin, parent = null) {
    const pivot = point(...origin)
    const flesh = surface(pivot), glow = surface(pivot)
    function draw(key) {
      const part = key === 'ember' || key === 'eye' ? glow : flesh
      part.tag = skin.tags?.[key] ?? null
      return part.rings.bind(part, colors[key])
    }
    joints.push({ name, pivot, parent, flesh, glow })
    return {
      // Cross-sections [height, width radius, depth radius, forward, sideways].
      loft(key, rings, sides = 16) {
        draw(key)(rings.length, sides, (j, a, t) => {
          const [y, w, d, z = 0, x = 0] = rings[j]
          const fold = 1 + 0.025 * Math.cos(6 * a + t) + 0.017 * Math.sin(9 * a - t * 3)
          return [point(x + w * Math.cos(a) * fold, y, z + d * Math.sin(a) * fold), 0.53 + 0.55 * Math.sin(t * Math.PI)]
        }, true, true)
      },
      oval(key, pos, size, roll = 0, pitch = 0, yaw = 0, sides = 12) {
        const center = point(...pos), rot = new Euler(pitch, yaw, roll, 'YXZ')
        const [w, h, d] = size
        draw(key)(Math.ceil(sides * 0.65) + 1, sides, (j, a, t) => {
          const r = Math.sin(Math.PI * t)
          const p = point(w * r * Math.cos(a), -h * Math.cos(Math.PI * t), d * r * Math.sin(a))
          const shade = key === 'ember' || key === 'eye'
            ? 0.14 + 1.65 * Math.max(0, r * Math.sin(a)) ** 2
            : 0.34 + 0.77 * Math.sin(t * 2.25)
          return [p.applyEuler(rot).add(center), shade]
        })
      },
      // Parallel-transport a tapered cross-section along a tendon, antler,
      // tooth or limb. Each control point carries its own radius.
      sweep(key, nodes, sides = 9, fluted = false) {
        const path = nodes.map(p => point(...p))
        const smooth = sides >= 10 && nodes.length >= 4
        const axis = smooth ? new CatmullRomCurve3(path).getPoints((nodes.length-1)*2) : path
        const u = point(1, 0, 0), v = new Vector3()
        draw(key)(axis.length, sides, (j, a, t) => {
          if (a === 0) {
            const tangent = new Vector3().subVectors(axis[Math.min(j + 1, axis.length - 1)], axis[Math.max(0, j - 1)]).normalize()
            if (Math.abs(u.dot(tangent)) > 0.99) u.set(0, 0, 1)
            v.crossVectors(u, tangent).normalize()
            u.crossVectors(tangent, v)
          }
          const groove = fluted ? Math.cos(a * 5 + t * 2) : 0
          const k = smooth ? j / 2 : j
          const r = (nodes[Math.floor(k)][3] + nodes[Math.ceil(k)][3]) * 0.5 * (1 + 0.085 * groove)
          const p = axis[j].clone().addScaledVector(u, r * Math.cos(a)).addScaledVector(v, r * Math.sin(a))
          const grade = key === 'fang' || key === 'bone' ? 0.23 + 1.08*t : 0.44 + 0.68*Math.sin(t * 2)
          return [p, grade * (1 + 0.31 * groove)]
        }, nodes[0][3] > 0, nodes.at(-1)[3] > 0)
      },
    }
  }

  function finish() {
    const parts = {}
    for (const { name, pivot, parent, flesh, glow } of joints) {
      const offset = pivot.clone()
      if (parent) offset.sub(parts[parent].pivot)
      parts[name] = { pivot, offset, parent, flesh: flesh.finish(), glow: glow.finish() }
    }
    return parts
  }
  return { joint, finish }
}

// Sweep a row of inward-curving teeth along a horseshoe-shaped gum line.
export function teeth(part, y, z, width, depth, length, count, sign) {
  for (let i = 0; i < count; i++) {
    const a = (i / (count - 1) - 0.5) * 2.8
    const x = Math.sin(a) * width, front = z + Math.cos(a) * depth
    const h = sign * length * (i % 4 === 1 ? 1.45 : 0.85 + 0.23 * Math.sin(i * 11))
    const r = width * (1.15 + 0.23 * Math.cos(i * 7)) / count
    part.sweep('fang', [[x,y,front,r], [x*0.98,y+h*0.36,front+r*0.4,r*0.86],
      [x*0.94,y+h*0.74,front,r*0.47], [x*0.91+Math.sin(i*17)*r*0.6,y+h,front-r*0.8,0]], 7)
  }
}
