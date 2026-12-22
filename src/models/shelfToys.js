import { ExtrudeGeometry, Mesh, Shape, SphereGeometry, Vector3 } from 'three'
import { block, cylinder, group, mat, noise, paint, place, printed, sheet, stand, wire } from './kit.js'

// Sculpted parts use a local height of one. The row layouts set their size in metres.
const ink = '#211c2a',
  cream = '#fff4da',
  berry = '#ac243d',
  skin = '#ffdbbf'
const sides = [-1, 1]
const tau = Math.PI * 2

export function bead(parent, color, x, y, z, w, h, d, n = 10) {
  const geo = new SphereGeometry(1, n, Math.ceil(n * 0.65))
  const part = place(parent, new Mesh(geo, mat(color)), x, y, z)
  part.scale.set(w / 2, h / 2, d / 2)
  return part
}

// Elliptical rings with an offset centre for bends, swept hair, and cloth hems.
// Each ring is [height, half width, half depth, offset x, offset z].
export function sculpt(parent, color, rings, count = 12, pleats = 0) {
  return sheet(parent, mat(color), count, rings.length - 1, (u, v) => {
    const [y, w, d = w, x = 0, z = 0] = rings[Math.round(v * (rings.length - 1))]
    const a = tau * u
    const r = 1 + pleats * (1 - v) * Math.cos(10 * a)
    return [x + w * r * Math.sin(a), y, z + d * r * Math.cos(a)]
  })
}

export function bow(root, x, y, z, size, color) {
  const b = stand(root, x, y, z, size)
  for (const s of sides) {
    bead(b, color, s * 0.36, 0.07, 0, 0.5, 0.55, 0.28).rotation.z = s * 0.45
    bead(b, color, s * 0.21, -0.25, 0, 0.24, 0.65, 0.14).rotation.z = s * 0.57
  }
  bead(b, color, 0, 0, 0.09, 0.32, 0.32, 0.29)
  return b
}

// One atlas of original embroidered expressions for soft toys and painted dolls.
const faces = paint('#fff', {
  map: printed(1024, 512, (ctx) => {
    const rand = noise(241)
    const oval = (color, x, y, w, h, angle = 0) => {
      ctx.fillStyle = color
      ctx.beginPath()
      ctx.ellipse(x, y, w, h, angle, 0, tau)
      ctx.fill()
    }
    const curve = (color, width, x, y, u, v, a, b) => {
      ctx.lineCap = 'round'
      ctx.strokeStyle = color
      ctx.lineWidth = width
      ctx.beginPath()
      ctx.moveTo(x, y)
      ctx.quadraticCurveTo(u, v, a, b)
      ctx.stroke()
    }
    for (const [i, iris] of [
      '#75432e',
      '#53899c',
      '#9e4361',
      '#d6913c',
      '#6b589c',
      '#3d6862',
      '#6b3c25',
      '#282235',
    ].entries()) {
      ctx.save()
      ctx.translate((i % 4) * 256 + 128, Math.floor(i / 4) * 256 + 128)
      ctx.fillStyle = ['#ffe0c5', '#ffebd5', '#ffdacb', '#ffdcac', '#ffeddf', '#ffe1c2', '#fff0ca', '#aededa'][i]
      ctx.fillRect(-128, -128, 256, 256)
      for (const s of sides) {
        ctx.save()
        ctx.scale(s, 1)
        const blush = ctx.createRadialGradient(72, 35, 1, 72, 35, 36)
        blush.addColorStop(0, '#f38281aa')
        blush.addColorStop(1, '#f2828100')
        oval(blush, 72, 35, 37, 25)
        curve('#965438', 3, 31, -24, 48, i === 3 ? -37 : -33, 64, -28)
        if (i === 6) {
          curve(ink, 6, 32, 9, 48, 23, 67, 7)
        } else {
          oval('#fffaf2', 48, 8, 19, 24)
          oval(ink, 46, 8, 15, 23)
          oval(iris, 46, 10, 13, 20)
          oval(ink, 46, 3, 10, 16)
          oval('#fff', 41, 0, 5, 6)
          oval('#ffeec4', 50, 20, 3, 3)
          curve(ink, 5, 29, -3, 43, -22, 67, -10)
          if (i !== 0) curve(ink, 4, 58, -11, 67, -11, 71, -17)
        }
        ctx.restore()
      }
      if ([1, 3, 5].includes(i)) {
        oval('#7a3939', 0, 44, 12, 9)
        oval('#ed8e7d', 0, 48, 8, 4)
      } else curve('#823a34', 3, -10, 44, 0, i === 4 ? 39 : 52, 10, 44)
      for (let j = 0; j < 5200; j++) oval('#76482e10', rand() * 256 - 128, rand() * 256 - 128, 0.65, 1.1)
      ctx.restore()
    }
  }),
  roughness: 0.72,
})

function face(parent, style) {
  const head = bead(parent, faces, 0, 0, 0.09, 0.87, 0.83, 0.77, 24)
  const { position, uv } = head.geometry.attributes
  for (let i = 0; i < uv.count; i++) {
    uv.setXY(
      i,
      ((style % 4) + 0.5 + position.getX(i) * 0.49) / 4,
      (1.5 - Math.floor(style / 4) + position.getY(i) * 0.49) / 2,
    )
  }
}

export function hairdo(head, hair, style, long) {
  face(head, style)
  bead(head, hair, 0, 0.074, -0.055, 1.03, 1.01, 0.94, 18)
  const sweep = style % 2 ? -1 : 1
  for (const s of sides) {
    const len = long ? 1.24 : 0.53
    sculpt(
      head,
      hair,
      [
        [0.19 - len, 0, 0, s * (long ? 0.56 : 0.39), long ? -0.29 : 0.1],
        [0.26 - len, 0.09, 0.135, s * 0.43, 0.015],
        [0.08, 0.115, 0.24, s * 0.39, 0.065],
        [0.32, 0.09, 0.21, s * 0.33, 0.065],
        [0.48, 0, 0, s * 0.18, 0.02],
      ],
      10,
    )
    if (long) bead(head, hair, s * 0.23, -0.34, -0.23, 0.53, 1.47, 0.47).rotation.z = s * 0.19
  }
  // Overlapping, pointed locks trace the round forehead.
  for (let i = -3; i <= 3; i++) {
    const x = i * 0.116,
      z = 0.466 - x * x * 1.25
    const t = (i === -sweep ? 0.022 : 0.142) - Math.abs(x) * 0.4 + Math.sin(i * 4 + style) * 0.04
    sculpt(
      head,
      hair,
      [
        [t, 0, 0, x + sweep * 0.069, z + 0.024],
        [t + 0.095, 0.077, 0.049, x + sweep * 0.024, z],
        [0.29, 0.118, 0.093, x * 0.93, z - 0.078],
        [0.42, 0.11, 0.113, x * 0.75, z * 0.64],
        [0.547, 0.04, 0.07, x * 0.19, 0.063],
      ],
      8,
    )
  }
}

export function doll(parent, x, z, h, hair, cloth, style, yaw = 0, tilt = 0) {
  const toy = stand(parent, x, 0, z, h, yaw)
  toy.userData.plush = true
  const head = group(toy, 0, 0.614, 0)
  head.scale.setScalar(0.68)
  head.rotation.z = tilt
  hairdo(head, hair, style, false)
  bead(toy, cloth, 0, 0.231, 0, 0.425, 0.462, 0.394, 14)
  for (const s of sides) {
    bead(toy, cloth, s * 0.216, 0.276, 0.034, 0.145, 0.253, 0.186).rotation.z = s * 0.65
    bead(toy, cream, s * 0.285, 0.196, 0.071, 0.129, 0.133, 0.132)
    bead(toy, cloth, s * 0.137, 0.105, 0.149, 0.192, 0.195, 0.285).rotation.x = 0.38
    bead(toy, cream, s * 0.137, 0.085, 0.245, 0.177, 0.16, 0.154)
    bead(toy, '#efc371', s * 0.064, 0.254, 0.186, 0.043, 0.043, 0.025, 8)
  }
  bow(toy, 0, 0.317, 0.186, 0.113, cream)
  return toy
}

// Tapered, articulated limbs. Elbows, knees and shoes have their own pose.
export function limb(root, color, from, to, a, b) {
  const start = new Vector3(...from),
    end = new Vector3(...to)
  const middle = start.clone().lerp(end, 0.5)
  const shaft = cylinder(root, color, ...middle, a, start.distanceTo(end) + 0.009, b, 9)
  shaft.quaternion.setFromUnitVectors(new Vector3(0, 1, 0), end.sub(start).normalize())
}

export function guard(parent, x, z, h, hair, outfit, style, pose, yaw = 0) {
  const toy = stand(parent, x, 0, z, h, yaw)
  const seated = pose === 'seat'
  cylinder(toy, ink, 0, 0.015, 0, 0.221, 0.03, 0.219, 24)
  cylinder(toy, '#ba9259', 0, 0.027, 0, 0.218, 0.005)
  const hip = seated ? 0.373 : 0.49
  const bodice = group(toy, 0, hip, 0)
  bodice.rotation.z = pose === 'salute' ? 0.034 : -0.052
  sculpt(bodice, outfit, [
    [-0.04, 0.079, 0.064],
    [0.072, 0.061, 0.053],
    [0.15, 0.09, 0.072, 0, 0.012],
    [0.2, 0.103, 0.058],
    [0.236, 0.043, 0.044],
  ])
  cylinder(bodice, skin, 0, 0.234, 0, 0.038, 0.07, 0.034, 10)
  const head = stand(bodice, 0, 0.348, 0, 0.226, -yaw * 0.42)
  head.rotation.z = -bodice.rotation.z * 1.4
  hairdo(head, hair, style, false)
  cylinder(bodice, ink, 0, 0.04, 0, 0.083, 0.03, 0.077, 12)
  cylinder(bodice, pose === 'salute' ? '#842a31' : outfit, 0, 0.213, 0, 0.086, 0.062, 0.099, 12)
  for (let i = 0; i < 4; i++) bead(bodice, '#d2a25b', 0, 0.08 + i * 0.039, 0.08, 0.015, 0.015, 0.013, 6)
  if (seated) {
    block(toy, '#54403a', 0, 0.278, 0, 0.238, 0.032, 0.214)
    for (const s of sides) cylinder(toy, ink, s * 0.084, 0.144, 0, 0.016, 0.264, 0.016, 8)
  }
  for (const s of sides) {
    const knee = seated ? [s * 0.22, 0.31, 0.13] : [s * 0.053, 0.278, 0.033]
    const ankle = [s * (seated ? 0.314 : 0.087), 0.081, seated ? 0.147 : -0.015]
    limb(toy, outfit, [s * 0.044, hip, 0], knee, 0.055, 0.032)
    limb(toy, outfit, knee, ankle, 0.036, 0.019)
    bead(toy, outfit, ...knee, 0.066, 0.067, 0.066, 8)
    bead(toy, ink, ankle[0], ankle[1] - 0.014, ankle[2] + 0.026, 0.07, 0.071, 0.14)
    const folded = pose === 'salute'
    const elbow = [s * (folded ? 0.149 : 0.132), 0.079, 0.031]
    const hand = folded ? [s * 0.027, 0.159, 0.106] : [s * 0.122, -0.032, 0.099]
    limb(bodice, outfit, [s * 0.081, 0.189, 0], elbow, 0.041, 0.026)
    limb(bodice, outfit, elbow, hand, 0.028, 0.021)
    bead(bodice, skin, ...hand, 0.05, 0.068, 0.047, 8)
  }
  return toy
}

// The three large soft sculptures above the cornice.
export function topTrio(roof) {
  roof.userData.plush = true
  const hare = stand(roof, -0.593, 0, 0.008, 0.317, 0.14)
  const brown = '#5d4238'
  bead(hare, '#94283b', 0, 0.153, 0, 0.591, 0.306, 0.439, 20)
  bead(hare, cream, 0, 0.212, 0.116, 0.315, 0.422, 0.256, 16)
  const head = stand(hare, 0, 0.445, 0, 0.686, 0.045)
  head.rotation.z = -0.147
  hairdo(head, brown, 3, false)
  for (const s of sides) {
    const ear = group(head, s * 0.29, 0.417, 0)
    ear.rotation.z = -s * 0.48
    bead(ear, brown, 0, 0.172, 0, 0.289, 0.566, 0.223, 16)
    bead(ear, '#eed2b7', 0, 0.192, 0.047, 0.182, 0.383, 0.161, 14)
    bead(hare, cream, s * 0.27, 0.066, 0.132, 0.161, 0.134, 0.201)
  }
  bow(head, -0.378, 0.571, 0.136, 0.24, berry)
  bow(hare, 0, 0.211, 0.251, 0.153, berry)

  // An ivory moth with a dark underside and tapered, embroidered eye patches.
  const moth = stand(roof, -0.092, 0, 0, 0.386, -0.083)
  const shell = '#fff7e1'
  bead(moth, '#37313b', 0, 0.137, -0.04, 0.423, 0.274, 0.352, 24)
  const mask = group(moth, 0, 0, 0)
  mask.rotation.z = 0.046
  for (const s of sides) {
    // Half-ellipses around the muzzle close into full rings at the ear tips.
    sheet(mask, mat(shell), 40, 48, (u, v) => {
      const a = Math.PI * (s === 1 ? u : 1 - u)
      const y = 1.11 * v
      const round = Math.sqrt(Math.max(0, 1 - (Math.min(0, y - 0.377) / 0.377) ** 2))
      const split = Math.min(1, Math.max(0, (y - 0.36) / 0.29))
      const ear = Math.max(0, (y - 0.65) / 0.46)
      const taper = Math.sqrt(Math.max(0, 1 - ear ** 3))
      const inside = 0.255 * (1 - taper) + 0.144 * ear * taper
      const outside = 0.255 * (1 - taper) + (0.39 - 0.049 * ear) * taper
      const t = Math.sin(a)
      const x = inside + (outside - inside) * t
      const fullness = Math.sqrt(1 - (split ** 3 * (1 - t)) / (1 + t))
      return [s * x * round, y, 0.274 * round * Math.cos(a) * fullness * taper * (1 - 0.45 * ear)]
    })
    // Curve the stitching around the plush, flush with its face.
    sheet(mask, mat('#211e27'), 18, 8, (u, v) => {
      const t = s === 1 ? u : 1 - u
      const x = s * (0.041 + 0.228 * t)
      const y = 0.15 + 0.151 * t + Math.sin(Math.PI * t) ** 0.66 * (v - 0.5) * 0.142
      const z = 0.277 * Math.sqrt(1 - (x / 0.39) ** 2 - ((y - 0.377) / 0.377) ** 2)
      return [x, y, z + 0.001]
    })
  }
  pikachu(roof)
}

// The cheeks widen below the eyes. Evaluate the same cross section for
// the embroidery so every patch hugs the face even from below the shelf.
function pikachu(roof) {
  const toy = stand(roof, 0.514, 0, 0.027, 0.226, -0.164)
  toy.name = 'Pikachu'
  toy.userData.plush = true
  const yellow = '#ffdb19',
    dark = '#1b171c',
    thread = '#de9c1f'
  const head = group(toy, 0, 0.641, 0.025)
  head.rotation.set(0.126, -0.047, 0.046)
  function section(y) {
    const t = y / 0.338
    const k = Math.max(0, 1 - t * t) ** 0.485
    return [k * (0.39 - 0.016 * t + 0.034 * Math.exp(-((t + 0.288) ** 2) / 0.107)), k * 0.321, -0.029 * t]
  }
  function forehead(a, y) {
    const [rx, rz, cz] = section(y)
    return [rx * Math.sin(a), y, cz + rz * Math.cos(a)]
  }
  function front(x, y, lift = 0.0014) {
    const [rx, rz, cz] = section(y)
    return [x, y, cz + rz * Math.sqrt(1 - (x / rx) ** 2) + lift]
  }
  sheet(head, mat(yellow), 80, 44, (u, v) => forehead(tau * (u - 0.5), 0.338 * Math.sin(Math.PI * (v - 0.5))))
  // Rings run inwards so the front faces point towards the room.
  function patch(color, x, y, w, h, base = 0.002) {
    sheet(head, mat(color), 36, 6, (u, v) =>
      front(x + w * Math.cos(u * tau) * (1 - v), y + h * Math.sin(u * tau) * (1 - v), base + 0.005 * v),
    )
    const rim = Array.from({ length: 37 }, (_, j) =>
      front(x + w * Math.cos((j * tau) / 36), y + h * Math.sin((j * tau) / 36), base),
    )
    wire(head, color, 0.0024, rim, 40, 5)
  }
  for (const s of sides) {
    const ear = group(head, 0.238 * s, 0.188, -0.001)
    ear.rotation.z = s * (s < 0 ? -0.849 : -0.936)
    ear.rotation.x = s * 0.127 - 0.172
    const shell = group(ear, 0, 0, 0)
    shell.rotation.y = Math.PI // Keep the UV seam on the back of the ear.
    sculpt(
      shell,
      yellow,
      [
        [-0.093, 0.071, 0.052],
        [0.015, 0.101, 0.063],
        [0.103, 0.106, 0.066],
        [0.19, 0.099, 0.062, -0.009 * s],
        [0.279, 0.082, 0.054, -0.017 * s],
      ],
      36,
    )
    sculpt(
      shell,
      dark,
      [
        [0.277, 0.082, 0.054, -0.017 * s],
        [0.318, 0.071, 0.05, -0.021 * s],
        [0.389, 0.043, 0.036, -0.024 * s],
        [0.415, 0.023, 0.02, -0.022 * s],
        [0.425, 0, 0, -0.019 * s],
      ],
      36,
    )
    wire(
      ear,
      thread,
      0.0026,
      [
        [0.075 * s, 0, 0.033],
        [0.103 * s, 0.098, 0.013],
        [0.106 * s, 0.185, 0.014],
        [0.097 * s, 0.278, 0.012],
      ],
      12,
      5,
    )
    const x = 0.171 * s
    patch(dark, x, 0.028, 0.056, 0.058)
    patch('#fffdf7', x - 0.011, 0.05, 0.02, 0.02, 0.009)
    patch('#eb2428', 0.291 * s, -0.091, 0.075, 0.081)
    const seam = Array.from({ length: 17 }, (_, j) => forehead(s * 1.364, 0.288 - (0.566 * j) / 16))
    wire(head, '#e9af21', 0.0022, seam, 21, 5)
  }
  const nose = bead(head, dark, 0, -0.026, 0.323, 0.046, 0.027, 0.014, 18)
  const p = nose.geometry.attributes.position
  for (let i = 0; i < p.count; i++) p.setX(i, p.getX(i) * (0.822 + 0.44 * p.getY(i)))
  nose.geometry.computeVertexNormals()
  // Open smile with a two-lobed upper lip and a pink inset tongue.
  const lip = (t) => -0.062 - 0.021 * Math.sin(Math.PI * Math.abs(t))
  const bottom = (t) => -0.183 + 0.119 * t * t
  sheet(head, mat('#7d2639'), 36, 12, (u, v) => {
    const t = u * 2 - 1
    return front(t * 0.092, bottom(t) * (1 - v) + lip(t) * v, 0.002)
  })
  sheet(head, mat('#f7808a'), 28, 8, (u, v) => {
    const t = u * 2 - 1
    return front(t * 0.071, bottom(t * 0.772) + 0.055 * (1 - t * t) * v, 0.004)
  })
  wire(
    head,
    dark,
    0.006,
    Array.from({ length: 23 }, (_, i) => {
      const t = i / 11 - 1
      return front(0.092 * t, lip(t), 0.005)
    }),
    26,
    6,
  )
  for (const s of sides)
    wire(
      head,
      '#5f2430',
      0.0034,
      Array.from({ length: 13 }, (_, j) => front((s * 0.092 * j) / 12, bottom(j / 12), 0.005)),
      14,
      5,
    )

  sculpt(
    toy,
    yellow,
    [
      [0, 0],
      [0, 0.2, 0.166],
      [0.048, 0.277, 0.216],
      [0.127, 0.326, 0.251],
      [0.211, 0.337, 0.272],
      [0.311, 0.305, 0.248],
      [0.439, 0.246, 0.199],
      [0.486, 0],
    ],
    36,
  )
  for (const s of sides) {
    const foot = group(toy, s * 0.197, 0.074, 0.185)
    foot.rotation.y = 0.376 * s
    bead(foot, yellow, 0, 0, 0, 0.192, 0.148, 0.312, 22)
    for (const k of sides)
      wire(
        foot,
        thread,
        0.003,
        [
          [k * 0.026, 0.051, 0.099],
          [k * 0.027, 0.029, 0.138],
          [k * 0.029, -0.009, 0.149],
        ],
        8,
        5,
      )
    const paw = group(toy, s * 0.214, 0.257, 0.181)
    paw.rotation.z = -0.67 * s
    paw.rotation.x = -0.306
    bead(paw, yellow, 0, 0, 0, 0.182, 0.298, 0.183, 24)
    for (let j = -2; j <= 2; j++) bead(paw, yellow, 0.027 * j, -0.127 + 0.009 * j * j, 0.024, 0.05, 0.067, 0.068, 10)
  }
  for (const y of [0.162, 0.289]) bead(toy, '#814124', 0, y, -0.213, 0.439, 0.071, 0.141, 18)
  // A padded lightning bolt, folded behind the right shoulder.
  const bolt = new Shape()
  const edge = [
    [0.105, 0.098],
    [0.279, 0.207],
    [0.22, 0.293],
    [0.346, 0.381],
    [0.286, 0.511],
    [0.588, 0.644],
    [0.623, 0.467],
    [0.421, 0.431],
    [0.46, 0.325],
    [0.309, 0.255],
    [0.356, 0.181],
    [0.105, 0.072],
  ]
  edge.forEach(([x, y], i) => (i ? bolt.lineTo(x, y) : bolt.moveTo(x, y)))
  bolt.closePath()
  const tail = group(toy, 0, 0, -0.202)
  tail.rotation.y = 0.182
  place(
    tail,
    new Mesh(
      new ExtrudeGeometry(bolt, { depth: 0.042, bevelThickness: 0.017, bevelSize: 0.013, bevelSegments: 4 }),
      mat(yellow),
    ),
  )
  wire(
    tail,
    '#87402c',
    0.035,
    [
      [0.091, 0.092, 0.02],
      [0.211, 0.129, 0.02],
      [0.305, 0.191, 0.02],
    ],
    10,
  )
}

export function critter(parent, x, z, size, fur, kind, yaw = 0) {
  const pet = stand(parent, x, 0, z, size, yaw)
  pet.userData.plush = true
  const paws = kind === 'pup' ? ink : kind === 'blob' ? berry : fur
  const tall = kind === 'pup'
  bead(pet, fur, 0, 0.425, 0, 1, 0.85, 0.81, 18)
  for (const s of sides) {
    bead(pet, paws, s * 0.269, 0.118, 0.1, 0.374, 0.234, 0.627)
    bead(pet, fur, s * 0.463, 0.331, 0.027, 0.232, 0.269, 0.335)
    if (tall) {
      bead(pet, paws, s * 0.328, 0.736, 0, 0.261, 0.453, 0.273).rotation.z = s * 0.319
      bead(pet, cream, s * 0.078, 0.364, 0.412, 0.197, 0.153, 0.069)
    }
    if (kind === 'owl') continue
    bead(pet, ink, s * 0.142, 0.499, 0.389, 0.061, 0.089, 0.03, 8)
    bead(pet, cream, s * 0.142 - 0.011, 0.52, 0.403, 0.022, 0.022, 0.018, 6)
    bead(pet, '#f28e7a', s * 0.232, 0.383, 0.353, 0.099, 0.052, 0.032)
  }
  if (kind !== 'owl') bead(pet, ink, 0, tall ? 0.393 : 0.414, tall ? 0.445 : 0.407, 0.074, 0.041, 0.031)
  if (kind === 'pup') {
    bead(pet, '#ffd3aa', 0, 0.382, 0.417, 0.443, 0.297, 0.207, 18)
    for (const s of sides) {
      bead(pet, '#915947', 0.12 * s, 0.396, 0.514, 0.046, 0.057, 0.022)
      bead(pet, ink, s * 0.282, 0.263, 0.28, 0.194, 0.344, 0.117).rotation.z = s * 0.43
    }
  }
  if (kind === 'blob') {
    for (const s of sides) {
      bead(pet, ink, s * 0.169, 0.511, 0.355, 0.102, 0.256, 0.087).rotation.z = s * 0.305
      bead(pet, cream, s * 0.18, 0.565, 0.384, 0.052, 0.11, 0.036).rotation.z = s * 0.39
      bead(pet, fur, s * 0.184, 0.637, 0.349, 0.228, 0.054, 0.097).rotation.z = s * 0.558
    }
  }
  if (kind === 'owl') {
    bead(pet, cream, 0, 0.502, 0.216, 1.04, 0.666, 0.5, 24)
    bead(pet, ink, 0, 0.608, 0.419, 0.896, 0.168, 0.097, 22)
    for (const s of sides) {
      bead(pet, '#f4be42', s * 0.167, 0.61, 0.466, 0.104, 0.116, 0.037)
      bead(pet, '#fff4b8', s * 0.16, 0.638, 0.485, 0.035, 0.034, 0.013, 6)
    }
    bead(pet, cream, 0.372, 0.291, 0.24, 0.263, 0.272, 0.327)
  }
  return pet
}
