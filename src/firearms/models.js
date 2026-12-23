import { ExtrudeGeometry, Group, Mesh, PlaneGeometry, Shape, SRGBColorSpace, TorusGeometry } from 'three'
import { batch, block, cylinder, group, noise, oval, paint, place, printed, wire } from '../models/kit.js'

// Art space is side-on, muzzle toward +X. Convert to room metres at the root.
const steel = paint('#414955', { metalness: 0.76, roughness: 0.35 })
const edge = paint('#828991', { metalness: 0.81, roughness: 0.28 })
const dark = paint('#1c2027', { metalness: 0.58, roughness: 0.43 })
const bore = paint('#080b10', { roughness: 0.95 })
const nickel = paint('#b5b9bb', { metalness: 0.7, roughness: 0.29 })
const brass = paint('#cf9252', { metalness: 0.63, roughness: 0.32 })
const sand = paint('#ad8763', { metalness: 0.38, roughness: 0.49 })
const olive = paint('#666a4a', { metalness: 0.28, roughness: 0.57 })
const blue = paint('#384859', { metalness: 0.42, roughness: 0.49 })
const glass = paint('#174b53', { metalness: 0.59, roughness: 0.13 })
const dot = paint('#ff6938', { emissive: '#fb4713', emissiveIntensity: 1.5 })
const random = noise(319)
const stipple = printed(128, 128, (ctx) => {
  for (let y = 0; y < 128; y++)
    for (let x = 0; x < 128; x++) {
      const value = 80 + random() * 170
      ctx.fillStyle = 'rgb(' + [value, value, value].join(',') + ')'
      ctx.fillRect(x, y, 1, 1)
    }
})
const rubber = paint('#26282c', { bumpMap: stipple, bumpScale: 0.0008, roughness: 0.77 })
const grain = printed(512, 256, (ctx) => {
  ctx.fillStyle = '#af6940'
  ctx.fillRect(0, 0, 512, 256)
  for (let i = 0; i < 1800; i++) {
    const y = random() * 285 - 15,
      bend = 26 * Math.sin(y / 47)
    ctx.strokeStyle = random() < 0.65 ? '#32130a20' : '#fdd09822'
    ctx.lineWidth = random() * 2
    ctx.beginPath()
    ctx.moveTo(0, y)
    ctx.bezierCurveTo(210, y + bend, 365, y - bend, 512, y)
    ctx.stroke()
  }
})
if (grain) grain.colorSpace = SRGBColorSpace
const walnut = paint('#b39685', { map: grain, roughness: 0.42 })
const rose = paint('#a56152', { map: grain, roughness: 0.36 })
// A single tiled finish for machined surfaces. Project it in model space so
// details on the large panels and the tiny controls have the same grain.
const patina = printed(512, 512, (ctx) => {
  const pixels = ctx.createImageData(512, 512)
  for (let i = 0; i < pixels.data.length; i += 4) {
    const v = 196 + random() * 59
    pixels.data.set([v, v, v, 255], i)
  }
  ctx.putImageData(pixels, 0, 0)
  ctx.lineWidth = 0.8
  for (let i = 0; i < 630; i++) {
    ctx.strokeStyle = random() < 0.5 ? '#fff6' : '#1e21273c'
    ctx.beginPath()
    const x = random() * 512,
      y = random() * 512
    ctx.moveTo(x, y)
    ctx.lineTo(x + random() ** 4 * 55, y + random() * 8 - 4)
    ctx.stroke()
  }
})
const coatings = [steel, dark, nickel, brass, olive, sand, blue, edge]
for (const mat of coatings) {
  mat.map = patina
  mat.roughnessMap = patina
}
function finish(part) {
  batch(part)
  for (const mesh of part.children) {
    if (!coatings.includes(mesh.material)) continue
    const { position, normal, uv } = mesh.geometry.attributes
    for (let i = 0; i < position.count; i++) {
      const x = position.getX(i),
        y = position.getY(i),
        z = position.getZ(i)
      uv.setXY(i, (Math.abs(normal.getX(i)) > 0.8 ? z : x) / 155, (Math.abs(normal.getY(i)) > 0.8 ? z : y) / 155)
    }
  }
}

function stamp(root, text, x, y, z, w) {
  const map = printed(512, 96, (ctx) => {
    ctx.fillStyle = '#e5e1d3'
    ctx.font = 'bold 57px monospace'
    ctx.textAlign = 'center'
    ctx.fillText(text.toUpperCase(), 256, 69, 488)
  })
  if (!map) return
  map.colorSpace = SRGBColorSpace
  const ink = paint('#dfdbcf', { map, alphaTest: 0.5, roughness: 0.58 })
  for (const sign of sides) {
    const plate = place(root, new Mesh(new PlaneGeometry(w, w * 0.1875), ink), x, y, sign * z)
    if (sign < 0) plate.rotation.y = pi
  }
}
const sides = [-1, 1]
const pi = Math.PI

function profile(parent, material, points, depth, bevel = 2) {
  const shape = new Shape()
  for (const [i, [x, y]] of points.entries()) i ? shape.lineTo(x, y) : shape.moveTo(x, y)
  shape.closePath()
  const geometry = new ExtrudeGeometry(shape, {
    depth: depth - 2 * bevel,
    bevelThickness: bevel,
    bevelSize: bevel,
    bevelSegments: 3,
  })
  if (material.map) {
    const { uv, position } = geometry.attributes
    for (let i = 0; i < position.count; i++) uv.setXY(i, position.getX(i) / 350, position.getY(i) / 175)
  }
  return place(parent, new Mesh(geometry, material), 0, 0, bevel - depth / 2)
}

function tube(root, mat, start, end, y, r, taper = r, z = 0) {
  const mesh = cylinder(root, mat, (start + end) / 2, y, z, r, end - start, taper, 32)
  mesh.rotation.z = -pi / 2
  return mesh
}
function ring(root, mat, x, y, radius, wireSize) {
  const mesh = place(root, new Mesh(new TorusGeometry(radius, wireSize, 10, 40), mat), x, y, 0)
  mesh.rotation.y = pi / 2
}
function pins(root, z, points) {
  for (const [x, y, r = 3] of points)
    for (const s of sides) {
      cylinder(root, edge, x, y, s * z, r, 1.6).rotation.x = pi / 2
      cylinder(root, dark, x, y, s * (z + 0.8), r * 0.64, 1, r * 0.64, 6).rotation.x = pi / 2
    }
}
function muzzleTip(root, x, r, mat = steel) {
  tube(root, mat, x - 9, x, 0, r)
  tube(root, bore, x, x + 0.2, 0, r * 0.68)
  ring(root, edge, x, 0, r * 0.79, 0.65)
}
function trigger(root, width = 62, y = -43) {
  wire(root, dark, 4, [
    [9, y, 0],
    [14, y - 31, 0],
    [width - 5, y - 30, 0],
    [width, y, 0],
  ])
  wire(root, edge, 3.2, [
    [32, y, 0],
    [30, y - 13, 0],
    [39, y - 23, 0],
  ])
}
function grip(root, material, y, length, width, depth) {
  const h = group(root, 0, y, 0)
  h.rotation.z = -0.28
  block(h, material, 0, -length / 2, 0, width, length, depth, 8)
  for (const s of sides) {
    block(
      h,
      material === rubber ? dark : material,
      0,
      -length * 0.55,
      s * (depth / 2 - 1),
      width * 0.81,
      length * 0.72,
      5,
      2,
    )
    for (let i = 0; i < 10; i++)
      block(h, rubber, 0, -length * (0.27 + i * 0.06), s * (depth / 2 + 1.5), width * 0.67, 1.2, 1).rotation.z = 0.15
  }
  pins(h, depth / 2 + 1.6, [
    [0, -length * 0.16],
    [0, -length * 0.93],
  ])
}
function sights(root, back, front, y, base) {
  block(root, dark, back, (base + y - 4) / 2, 0, 13, y - base - 4, 26, 2)
  for (const s of sides) {
    block(root, dark, back, y - 3, s * 8, 13, 8, 8, 1)
    oval(root, nickel, back - 6.6, y - 2, s * 8, 1, 2.7, 2.7)
  }
  block(root, dark, front, (base + y) / 2, 0, 11, y - base, 4, 1)
  tube(root, dot, front - 6, front + 4, y - 1, 1.5)
}
function sidearm({ id, muzzle, sight }, body, action, mag) {
  if (id === 'vale') {
    trigger(body, 61, -23)
    grip(body, rubber, -16, 106, 49, 30)
    block(mag, steel, -16, -75, 0, 32, 87, 20, 2).rotation.z = -0.28
    block(mag, dark, -29, -120, 0, 52, 11, 33, 3).rotation.z = -0.18
    profile(
      body,
      dark,
      [
        [-38, -6],
        [141, -6],
        [139, -19],
        [67, -19],
        [55, -27],
        [-19, -26],
      ],
      31,
    )
    for (let i = 0; i < 6; i++) block(body, steel, 79 + i * 10, -21, 0, 7, 4, 27, 1)
    block(action, steel, 54, 3, 0, 188, 23, 29, 4)
    block(action, dark, -40, 3, 0, 2, 17, 24, 1)
    tube(body, dark, 20, muzzle, 0, 9)
    muzzleTip(body, muzzle, 8.5)
    for (const s of sides) {
      for (const x of [-32, -27, -22, -17, -12, -7, 108, 113, 118, 123, 128, 133])
        block(action, dark, x, 2, s * 14.55, 2.7, 16, 1).rotation.z = -0.28
      block(body, edge, 1, -13, s * 16, 26, 4, 3, 1)
    }
    block(action, dark, 42, 11, 5, 38, 8, 20, 2)
    block(action, edge, 42, 12, 5, 35, 6.5, 18, 1)
    pins(body, 16, [
      [23, -16],
      [58, -14, 2],
    ])
    stamp(action, 'Vale S9', 78, 2, 14.7, 47)
    for (const s of sides) {
      block(body, dark, 10, -25, s * 15, 13, 7, 4, 2)
      block(action, edge, 52, -6, s * 14.5, 97, 0.65, 0.5)
    }
    sights(action, -28, 137, sight, 14)
    return
  }
  grip(body, walnut, -25, 105, 53, 35)
  trigger(body, 59, -34)
  profile(
    body,
    nickel,
    [
      [-29, 9],
      [-8, 18],
      [91, 18],
      [93, -22],
      [71, -36],
      [14, -37],
      [-22, -46],
    ],
    37,
    3,
  )
  tube(body, nickel, 90, muzzle, 0, 14, 12)
  block(body, steel, 150, -13, 0, 111, 11, 18, 4)
  block(body, nickel, 146, 13, 0, 119, 8, 15, 2)
  muzzleTip(body, muzzle, 12, nickel)
  tube(action, steel, 20, 83, -7, 25)
  for (let i = 0; i < 9; i++) block(body, steel, 106 + i * 10, 14, 0, 6, 4, 16, 1)
  block(body, steel, 1, -5, 0, 24, 11, 42, 4)
  pins(body, 21, [[0, -5]])
  for (let i = 0; i < 6; i++) {
    const a = (i * pi) / 3
    tube(action, brass, 17, 21, -7 + 15 * Math.sin(a), 5, 5, 15 * Math.cos(a))
  }
  for (const x of [21, 78]) tube(action, nickel, x, x + 4, -7, 25.5)
  for (let i = 0; i < 6; i++) {
    const a = (i * pi) / 3
    tube(action, dark, 37, 76, -7 + 22 * Math.sin(a), 4, 4, 22 * Math.cos(a))
  }
  block(body, dark, -18, 14, 0, 14, 34, 12, 3).rotation.z = 0.65
  pins(body, 19, [
    [-12, -12],
    [2, -24],
    [89, 8, 2],
  ])
  sights(body, 0, 196, sight, 17)
}
function rail(root, x, end, y) {
  block(root, dark, (x + end) / 2, y, 0, end - x, 7, 18, 1)
  for (let i = x + 4; i < end; i += 11) block(root, steel, i, y + 5, 0, 7, 5, 24, 1)
}
function optic(body, y) {
  block(body, dark, 87, 45, 0, 74, 14, 42, 3)
  block(body, steel, 90, 56, 0, 64, 13, 38, 3)
  for (let x = 58; x <= 92; x += 5) ring(body, dark, x, y, 23, 4)
  for (const x of [56, 94]) ring(body, steel, x, y, 24, 2)
  for (const s of sides) {
    cylinder(body, steel, 75, y, 27 * s, 11, 8).rotation.x = pi / 2
    cylinder(body, rubber, 75, y, 32 * s, 9, 5).rotation.x = pi / 2
  }
  for (const s of sides) block(body, dark, 74, y, s * 23, 27, 29, 7, 3)
  pins(body, 21, [
    [63, 45],
    [108, 45],
  ])
  cylinder(body, steel, 80, y + 27, 0, 9, 6)
  oval(body, dot, 76, y, 0, 2.5, 2.5, 2.5)
}
function stock(body, material, compact) {
  const x = compact ? -248 : -312
  tube(body, steel, x + 16, -31, 0, 14)
  for (const p of [-76, -66, -56]) tube(body, dark, p, p + 7, 0, 17)
  for (let i = 0; i < 10; i++) block(body, dark, x - 13, 6 - i * 10, 0, 8, 4, 48, 2)
  if (compact) {
    tube(body, steel, x + 14, -26, -43, 8)
    block(body, rubber, x + 6, -32, 0, 37, 116, 43, 7)
    block(body, steel, -47, -20, 0, 28, 74, 48, 4)
    pins(body, 24, [[-48, -42, 6]])
    return
  }
  if (material === olive) {
    profile(
      body,
      material,
      [
        [x, 17],
        [-62, 17],
        [-60, -37],
        [-145, -35],
        [x, -100],
      ],
      49,
      6,
    )
    block(body, rubber, x + 97, 19, 0, 160, 26, 54, 6)
    block(body, rubber, x - 6, -42, 0, 22, 132, 54, 6)
    for (const s of sides) {
      const pad = group(body, x + 86, -33, s * 25)
      pad.rotation.z = 0.32
      block(pad, dark, 0, 0, 0, 104, 31, 5, 2)
      for (let i = 0; i < 8; i++) block(pad, steel, -40 + i * 11, 0, s * 3, 5, 23, 2, 1)
    }
    pins(body, 25, [
      [x + 20, -70, 6],
      [-92, -14, 4],
    ])
    return
  }
  profile(
    body,
    material,
    [
      [x, 16],
      [-109, 16],
      [-85, 4],
      [-91, -23],
      [-147, -28],
      [-195, -50],
      [x, -97],
    ],
    46,
    5,
  )
  block(body, rubber, x - 6, -40, 0, 21, 125, 52, 6)
  block(body, dark, x + 91, -28, 0, 64, 21, 50, 5)
  for (const s of sides) {
    block(body, steel, x + 83, -29, 26 * s, 38, 11, 5, 2)
    block(body, rubber, x + 122, -6, 23 * s, 133, 9, 4, 2)
  }
  pins(body, 24, [
    [x + 27, -69, 7],
    [-184, -24, 4],
  ])
  tube(body, material, x + 2, -138, 12, 15)
  pins(body, 23, [
    [x + 23, -49, 6],
    [-131, 1, 4],
  ])
}
function magazine(mag, x, y, width, length, angle, material) {
  const m = group(mag, x, y, 0)
  m.rotation.z = angle
  block(m, material, 0, -length / 2, 0, width, length, 33, 5)
  block(m, dark, 0, -length, 0, width + 7, 12, 39, 3)
  for (const s of sides)
    for (let i = -1; i <= 1; i++)
      block(m, dark, i * width * 0.24, -length * 0.56, s * 16.6, width * 0.1, length * 0.68, 2, 1)
  pins(m, 17, [[0, -length * 0.16, 2.5]])
}
function tactical(spec, body, action, mag) {
  const { id, muzzle, sight } = spec
  const compact = id === 'swift',
    burst = id === 'osprey'
  const mat = compact ? blue : burst ? olive : sand
  stock(body, mat, compact)
  stamp(body, spec.name, 106, -32, 25, 64)
  grip(body, rubber, -37, 111, 53, 36)
  trigger(body, 75)
  profile(
    body,
    mat,
    [
      [-57, 15],
      [-35, 26],
      [158, 26],
      [173, 12],
      [159, -51],
      [84, -58],
      [65, -40],
      [-33, -39],
    ],
    49,
    3,
  )
  block(body, dark, 57, -15, 0, 228, 5, 51, 1)
  block(body, steel, 51, 6, 0, 198, 29, 50, 4)
  for (const s of sides) {
    block(body, bore, 75, 5, s * 25, 108, 18, 2, 1)
    block(action, edge, 91, 5, s * 26, 71, 15, 2, 1)
    block(action, dark, 79, 5, s * 28, 11, 16, 6, 1)
    block(body, dark, 6, -28, s * 26, 34, 9, 5, 2).rotation.z = 0.22
    oval(body, dot, 25, -22, s * 25, 4, 4, 2)
  }
  pins(body, 26, [
    [-35, -25, 5],
    [0, -28, 5],
    [57, -31, 3],
    [137, -38, 4],
  ])
  block(body, mat, 117, -50, 0, 77, 13, 49, 3).rotation.z = -0.07
  if (burst) {
    profile(
      mag,
      steel,
      [
        [80, -44],
        [148, -44],
        [152, -96],
        [167, -133],
        [194, -167],
        [131, -195],
        [97, -147],
        [83, -103],
      ],
      34,
      3,
    )
    for (const s of sides)
      for (let i = 0; i < 3; i++) {
        const x = 93 + i * 19
        wire(mag, dark, 3, [
          [x, -68, s * 17],
          [x + 8, -114, s * 17],
          [x + 33, -165 + i * 6, s * 17],
        ])
      }
    block(mag, dark, 163, -181, 0, 81, 13, 40, 3).rotation.z = 0.43
  } else magazine(mag, 112, -45, compact ? 40 : 64, compact ? 158 : 119, compact ? -0.09 : 0.14, compact ? steel : rubber)
  tube(body, steel, 151, muzzle, 0, 14, 10)
  const end = muzzle - (compact ? 54 : burst ? 122 : 89)
  const guard = compact ? rubber : mat
  block(body, guard, (154 + end) / 2, 0, 0, end - 154, 57, 53, 8)
  block(body, dark, 167, 0, 0, 12, 61, 57, 3)
  for (const s of sides) {
    for (let x = 195; x < end - 15; x += 36) {
      for (const y of [-12, 12]) block(body, bore, x, y, s * 26.5, 26, 9, 1.6, 0.7)
      block(body, steel, x, 10, s * 27.35, 19, 1, 1)
    }
  }
  for (const x of [183, end - 6]) pins(body, 27, [[x, 0, 3]])
  if (burst) {
    profile(
      body,
      rubber,
      [
        [182, -24],
        [439, -24],
        [402, -48],
        [360, -50],
        [259, -95],
        [224, -65],
      ],
      49,
      4,
    )
    for (let i = 0; i < 11; i++) block(body, steel, 244 + i * 12, -72 + i * 4, 0, 5, 28, 52, 2).rotation.z = 0.3
    block(body, steel, 479, 14, 0, 24, 57, 56, 4)
    rail(body, -42, 186, 30)
  } else rail(body, -42, end, 30)
  if (compact) sights(body, -26, 271, sight, 37)
  else optic(body, sight)
  for (const x of [end, muzzle - 49]) tube(body, dark, x, x + 10, 0, 17)
  tube(body, dark, muzzle - 42, muzzle, 0, 15)
  for (let i = 0; i < 3; i++) tube(body, steel, muzzle - 36 + i * 10, muzzle - 33 + i * 10, 0, 15.6)
  muzzleTip(body, muzzle, 15, dark)
}
function classic(spec, body, action, mag) {
  const { id, muzzle, sight } = spec
  const lever = id === 'mesa',
    bolt = id === 'summit'
  const timber = lever ? rose : bolt ? blue : walnut
  const metal = lever ? brass : steel
  profile(
    body,
    timber,
    [
      [-363, 0],
      [-184, 0],
      [-98, -26],
      [-30, -19],
      [-5, -48],
      [-45, -63],
      [-85, -91],
      [-137, -72],
      [-361, -117],
    ],
    45,
    6,
  )
  block(body, rubber, -370, -57, 0, 24, 129, 54, 7)
  if (bolt) block(body, rubber, -249, 2, 0, 183, 31, 57, 8)
  pins(body, 23, [
    [-319, -49, 5],
    [-86, -51, 4],
  ])
  trigger(body, 78, -51)
  profile(
    body,
    metal,
    [
      [-60, -17],
      [-30, 13],
      [174, 13],
      [180, -40],
      [147, -55],
      [-7, -54],
    ],
    47,
    5,
  )
  pins(body, 24, [
    [-14, -25, 5],
    [19, -40, 4],
    [123, -36, 4],
    [148, -30, 3],
  ])
  stamp(body, spec.name, 70, -31, 23.9, 83)
  for (const s of sides) {
    block(body, edge, 71, -18, s * 23.6, 95, 1, 1)
    block(body, metal, 70, -44, s * 23.6, 95, 2, 1)
    oval(body, steel, -308, -47, s * 22.6, 26, 26, 3)
    oval(body, brass, -308, -47, s * 24, 17, 17, 2)
  }
  block(body, bore, 84, 0, 23, 129, 22, 3, 1)
  block(lever ? body : action, edge, 96, 0, 25, 98, 17, 2, 1)
  tube(body, steel, 171, muzzle, 0, 14, bolt ? 12 : 10)
  muzzleTip(body, muzzle, bolt ? 17 : 12)
  if (!bolt) {
    tube(body, dark, 171, muzzle - 69, -27, 13)
    block(body, steel, muzzle - 79, -13, 0, 14, 56, 29, 4)
    sights(body, 3, muzzle - 25, sight, 10)
    block(body, steel, muzzle - 26, 10, 0, 16, 6, 12, 2)
  }
  if (lever) {
    wire(
      action,
      steel,
      6,
      [
        [63, -54, 0],
        [40, -87, 0],
        [-85, -122, 0],
        [-128, -99, 0],
        [-97, -78, 0],
        [4, -77, 0],
      ],
      46,
    )
    block(body, dark, -43, 9, 0, 13, 47, 12, 2).rotation.z = 0.73
  }
  if (bolt || lever) {
    profile(
      body,
      timber,
      [
        [155, -9],
        [462, -9],
        [445, -38],
        [178, -55],
      ],
      45,
      5,
    )
    for (const x of [194, 430]) block(body, dark, x, -22, 0, 13, 51, 54, 5)
  } else {
    block(action, walnut, 338, -26, 0, 201, 47, 59, 13)
    for (let i = 0; i < 16; i++) block(action, rose, 253 + i * 11, -27, 0, 4, 48, 61, 2)
  }
  if (!bolt) return
  magazine(mag, 104, -46, 87, 61, 0.05, dark)
  wire(action, steel, 6, [
    [10, 0, 20],
    [3, 0, 46],
    [-22, -42, 60],
  ])
  oval(action, dark, -22, -42, 60, 28, 34, 28)
  rail(body, -34, 177, 20)
  for (const x of [3, 143]) {
    block(body, dark, x, 44, 0, 29, 37, 39, 4)
    ring(body, edge, x, sight, 22, 5)
    pins(body, 20, [[x, 39, 5]])
  }
  tube(body, dark, -113, 180, sight, 21)
  tube(body, steel, 180, 248, sight, 21, 34)
  tube(body, dark, 248, 313, sight, 34)
  tube(body, glass, 313, 314, sight, 30)
  tube(body, dark, -154, -58, sight, 29)
  tube(body, glass, -155, -154, sight, 23)
  for (const x of [-144, -134, -124, -114, -104, 261, 269, 277]) tube(body, steel, x, x + 4, sight, x < 0 ? 30 : 35)
  cylinder(body, steel, 74, 103, 0, 22, 37)
  cylinder(body, rubber, 74, 119, 0, 24, 14)
}

export function createFirearmModel(spec) {
  const root = new Group()
  root.name = spec.id
  const body = group(root),
    action = group(root),
    mag = group(root)
  const build = !spec.support ? sidearm : ['kestrel', 'swift', 'osprey'].includes(spec.id) ? tactical : classic
  build(spec, body, action, mag)
  for (const part of [body, action, mag]) finish(part)
  action.name = 'cycle'
  mag.name = 'magazine'
  root.scale.setScalar(0.001)
  return root
}
