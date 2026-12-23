import { DoubleSide } from 'three'
import { bead, bow, sculpt } from './shelfToys.js'
import { cylinder, group, mat, noise, paint, printed, sheet, stand, wire } from './kit.js'

const black = '#201d2c',
  milk = '#fff4df',
  ruby = '#ac1b34',
  sides = [-1, 1]
const styles = {
  flax: ['#efcc9e', '#a8cacc', '#5b76b8', '#ffdebf'],
  frost: ['#314c75', '#98c8d6', '#1c486e', '#99d3d8'],
  maple: ['#c35b45', '#e28b33', '#71cfea', '#ffcc94'],
  mint: ['#64b4a3', '#237c85', '#489b93', '#ffecd6'],
  midnight: ['#1b1b22', '#1b1922', '#191621', '#ffe7db'],
  violet: ['#8c71b2', '#bedae8', '#76659a', '#ffe6d9'],
  plum: ['#604882', '#eab1b4', '#7967a7', '#ffead7'],
  moss: ['#15274b', '#2c6e56', '#7ca64f', '#ffddb4'],
  sky: ['#a9d7ef', '#232026', '#b65260', '#ffe2d3'],
}
const names = Object.keys(styles)

// Each swatch wraps around the front half of a fabric head. Short diagonal
// threads run across the satin fills with a finer nap on the surrounding cloth.
const portraits = paint('#fff', {
  roughness: 0.93,
  map: printed(1920, 1152, (ctx, w, h) => {
    const random = noise(79)
    const ellipse = (fill, x, y, a, b, angle = 0) => {
      ctx.fillStyle = fill
      ctx.beginPath()
      ctx.ellipse(x, y, a, b, angle, 0, 2 * Math.PI)
      ctx.fill()
    }
    const arc = (stroke, width, x, y, u, v, a, b) => {
      ctx.lineWidth = width
      ctx.strokeStyle = stroke
      ctx.lineCap = 'round'
      ctx.beginPath()
      ctx.moveTo(x, y)
      ctx.quadraticCurveTo(u, v, a, b)
      ctx.stroke()
    }
    for (const [i, id] of names.entries()) {
      const [hair, , iris, skin] = styles[id]
      ctx.save()
      ctx.translate(((i % 5) + 0.5) * 384, (Math.floor(i / 5) + 0.5) * 576)
      ctx.scale(1.45, 2.175)
      ctx.fillStyle = skin
      ctx.fillRect(-133, -133, 266, 266)
      for (const side of sides) {
        ctx.save()
        ctx.scale(side, 1)
        const blush = ctx.createRadialGradient(68, 38, 0, 68, 38, 32)
        blush.addColorStop(0, '#ef877a9a')
        blush.addColorStop(1, '#ef877a00')
        ellipse(blush, 68, 38, 31, 23)
        if (id === 'frost' && side === -1) {
          arc('#22486b', 4, 24, 6, 48, 21, 76, 5)
          for (let j = 0; j < 3; j++) arc('#538c97', 2, 48 + j * 7, 22, 51 + j * 7, 30, 61 + j * 7, 30)
        } else if (id === 'maple') {
          ellipse(iris, 54, 12, 22, 21)
          ellipse('#e98867', 63, 43, 5, 8)
        } else if (id === 'flax') {
          ellipse(iris, 53, 15, 21, 24)
          ellipse('#a0c5eb', 54, 30, 13, 7)
          ellipse(milk, 53, 4, 18, 9)
          arc('#603e38', 5, 30, -3, 51, 0, 77, -8)
          arc('#8b5e42', 3, 29, -17, 55, -15, 68, -29)
        } else if (id === 'mint' || id === 'violet' || id === 'plum') {
          ellipse(hair, 52, 12, 24, 26)
          ellipse(iris, 52, 14, 22, 24)
          ellipse('#f9f3ff9e', 48, 7, 5, 6)
          ellipse('#fff4e19e', 56, 27, 3, 4)
          arc(hair, 3, 25, 2, 48, -23, 75, -1)
          arc(hair, 3, 32, -19, 54, -32, 72, -20)
          if (id === 'plum')
            for (let i = 0; i < 3; i++) arc('#b37379', 2, 47 + i * 8, 42, 43 + i * 8, 46, 42 + i * 8, 51)
        } else if (id === 'midnight') {
          ellipse(black, 51, 13, 23, 26)
          ellipse(iris, 51, 15, 20, 22)
          arc(black, 4, 27, -3, 53, -12, 77, -2)
        } else {
          ellipse(milk, 51, 12, 25, 28)
          ellipse(black, 48, 13, 20, 26)
          ellipse(iris, 48, 15, 18, 23)
          ellipse(black, 48, 5, 13, 17)
          ellipse('#fff9', 45, 32, 10, 4)
          ellipse('#fff', 40, 5, 6, 8)
          ellipse('#fffae1', 56, 21, 4, 4)
          arc(black, 6, 25, 0, 44, -24, 76, -6)
          arc(black, 3, 64, -9, 71, -9, 78, -17)
          arc(hair, 3, 29, -24, 53, -37, 70, -27)
        }
        ctx.restore()
      }
      if (id === 'plum' || id === 'mint') {
        ellipse('#594154', 0, 40, 22, 12)
        ellipse('#fff4e1', 0, 40, 18, 9)
        if (id === 'plum') for (const x of [-7, 6]) arc('#766278', 2, x, 32, x + 2, 41, x, 48)
      } else if (id === 'moss') {
        ellipse('#783e44', 0, 40, 18, 13)
        ellipse('#f69a93', 0, 45, 13, 6)
      } else if (id === 'midnight') ellipse('#55313d', 0, 39, 4, 5)
      else if (id === 'flax') {
        for (const s of sides) arc('#753f36', 2, 0, 41, 7 * s, 48, 14 * s, 39)
      } else arc('#6a342c', 3, -11, 36, 0, 46, 11, 36)
      ctx.restore()
    }
    const image = ctx.getImageData(0, 0, w, h)
    const pixels = image.data
    for (let y = 0; y < h; y++)
      for (let x = 0; x < w; x++) {
        const i = 4 * (x + y * w)
        const yarn = pixels[i] < 170 ? 12 * Math.cos(1.72 * x + 0.74 * y) : 0
        const grain = (random() - 0.54) * 34 + yarn
        for (let j = 0; j < 3; j++) pixels[i + j] += grain
      }
    ctx.putImageData(image, 0, 0)
  }),
})

function plushHead(root, id) {
  const [hair] = styles[id]
  const index = names.indexOf(id)
  const face = bead(root, portraits, 0, -0.022, 0.058, 0.905, 0.864, 0.814, 32)
  const { position, uv } = face.geometry.attributes
  for (let i = 0; i < position.count; i++) {
    // Slightly flattened chin and full cheeks, like a stuffed fabric panel.
    const y = position.getY(i)
    position.setX(i, position.getX(i) * (1 - 0.059 * y))
    uv.setXY(i, ((index % 5) + 0.5 + 0.487 * position.getX(i)) / 5, (1.5 - Math.floor(index / 5) + 0.487 * y) / 2)
  }
  face.geometry.computeVertexNormals()
  bead(root, hair, 0, 0.044, -0.094, 1.044, 1.014, 0.897, 28)
  const long = ['sky', 'moss', 'violet', 'maple'].includes(id)
  for (const s of sides) {
    const l = long ? 0.55 : 0.31
    bead(root, hair, 0.413 * s, 0.015 - l * 0.123, -0.02, 0.236, l + 0.425, 0.435, 18).rotation.z =
      s * (long ? 0.18 : 0.038)
    const seam = []
    for (let i = 0; i <= 12; i++) {
      const a = (i * Math.PI) / 12
      seam.push([s * 0.445 * Math.sin(a), 0.42 * Math.cos(a) - 0.022, 0.163])
    }
    wire(root, hair, 0.009, seam, 14, 5)
    if (long) bead(root, hair, 0.378 * s, -0.35, -0.186, 0.283, 0.693, 0.412, 16).rotation.z = s * 0.207
  }
  // Sewn fringe with one continuous crown and a different scallop pattern per doll.
  const part = {
    flax: 0,
    frost: 0.33,
    maple: -0.39,
    mint: 0,
    midnight: 0.2,
    violet: -0.18,
    plum: 0.29,
    moss: -0.26,
    sky: 0.27,
  }[id]
  const fringe = (t, v) => {
    const wave = Math.abs(Math.sin((t - part) * Math.PI * (id === 'maple' ? 1.24 : 2.34)))
    const y =
      id === 'sky'
        ? 0.204 - 0.102 * Math.cos(5 * t - 1) - 0.12 * t * t - 0.065 * Math.sin(10 * t + 2)
        : ['midnight', 'mint', 'violet', 'plum'].includes(id)
          ? 0.254 - 0.13 * t * t - 0.164 * Math.abs(Math.sin(t * 6.62 + index * 0.713)) ** 5
          : id === 'maple'
            ? 0.319 - 0.296 * Math.exp(-((t - 0.185) ** 2) / 0.061) - 0.296 * t * t
            : 0.247 - 0.162 * wave ** 3 - 0.16 * t * t + 0.056 * Math.sin(t * 6 + index)
    const angle = Math.asin(y / 0.549) * (1 - v) + (v * Math.PI) / 2
    const a = t * 1.48 + (1 - t * t) * (0.3 * part - 0.24 * Math.sin(4 * v + index))
    const r = (0.523 + 0.01 * Math.sin(13 * t) * (1 - v)) * Math.cos(angle)
    return [r * Math.sin(a), 0.554 * Math.sin(angle), r * Math.cos(a) - 0.03 * v]
  }
  sheet(root, mat(hair), 48, 9, (u, v) => fringe(2 * u - 1, v))
  const hem = Array.from({ length: 49 }, (_, i) => fringe(i / 24 - 1, 0))
  wire(root, hair, ['sky', 'midnight', 'mint', 'plum', 'violet', 'moss'].includes(id) ? 0.009 : 0.018, hem, 52, 6)
  if (id === 'sky' || id === 'moss') {
    for (const s of sides)
      for (let j = 0; j < 2; j++) {
        const tuft = group(root, 0, -0.163 * j, 0.032)
        sculpt(
          tuft,
          hair,
          [
            [-0.297, 0, 0, s * 0.201, 0.334],
            [-0.228, 0.098, 0.066, s * 0.327, 0.256],
            [-0.103, 0.13, 0.118, s * 0.401, 0.179],
            [0.055, 0.106, 0.132, s * 0.432, 0.095],
            [0.204, 0, 0, s * 0.39, 0.086],
          ],
          14,
        )
      }
  }
  for (const s of sides) {
    const path = Array.from({ length: 11 }, (_, j) => fringe(s * 0.63, j / 10))
    wire(root, hair, 0.007, path, 11, 4)
  }
}

function hood(head) {
  const cap = '#ad9d77'
  bead(head, cap, 0, 0.354, -0.07, 1.19, 0.714, 1.161, 22)
  bead(head, '#dbcb9f', 0, 0.269, 0.238, 1.19, 0.116, 0.84, 28)
  wire(
    head,
    '#9c8969',
    0.009,
    Array.from({ length: 21 }, (_, i) => {
      const a = (i * Math.PI) / 20
      return [0.566 * Math.cos(a), 0.287, 0.238 + 0.406 * Math.sin(a)]
    }),
    24,
    6,
  )
  for (const s of sides) {
    wire(
      head,
      '#887e5e',
      0.008,
      [
        [0, 0.712, -0.06],
        [s * 0.363, 0.624, 0.107],
        [s * 0.517, 0.369, 0.223],
      ],
      12,
    )
    bead(head, '#67744a', s * 0.091, 0.678, 0.128, 0.235, 0.057, 0.122).rotation.z = -s * 0.13
  }
}

function witchHat(head) {
  const hat = group(head, 0, 0.221, 0)
  hat.rotation.z = 0.086
  const navy = '#173252'
  const brim = (u, v) => {
    const a = u * 2 * Math.PI
    const r = 0.387 + 0.581 * v
    return [r * Math.sin(a), -0.052 * v - 0.004, 0.901 * r * Math.cos(a)]
  }
  const fabric = paint(navy, { side: DoubleSide, roughness: 0.95 })
  sheet(hat, fabric, 48, 5, brim)
  wire(
    hat,
    navy,
    0.022,
    Array.from({ length: 49 }, (_, i) => brim(i / 48, 1)),
    56,
    6,
  )
  sculpt(
    hat,
    '#eeeee7',
    [
      [-0.049, 0.971, 0.872],
      [0.014, 0.914, 0.832],
      [0.094, 0.692, 0.607],
      [0.187, 0.493, 0.47],
      [0.43, 0.443, 0.396, -0.027],
      [0.632, 0.306, 0.276, -0.104],
      [0.718, 0.161, 0.212, -0.208],
      [0.736, 0, 0, -0.341],
    ],
    36,
  )
  cylinder(hat, '#b1b9b5', 0, 0.219, 0, 0.506, 0.079, 0.49, 36)
  for (let i = -4; i <= 4; i++) {
    const a = i * 0.217
    bead(hat, milk, 0.503 * Math.sin(a), 0.217, 0.503 * Math.cos(a), 0.067, 0.067, 0.048, 8)
  }
}

export function plushDoll(parent, x, z, h, id, yaw = 0, tilt = 0) {
  const [hair, cloth, , skin] = styles[id]
  const toy = stand(parent, x, 0, z, h, yaw)
  toy.userData.plush = true
  const head = stand(toy, 0, 0.62, 0, id === 'flax' ? 0.75 : 0.676)
  head.rotation.z = tilt
  head.rotation.x = id === 'maple' ? 0.187 : 0.125
  plushHead(head, id)
  const pants =
    {
      maple: '#243862',
      mint: '#287985',
      midnight: '#b2b1b4',
      plum: '#8177a7',
      moss: '#33514c',
      sky: black,
    }[id] || cloth
  bead(toy, cloth, 0, 0.234, 0, 0.425, 0.455, 0.366, 18)
  cylinder(toy, pants, 0, 0.136, 0, 0.19, 0.064, 0.202, 20)
  for (const s of sides) {
    bead(toy, id === 'sky' ? skin : cloth, s * 0.227, 0.265, 0.039, 0.133, 0.262, 0.158, 14).rotation.z = s * 0.711
    bead(toy, skin, s * 0.298, 0.195, 0.088, 0.119, 0.117, 0.117, 12)
    bead(toy, pants, s * 0.122, 0.112, 0.111, 0.191, 0.213, 0.293, 14).rotation.x = 0.38
    const shoe = ['moss', 'sky'].includes(id) ? black : milk
    bead(toy, shoe, s * 0.122, 0.081, 0.208, 0.167, 0.163, 0.196, 16)
    wire(
      toy,
      pants,
      0.005,
      [
        [s * 0.2, 0.106, 0.07],
        [s * 0.206, 0.107, 0.149],
        [s * 0.173, 0.115, 0.25],
      ],
      8,
      5,
    )
    if (id === 'flax') {
      bead(head, hair, s * 0.469, -0.067, -0.188, 0.349, 0.813, 0.381, 18).rotation.z = s * 0.42
      bow(head, s * 0.253, 0.494, 0.061, 0.302, ruby).rotation.z = -s * 0.31
    }
    if (id === 'sky') {
      wire(
        head,
        '#411f29',
        0.097,
        [
          [0.382 * s, 0.133, -0.018],
          [0.544 * s, 0.294, -0.019],
          [0.502 * s, 0.526, -0.014],
          [0.357 * s, 0.519, 0.033],
        ],
        16,
        10,
      )
      bead(head, '#411f29', 0.355 * s, 0.511, 0.021, 0.192, 0.193, 0.192, 16)
      wire(
        head,
        '#8b343a',
        0.033,
        [
          [0.498 * s, 0.24, 0.048],
          [0.531 * s, 0.419, 0.067],
          [0.452 * s, 0.54, 0.083],
          [0.345 * s, 0.517, 0.095],
        ],
        14,
        8,
      )
      bead(head, hair, 0.436 * s, -0.22, 0.154, 0.157, 0.462, 0.172).rotation.z = -s * 0.298
    }
    if (id === 'mint') {
      const trim = '#b9c93d'
      wire(
        toy,
        trim,
        0.025,
        [
          [s * 0.142, 0.385, 0.086],
          [s * 0.13, 0.286, 0.148],
          [s * 0.118, 0.192, 0.154],
        ],
        8,
      )
      bead(toy, '#f2c65c', s * 0.118, 0.243, 0.17, 0.049, 0.049, 0.022, 8)
    }
  }
  if (id === 'moss') {
    hood(head)
    for (const s of sides)
      wire(
        toy,
        '#d3bb90',
        0.009,
        [
          [s * 0.137, 0.336, 0.089],
          [0, 0.245, 0.192],
          [-s * 0.12, 0.185, 0.15],
        ],
        9,
      )
    cylinder(toy, '#704938', 0, 0.175, 0, 0.209, 0.047, 0.22, 20)
    bead(toy, '#dfaf65', 0, 0.175, 0.219, 0.078, 0.053, 0.015)
  }
  if (id === 'frost') {
    witchHat(head)
    bow(toy, 0, 0.296, 0.191, 0.154, '#b7dcda')
    for (const s of sides)
      wire(toy, '#c7e6dd', 0.008, [
        [s * 0.08, 0.319, 0.172],
        [s * 0.132, 0.223, 0.166],
        [s * 0.116, 0.171, 0.161],
      ])
  }
  if (id === 'maple') {
    const knot = bow(head, 0.332, 0.454, 0.302, 0.425, ruby)
    knot.rotation.z = -0.56
    for (const s of sides) {
      bead(knot, ruby, s * 0.359, 0.087, 0.12, 0.514, 0.621, 0.183, 16).rotation.z = s * 0.387
      wire(
        knot,
        '#7e122e',
        0.018,
        [
          [0.109 * s, 0.018, 0.174],
          [s * 0.277, 0.074, 0.216],
          [s * 0.445, 0.086, 0.202],
        ],
        7,
      )
    }
    bow(toy, 0, 0.317, 0.166, 0.122, milk)
    bead(toy, ruby, 0, 0.315, 0.206, 0.05, 0.069, 0.035)
  }
  if (id === 'violet') bow(head, 0.337, 0.407, 0.167, 0.199, '#e5a7bb').rotation.z = -0.48
  if (id === 'sky') {
    for (const s of sides) bead(toy, milk, s * 0.047, 0.347, 0.154, 0.102, 0.099, 0.029, 14).rotation.z = s * 0.68
    bead(toy, '#a6694e', 0, 0.313, 0.176, 0.04, 0.035, 0.02)
  }
  if (id === 'plum') {
    const flag = group(toy, -0.209, 0.236, 0.253)
    flag.rotation.z = -0.047
    cylinder(flag, '#846546', 0, 0.002, 0, 0.011, 0.402, 0.011, 8)
    for (let j = 0; j < 3; j++)
      for (let i = 0; i < 3; i++) {
        const color = ['#e59a89', '#ead89d', '#a6d2a0', '#73bcc7', '#c39ec9', '#f2d4d2'][(j * 3 + i) % 6]
        sheet(flag, mat(color), 4, 2, (u, v) => [
          0.074 * (i + u),
          0.18 - 0.064 * (j + 1 - v),
          0.017 * Math.sin(1.76 * (i + u)),
        ])
      }
    bead(flag, milk, 0.045, 0.205, 0, 0.103, 0.081, 0.057)
    for (const x of [0.026, 0.067]) bead(flag, black, x, 0.21, 0.026, 0.011, 0.02, 0.012, 8)
  }
  if (id === 'plum') {
    for (const [i, color] of ['#81b0bc', '#d2b5d3', '#ecd693'].entries()) {
      cylinder(toy, color, 0, 0.176 + i * 0.058, 0, 0.217 - i * 0.007, 0.058, 0.212 - i * 0.01, 20)
    }
  }
  if (id === 'midnight') {
    for (let i = -4; i <= 4; i++) {
      const a = i * 0.28
      wire(
        toy,
        black,
        0.007,
        [
          [0.2 * Math.sin(a), 0.106, 0.2 * Math.cos(a)],
          [0.207 * Math.sin(a), 0.168, 0.207 * Math.cos(a)],
        ],
        3,
        4,
      )
    }
  }
  if (id === 'flax') bow(toy, 0, 0.3, 0.18, 0.2, '#92d6be')
  if (id === 'mint') {
    for (const [j, c] of ['#ffe356', '#e791a1', '#86a1d4'].entries()) {
      bead(head, c, -0.287 + j * 0.233, 0.52, 0.134, 0.27, 0.128, 0.31, 12).rotation.z = 0.51 - j * 0.47
    }
    cylinder(head, '#94b036', 0, 0.48, 0, 0.276, 0.116, 0.222, 18)
    bow(head, 0.161, 0.522, 0.121, 0.244, '#ecbe50')
  }
  return toy
}
