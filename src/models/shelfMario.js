import { group, mat, sheet, stand, wire } from './kit.js'
import { bead, sculpt } from './shelfToys.js'

const red = '#ed1826',
  denim = '#1450b8',
  white = '#fffdf4',
  skin = '#ffd3a3',
  hair = '#60311c',
  black = '#171317'
const sides = [-1, 1]
const tau = 2 * Math.PI

// A raised cloth patch, wrapped over the same curved surface as the stuffing.
function patch(parent, surface, color, x, y, w, h, lift) {
  sheet(parent, mat(color), 32, 5, (u, v) => {
    const a = tau * u
    return surface(x + w * Math.cos(a) * (1 - v), y + h * Math.sin(a) * (1 - v), lift + 0.001 * v)
  })
}

function cap(head) {
  const hat = group(head, 0, 0.243, -0.021)
  bead(hat, red, 0, 0, 0, 0.632, 0.37, 0.605, 40)
  bead(hat, '#d9091a', 0, -0.093, 0.208, 0.553, 0.049, 0.345, 36).rotation.x = -0.15
  const seam = Array.from({ length: 27 }, (_, i) => {
    const a = (Math.PI * i) / 26
    return [0.274 * Math.cos(a), -0.086 + 0.025 * Math.sin(a), 0.208 + 0.169 * Math.sin(a)]
  })
  wire(hat, '#ad1420', 0.003, seam, 32, 5)
  for (const s of sides) {
    const join = Array.from({ length: 18 }, (_, i) => {
      const a = (i / 17) * 2.07
      return [s * 0.316 * Math.sin(a) * 0.79, 0.185 * Math.cos(a), 0.3025 * Math.sin(a) * 0.613]
    })
    wire(hat, '#c01021', 0.0026, join, 20, 5)
  }
  bead(hat, red, 0, 0.183, 0, 0.06, 0.021, 0.056, 14)
  const front = (x, y, lift) => [x, y, 0.3025 * Math.sqrt(1 - (x / 0.316) ** 2 - (y / 0.185) ** 2) + lift]
  patch(hat, front, white, 0, 0.026, 0.103, 0.081, 0.003)
  wire(
    hat,
    '#ffebd9',
    0.003,
    Array.from({ length: 37 }, (_, i) =>
      front(0.103 * Math.cos((tau * i) / 36), 0.026 + 0.081 * Math.sin((tau * i) / 36), 0.003),
    ),
    40,
    5,
  )
  // Both halves of the red M follow the curvature of the white appliqué.
  for (const s of sides) {
    const top = [
      [0, 0.032],
      [0.048, 0.082],
      [0.086, -0.013],
    ]
    const base = [
      [0, -0.008],
      [0.038, 0.032],
      [0.053, -0.017],
    ]
    sheet(hat, mat('#ec1023'), 16, 4, (u, v) => {
      const t = 2 * (s > 0 ? u : 1 - u),
        i = Math.min(1, Math.floor(t))
      const edge = (points, k) => points[i][k] + (points[i + 1][k] - points[i][k]) * (t - i)
      const mix = (k) => edge(base, k) * (1 - v) + edge(top, k) * v
      return front(s * mix(0), mix(1), 0.007)
    })
  }
}

function face(head) {
  function profile(y) {
    const r = Math.sqrt(Math.max(0, 1 - (y / 0.235) ** 2))
    return [0.265 * r * (1 + 0.071 * Math.exp(-((y + 0.079) ** 2) / 0.003)), 0.238 * r]
  }
  function front(x, y, lift = 0) {
    const [w, d] = profile(y)
    return [x, y, d * Math.sqrt(1 - (x / w) ** 2) + lift]
  }
  sheet(head, mat(skin), 56, 32, (u, v) => {
    const a = tau * (u - 0.5),
      y = 0.235 * Math.sin(Math.PI * (v - 0.5))
    const [w, d] = profile(y)
    return [w * Math.sin(a), y, d * Math.cos(a)]
  })
  bead(head, hair, 0, 0.007, -0.106, 0.542, 0.449, 0.399, 28)
  for (const s of sides) {
    bead(head, hair, s * 0.159, -0.111, -0.137, 0.174, 0.183, 0.193, 16)
    bead(head, skin, s * 0.274, -0.033, -0.014, 0.124, 0.153, 0.09, 20)
    bead(head, '#f0aa80', s * 0.285, -0.03, 0.021, 0.067, 0.092, 0.027, 16)
    // Layered felt sideburns, tucked under the cap.
    const lock = group(head, s * 0.232, 0, 0.088)
    lock.rotation.y = s * 0.92
    sculpt(
      lock,
      hair,
      [
        [-0.074, 0, 0, -s * 0.029],
        [-0.065, 0.026, 0.022, -s * 0.019],
        [-0.038, 0.047, 0.031, -s * 0.012],
        [0.003, 0.047, 0.035, s * 0.009],
        [0.052, 0.043, 0.038, s * 0.012],
        [0.102, 0.062, 0.047],
        [0.154, 0.043, 0.036],
        [0.169, 0],
      ],
      18,
    )

    const x = s * 0.088
    patch(head, front, white, x, 0.021, 0.055, 0.072, 0.002)
    patch(head, front, '#173556', x * 0.89, 0.018, 0.036, 0.058, 0.0045)
    patch(head, front, '#1598de', x * 0.89, 0.015, 0.033, 0.053, 0.0065)
    patch(head, front, black, x * 0.84, 0.023, 0.022, 0.039, 0.009)
    patch(head, front, white, x * 0.84 - 0.006, 0.046, 0.011, 0.014, 0.0115)
    const brow = (t) => front(s * (0.029 + 0.125 * t), 0.088 + 0.036 * Math.sin(Math.PI * t) - 0.003 * t, 0.004)
    sheet(head, mat(black), 18, 3, (u, v) => {
      const t = s === 1 ? u : 1 - u
      const [x, y] = brow(t)
      return front(x, y + (v - 0.5) * 0.033 * Math.sin(Math.PI * t) ** 0.53, 0.004)
    })
  }
  wire(
    head,
    '#7a3324',
    0.004,
    Array.from({ length: 17 }, (_, i) => {
      const t = i / 8 - 1
      return front(0.081 * t, -0.166 + 0.028 * t * t, 0.002)
    }),
    18,
    5,
  )
  // Six rounded lobes taper to raised tips on the cheeks.
  const moustache = (u, v) => {
    const t = u * 2 - 1,
      a = Math.abs(t)
    const top = -0.056 - 0.033 * Math.sin(Math.PI * a) + 0.025 * a * a
    const bottom = -0.115 + 0.084 * a ** 3 - 0.036 * Math.abs(Math.sin(3 * Math.PI * a)) ** 0.62 * (1 - 0.3 * a)
    return front(0.196 * t, bottom * (1 - v) + top * v, 0.005 + 0.011 * Math.sin(Math.PI * v) * (1 - a * a))
  }
  sheet(head, mat(black), 72, 6, moustache)
  for (const v of [0, 1])
    wire(
      head,
      black,
      0.004,
      Array.from({ length: 73 }, (_, i) => moustache(i / 72, v)),
      74,
      5,
    )
  bead(head, '#ffbf90', 0, -0.043, 0.261, 0.204, 0.158, 0.164, 28)
}

function outfit(toy) {
  bead(toy, red, 0, 0.35, -0.017, 0.426, 0.327, 0.381, 24)
  sculpt(
    toy,
    denim,
    [
      [0, 0],
      [0.003, 0.111, 0.115],
      [0.04, 0.18, 0.165],
      [0.13, 0.227, 0.213],
      [0.221, 0.23, 0.218],
      [0.283, 0.211, 0.197],
      [0.315, 0.182, 0.166],
      [0.323, 0],
    ],
    32,
  )
  for (const s of sides) {
    const strap = Array.from({ length: 12 }, (_, i) => {
      const t = i / 11
      return [s * (0.126 + 0.026 * t), 0.285 + t * 0.143, 0.16 - 0.043 * t - 0.062 * t * t]
    })
    wire(toy, denim, 0.033, strap, 12, 9)
    bead(toy, '#ffc321', s * 0.126, 0.283, 0.191, 0.062, 0.062, 0.023, 18).rotation.y = s * 0.45
    const arm = group(toy, s * 0.194, 0.357, 0)
    arm.rotation.z = s * 0.665
    arm.rotation.x = -0.635
    bead(arm, red, 0, -0.075, 0, 0.136, 0.237, 0.151, 18)
    bead(arm, white, 0, -0.164, 0, 0.157, 0.065, 0.152, 18)
    bead(arm, white, 0, -0.226, 0.008, 0.162, 0.165, 0.155, 20)
    bead(arm, white, -s * 0.056, -0.202, 0.061, 0.074, 0.103, 0.073, 14).rotation.z = s * 0.52
    for (const k of sides)
      wire(
        arm,
        '#dbd2c7',
        0.0025,
        [
          [k * 0.022, -0.251, 0.078],
          [k * 0.022, -0.279, 0.065],
          [k * 0.021, -0.296, 0.044],
        ],
        6,
        5,
      )
    const leg = group(toy, s * 0.126, 0.099, 0.13)
    leg.rotation.y = 0.198 * s
    bead(leg, denim, 0, 0.017, 0.006, 0.211, 0.219, 0.289, 22)
    bead(leg, '#7d3b1b', 0, 0.002, 0.135, 0.204, 0.204, 0.203, 22)
    bead(leg, '#b77037', 0, 0.002, 0.205, 0.179, 0.174, 0.074, 22)
    wire(
      leg,
      '#9f5126',
      0.003,
      Array.from({ length: 29 }, (_, i) => [
        0.087 * Math.cos((tau * i) / 28),
        0.002 + 0.085 * Math.sin((tau * i) / 28),
        0.212,
      ]),
      30,
      5,
    )
  }
}

export function marioPlush(row, x, z, size, yaw, tilt) {
  const toy = stand(row, x, 0, z, size, yaw)
  toy.name = 'Mario'
  toy.userData.plush = true
  outfit(toy)
  const head = group(toy, 0, 0.631, 0)
  head.rotation.set(0.054, 0, tilt)
  face(head)
  cap(head)
}
