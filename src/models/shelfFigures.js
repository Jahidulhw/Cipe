import { DoubleSide, Vector3 } from 'three'
import { block, cylinder, group, mat, paint, plane, printed, sheet, stand, wire } from './kit.js'
import { bead, bow, doll, hairdo, limb, sculpt } from './shelfToys.js'

const white = '#fff9ee',
  ink = '#211e2b',
  navy = '#252948',
  skin = '#ffdbba',
  gilt = '#dba957',
  wine = '#99273d'
const sides = [-1, 1]
const satin = paint('#821d36', { roughness: 0.39, side: DoubleSide })
const acrylic = paint('#bfdae2', { roughness: 0.19, transparent: true, opacity: 0.21, depthWrite: false })

// Each miniature is sculpted in units of its height. Colours and poses are
// paired here so the same anatomy can be used at both display scales.
const wardrobe = {
  sailor: ['#f6c651', white, navy, 0],
  courier: ['#b9a0d7', navy, '#87bad4', 6],
  blossom: ['#ed9dbb', ink, ink, 2],
  frost: ['#74a5d8', ink, ink, 1],
  snow: ['#93aedd', '#b42135', '#b42135', 4],
  pine: ['#257371', '#a52236', '#ad263b', 1],
  pilot: ['#6788b2', '#507eb3', navy, 5],
  dancer: ['#e8ded8', '#a59dd1', '#a59dd1', 4],
  fairy: ['#7588ab', '#8cc6d6', '#97cada', 3],
  dusk: ['#44303d', '#ead3cb', '#ead3cb', 0],
  raven: ['#5b84aa', '#17151c', '#16151a', 4],
}

// Tapered cast parts with several radii along the bone, including the calf
// bulge, ankle and wrist. Rounded ends hide the joins at bent knees.
function tapered(parent, color, a, b, profile) {
  const delta = new Vector3(...b).sub(new Vector3(...a))
  const length = delta.length()
  const piece = sculpt(
    parent,
    color,
    profile.map(([t, r]) => [t * length, r]),
    12,
  )
  piece.position.set(...a)
  piece.quaternion.setFromUnitVectors(new Vector3(0, 1, 0), delta.normalize())
  return piece
}

function legs(root, id, s, coat) {
  const raised = (id === 'pilot' && s < 0) || (id === 'snow' && s > 0) || (['pine', 'raven'].includes(id) && s < 0)
  const crossed = ['blossom', 'frost', 'courier'].includes(id)
  const stocking = ['courier', 'blossom', 'frost', 'snow', 'pine', 'fairy'].includes(id)
  const sock = id === 'raven' ? ink : stocking ? white : skin
  const knee = [s * (crossed ? 0.03 : 0.048), 0.285, 0.026]
  const ankle = [s * (crossed ? 0.026 : 0.059), 0.064, -0.005]
  if (raised) {
    knee[0] = id === 'pilot' ? -0.013 : -0.026
    knee[1] = 0.316
    knee[2] = 0.087
    ankle.splice(0, 3, id === 'pilot' || id === 'raven' ? -0.178 : 0.167, 0.184, -0.077)
  } else if (id === 'snow') {
    knee[0] = -0.102
    ankle[0] = 0.012
  } else if (id === 'dancer') {
    knee[0] -= 0.033
    ankle[0] -= s < 0 ? 0.097 : 0.052
  } else if (crossed && id !== 'courier') {
    knee[0] -= 0.017
    ankle[0] = 0.016 + 0.023 * s
    ankle[2] = 0.023 * s
  } else if (id === 'courier') {
    knee[0] -= 0.044
    ankle[0] += 0.019
  }
  const thigh = [s * 0.044, 0.514, 0]
  const top = thigh.map((v, i) => v * 0.41 + knee[i] * 0.59)
  tapered(root, id === 'raven' ? ink : skin, thigh, top, [
    [0, 0.046],
    [0.25, 0.051],
    [1, 0.039],
  ])
  tapered(root, sock, top, knee, [
    [0, 0.04],
    [0.58, 0.032],
    [1, 0.028],
  ])
  if (id === 'courier')
    limb(
      root,
      navy,
      top,
      top.map((v, i) => 0.84 * v + 0.16 * knee[i]),
      0.042,
      0.042,
    )
  bead(root, sock, ...knee, 0.057, 0.055, 0.059, 10)
  tapered(root, sock, knee, ankle, [
    [0, 0.028],
    [0.17, 0.031],
    [0.36, 0.029],
    [0.81, 0.017],
    [1, 0.018],
  ])
  const shoe = group(root, ...ankle)
  if (['blossom', 'frost'].includes(id)) {
    bead(shoe, white, 0, 0.003, 0.03, 0.051, 0.028, 0.059, 12)
    wire(
      shoe,
      ink,
      0.005,
      [
        [-0.028, -0.01, 0.033],
        [0, 0.017, 0.033],
        [0.028, -0.01, 0.033],
      ],
      9,
      5,
    )
  }
  shoe.rotation.y = s * 0.18
  shoe.rotation.x = raised ? 0.57 : 0.02
  const color =
    id === 'dancer' ? skin : id === 'sailor' ? wine : stocking && !['blossom', 'frost'].includes(id) ? coat : ink
  bead(shoe, color, 0, -0.014, 0.02, 0.057, 0.054, 0.117, 12)
  bead(shoe, color, 0, -0.025, 0.055, 0.062, 0.031, 0.069, 10)
  if (id === 'snow' || id === 'pine' || id === 'pilot') {
    const end = ankle.map((v, i) => v * 0.721 + 0.279 * knee[i])
    limb(root, color, ankle, end, 0.026, 0.031)
    limb(
      root,
      id === 'pilot' ? gilt : white,
      end,
      end.map((v, i) => 0.943 * v + 0.057 * knee[i]),
      0.034,
      0.035,
    )
  }
}

function skirt(body, id, color, maid, festive) {
  const hem = id === 'sailor' ? -0.159 : maid ? -0.124 : -0.087
  const width = maid ? 0.208 : id === 'sailor' ? 0.134 : 0.151
  const lining = maid || festive ? white : color
  const rings = [
    [hem, width, width * 0.88],
    [hem * 0.61, Math.max(width * 0.79, 0.123), Math.max(width * 0.72, 0.105)],
    [0, 0.112, 0.092],
    [0.051, 0.069, 0.063],
  ]
  sculpt(body, color, rings, 48, 0.078)
  sculpt(
    body,
    lining,
    [
      [hem - 0.009, width + 0.003, width * 0.89],
      [hem + 0.006, width, width * 0.875],
    ],
    48,
    0.079,
  )
  if (id === 'sailor' || id === 'courier') {
    sculpt(
      body,
      id === 'sailor' ? '#394069' : navy,
      [
        [hem + 0.012, width * 0.995, width * 0.87],
        [hem + 0.023, width * 0.976, width * 0.853],
      ],
      48,
      0.079,
    )
  }
  if (!maid) return
  // A curved bib with piping and individual lace scallops over the pleats.
  const apron = (u, v) => {
    const a = (u - 0.5) * 1.64,
      y = -0.108 + 0.165 * v + 0.051 * (1 - v) * (u * 2 - 1) ** 4
    const r = 0.112 - 0.844 * y + 0.014 * v * v
    return [r * Math.sin(a), y, r * 0.946 * Math.cos(a) + 0.013]
  }
  sheet(body, mat(white), 24, 8, apron)
  wire(
    body,
    ink,
    0.0046,
    Array.from({ length: 17 }, (_, i) => apron(i / 16, 0.088)),
    20,
    5,
  )
  for (let i = 0; i < 17; i++) bead(body, white, ...apron(i / 16, 0), 0.028, 0.026, 0.021, 6)
  bead(body, white, 0, 0.153, 0.061, 0.119, 0.155, 0.055, 14)
  for (const s of sides) {
    bead(body, white, s * 0.09, 0.176, 0.01, 0.105, 0.09, 0.104, 12)
    wire(
      body,
      white,
      0.008,
      [
        [s * 0.027, 0.048, 0.076],
        [s * 0.04, 0.115, 0.082],
        [s * 0.074, 0.213, 0.035],
      ],
      9,
    )
    bow(body, s * 0.076, 0.058, 0.055, 0.081, ink).rotation.y = s * 0.61
  }
  for (let j = 0; j < 3; j++)
    limb(body, white, [-0.029, 0.052 + j * 0.021, 0.081], [0.03, 0.069 + j * 0.021, 0.081], 0.003, 0.003)
}

function arms(body, id, s, coat, maid) {
  const shoulder = [s * 0.087, 0.185, 0]
  let elbow = [s * 0.124, 0.069, 0.022],
    hand = [s * 0.165, -0.013, 0.104]
  if (id === 'sailor') {
    elbow = [s * 0.106, 0.116, 0.083]
    hand = s > 0 ? [-0.044, 0.25, 0.127] : [0.036, 0.186, 0.139]
  } else if (id === 'courier' && s < 0) {
    elbow = [-0.132, 0.089, 0.054]
    hand = [-0.173, 0.203, 0.101]
  } else if (id === 'pilot' && s < 0) {
    elbow = [s * 0.164, 0.133, -0.036]
    hand = [-0.264, 0.05, 0.077]
  } else if ((id === 'fairy' && s < 0) || id === 'dusk') {
    elbow = [s * 0.137, 0.114, 0.034]
    hand = id === 'fairy' ? [s * 0.05, 0.234, 0.112] : [s * 0.239, 0.129, 0.114]
  }
  if (id === 'snow' && s === -1) {
    elbow = [-0.118, 0.09, 0.055]
    hand = [-0.041, 0.037, 0.156]
  }
  if (id === 'raven' && s === 1) {
    elbow = [0.117, 0.077, 0.099]
    hand = [0.034, 0.191, 0.148]
  }
  if (id === 'pine' && s === -1) {
    elbow = [-0.132, 0.135, 0.08]
    hand = [-0.156, 0.228, 0.137]
  }
  if (id === 'pilot' && s > 0) {
    elbow = [0.179, 0.274, 0.008]
    hand = [0.071, 0.396, 0.096]
  }
  if (id === 'fairy' && s > 0) {
    elbow = [0.116, 0.078, 0.025]
    hand = [0.131, -0.069, 0.036]
  }
  if (id === 'dancer') {
    elbow = [s * 0.12 - 0.016, 0.035, 0.022]
    hand = [s * 0.113 - 0.051, -0.119, 0.054]
  }
  if (id === 'raven' && s < 0) {
    elbow = [-0.169, 0.152, 0.061]
    hand = [-0.23, 0.266, 0.108]
  }
  if (id === 'snow' && s > 0) {
    elbow = [0.135, 0.096, 0.037]
    hand = [0.082, 0.044, 0.106]
  }
  if (maid) {
    elbow = [s * 0.136, 0.062, 0.026]
    hand = [s * 0.169, -0.039, 0.141]
  }
  const sleeve = ['pilot', 'courier', 'raven'].includes(id) || maid
  bead(body, sleeve ? coat : skin, ...shoulder, 0.064, 0.067, 0.059)
  limb(body, sleeve ? coat : skin, shoulder, elbow, sleeve ? 0.037 : 0.028, 0.021)
  if (id === 'sailor' || id === 'dancer')
    limb(
      body,
      coat,
      shoulder,
      elbow.map((v, i) => (v + shoulder[i]) * 0.5),
      0.035,
      0.033,
    )
  bead(body, sleeve ? coat : skin, ...elbow, 0.043, 0.045, 0.046)
  tapered(body, sleeve ? coat : skin, elbow, hand, [
    [0, 0.022],
    [0.26, 0.024],
    [0.89, sleeve ? 0.035 : 0.014],
    [1, 0.015],
  ])
  if (sleeve) {
    const edge = hand.map((v, i) => 0.78 * v + 0.22 * elbow[i])
    limb(body, id === 'courier' ? '#91bfd4' : white, edge, hand, 0.032, id === 'courier' ? 0.054 : 0.034)
    if (id === 'courier') bead(body, gilt, ...edge, 0.041, 0.038, 0.059)
  }
  const fingers = hand.map((v, i) => v + 0.14 * (v - elbow[i]))
  bead(body, skin, ...fingers, 0.036, 0.045, 0.028)
  if (!['sailor', 'courier'].includes(id))
    for (let j = -1; j <= 1; j++) {
      const tip = fingers.map((v, i) => v + 0.204 * (v - elbow[i]))
      tip[0] += j * 0.012
      tip[1] += Math.abs(j) * 0.004
      limb(body, skin, fingers, tip, 0.008, 0.005)
    }
  if (id === 'dusk' && s > 0) {
    bead(body, '#ffcc16', fingers[0], fingers[1] + 0.025, fingers[2], 0.064, 0.04, 0.045)
    bead(body, '#ffdd21', fingers[0] + 0.016, fingers[1] + 0.046, fingers[2], 0.037, 0.037, 0.036)
  }
  limb(body, skin, hand, fingers, 0.018, 0.018)
  bead(body, skin, hand[0] - s * 0.016, hand[1] + 0.009, hand[2] + 0.007, 0.018, 0.028, 0.015, 7)
}

function outfit(body, head, id, hair, coat, maid, festive) {
  if (maid) {
    for (let i = -5; i <= 5; i++) {
      const a = i * 0.255
      bead(head, white, 0.504 * Math.sin(a), 0.54 * Math.cos(a), 0.025, 0.172, 0.172, 0.147, 8)
    }
    const side = id === 'frost' ? 1 : -1
    bow(head, side * 0.405, 0.196, 0.246, 0.264, '#60466d').rotation.z = -side * 0.73
    bead(head, hair, side * 0.188, 0.106, 0.351, 0.44, 0.684, 0.204, 14).rotation.z = -side * 0.407
    for (let j = 0; j < 4; j++) {
      const y = 0.053 + j * 0.024
      for (const s of sides) limb(body, ink, [s * 0.025, y, 0.092], [-s * 0.025, y + 0.021, 0.092], 0.0028, 0.0028)
    }
    for (const s of sides) {
      wire(
        body,
        gilt,
        0.004,
        [
          [s * 0.169, -0.039, 0.143],
          [s * 0.196, -0.01, 0.154],
          [s * 0.172, -0.012, 0.166],
          [s * 0.14, -0.051, 0.153],
        ],
        12,
        5,
      )
      bead(head, '#a56998', side * 0.34, 0.152 + s * 0.072, 0.421, 0.063, 0.066, 0.043)
    }
    bow(body, 0, 0.209, 0.073, 0.065, ink)
    return
  }
  if (festive) {
    bead(head, white, 0, 0.382, 0, 1.109, 0.236, 1.043, 16)
    sculpt(
      head,
      coat,
      [
        [0.403, 0.493],
        [0.735, 0.308, 0.28, 0.185],
        [0.891, 0.134, 0.13, 0.411],
        [0.907, 0, 0, 0.809],
      ],
      20,
    )
    bead(head, white, 0.799, 0.881, 0, 0.239, 0.241, 0.235, 12)
    bead(body, white, 0, 0.215, 0, 0.204, 0.064, 0.161, 16)
    cylinder(body, '#483b27', 0, 0.021, 0, 0.093, 0.033, 0.084, 16)
    bow(body, 0, 0.024, 0.093, 0.098, '#347548')
    wire(
      body,
      white,
      0.014,
      [
        [0, 0.212, 0.087],
        [0, 0.137, 0.099],
        [0, 0.051, 0.067],
      ],
      10,
    )
    const cape = (u, v) => {
      const a = (u - 0.5) * 3.85
      const r = 0.162 - 0.089 * v + 0.014 * Math.sin(13 * a)
      return [r * Math.sin(a), 0.05 + 0.161 * v + 0.026 * Math.sin(4 * a) * (1 - v), -r * Math.cos(a) - 0.019]
    }
    sheet(body, satin, 32, 6, cape)
    wire(
      body,
      white,
      0.014,
      Array.from({ length: 33 }, (_, i) => cape(i / 32, 0)),
      32,
    )
    for (const s of sides) bead(body, '#347548', s * 0.033, 0.192, 0.088, 0.064, 0.04, 0.036).rotation.z = s * 0.5
    bead(body, '#bd3841', 0, 0.192, 0.104, 0.036, 0.036, 0.037)
  }
  if (id === 'pine' || id === 'sailor' || id === 'dancer') {
    for (const s of sides) {
      const long = id === 'pine'
      const l = long ? 3.74 : 2.43
      const lock = group(head, s * 0.388, 0.261, -0.121)
      lock.rotation.z = s * 0.146
      sculpt(
        lock,
        hair,
        [
          [-l, 0, 0, -s * 0.099, -0.372],
          [-l + 0.25, long ? 0.306 : 0.074, 0.108, s * 0.018, -0.515],
          [-1.19, long ? 0.302 : 0.097, 0.15, s * 0.167, -0.27],
          [-0.34, 0.155, 0.157, s * 0.093, -0.087],
          [0, 0.095, 0.127],
          [0.083, 0, 0],
        ],
        14,
      )
      bead(lock, long ? wine : hair, 0, 0, 0, 0.212, 0.243, 0.222)
    }
    bow(body, 0, 0.176, 0.091, 0.105, id === 'sailor' ? wine : white)
  }
  if (id === 'courier') {
    const cap = group(head, 0, 0.452, 0)
    cap.rotation.z = -0.231
    bead(cap, navy, 0, 0, 0, 1.035, 0.402, 0.955, 20)
    bead(cap, gilt, 0.344, 0.022, 0.338, 0.169, 0.177, 0.126)
    for (const s of sides) {
      sheet(body, satin, 18, 4, (u, v) => {
        const y = 0.188 - u * 0.568
        return [
          s * (0.095 + 0.127 * Math.sin(u * 3.98) + 0.072 * u + 0.078 * (v - 0.5)),
          y,
          -0.08 - 0.054 * Math.sin(5 * u + v),
        ]
      })
      bead(body, gilt, s * 0.128, -0.376, -0.053, 0.071, 0.076, 0.068)
    }
    for (let j = 0; j <= 10; j++) {
      const a = (Math.PI * j) / 10
      bead(
        body,
        '#9bc5dc',
        0.089 * Math.cos(a),
        0.221 - 0.082 * Math.sin(a),
        0.048 + 0.052 * Math.sin(a),
        0.031,
        0.034,
        0.031,
        8,
      )
    }
    wire(body, gilt, 0.005, [
      [-0.081, 0.208, 0.042],
      [0.026, 0.144, 0.093],
      [-0.047, 0.057, 0.108],
    ])
    bead(head, gilt, 0.164, 0.204, 0.421, 0.127, 0.153, 0.063)
    wire(cap, gilt, 0.021, [
      [-0.401, 0.007, 0.237],
      [-0.531, -0.276, 0.236],
      [-0.787, -0.54, 0.34],
    ])
    sculpt(
      body,
      navy,
      [
        [0.037, 0.09, 0.073],
        [0.103, 0.076, 0.066],
      ],
      20,
    )
    bead(body, '#826250', -0.061, 0.044, 0.096, 0.126, 0.141, 0.043).rotation.z = 0.457
    bead(body, gilt, -0.057, 0.053, 0.121, 0.045, 0.043, 0.016)
    bow(body, 0, 0.163, 0.103, 0.064, '#be7480')
  }
  if (id === 'pilot') {
    for (const s of sides) {
      bead(head, navy, s * 0.212, 0.408, 0.256, 0.362, 0.346, 0.173)
      bead(head, '#427795', s * 0.212, 0.417, 0.315, 0.26, 0.237, 0.108)
    }
    bead(body, white, 0, 0.141, 0.066, 0.117, 0.171, 0.068)
    for (const s of sides) limb(body, '#86a4cf', [s * 0.081, 0.213, 0.052], [s * 0.026, 0.086, 0.091], 0.022, 0.017)
    bow(body, 0, 0.206, 0.104, 0.055, navy)
    cylinder(body, navy, 0, 0.047, 0, 0.079, 0.031, 0.073)
  }
  if (id === 'fairy') {
    bead(head, '#ffe78b', 0, 0.312, -0.087, 1.096, 0.144, 0.871, 20)
    for (const s of sides) {
      wire(
        head,
        '#ffedb0',
        0.025,
        [
          [s * 0.45, 0.31, 0],
          [s * 0.693, -0.304, -0.328],
          [s * 0.55, -1.21, -0.278],
        ],
        16,
        6,
      )
      bow(head, s * 0.314, 0.406, 0.193, 0.256, gilt)
    }
  }
  if (id === 'raven') {
    for (const s of sides)
      wire(
        body,
        ink,
        0.013,
        [
          [s * 0.053, 0.065, -0.026],
          [s * 0.126, 0.024, -0.048],
          [s * 0.174, -0.071, -0.079],
          [s * 0.183, -0.129, -0.067],
        ],
        14,
        5,
      )
    bow(body, 0, 0.18, 0.084, 0.109, ink)
  }
  if (id === 'dusk') {
    for (const s of sides)
      sculpt(head, ink, [
        [0.316, 0.118, 0.1, 0.261 * s],
        [0.551, 0.081, 0.065, 0.401 * s],
        [0.811, 0, 0, 0.339 * s],
      ])
    bead(head, white, 0, 0.438, 0, 1.031, 0.185, 0.929, 18)
  }
}

function model(row, id, x, z, h, yaw, tilt = 0) {
  const [hair, coat, cloth, style] = wardrobe[id]
  const maid = id === 'blossom' || id === 'frost'
  const festive = id === 'snow' || id === 'pine'
  const toy = stand(row, x, 0, z, h, yaw)
  const base =
    { sailor: ink, pilot: '#74839b', dancer: '#66adbb', dusk: '#d4aba0', raven: white, courier: '#b7b5b5' }[id] ||
    '#e4e1d9'
  const radius = id === 'sailor' ? 0.17 : id === 'pilot' ? 0.236 : 0.194
  if (maid) {
    for (let i = 0; i < 6; i++) {
      const petal = group(toy, 0, 0, 0)
      petal.rotation.y = (i * Math.PI) / 3
      block(petal, white, 0, 0.012, 0.101, 0.102, 0.024, 0.201, 0.009)
    }
  } else if (id === 'dancer') {
    block(toy, '#e7ca60', -0.042, 0.012, 0.038, 0.302, 0.024, 0.201, 0.012).rotation.y = -0.13
    block(toy, base, 0.063, 0.013, -0.069, 0.251, 0.026, 0.112, 0.009).rotation.y = -0.13
  } else
    cylinder(
      toy,
      id === 'snow' ? acrylic : base,
      0,
      0.012,
      0,
      radius,
      0.024,
      radius - 0.005,
      40,
    )
  const body = group(toy, 0, 0.523, 0)
  body.rotation.z = tilt
  sculpt(
    body,
    coat,
    [
      [-0.034, 0.082, 0.069],
      [0.012, 0.079, 0.061],
      [0.075, 0.058, 0.051],
      [0.148, 0.084, 0.073, 0, 0.008],
      [0.195, 0.099, 0.058],
      [0.231, 0.038, 0.042],
    ],
    18,
  )
  cylinder(body, skin, 0, 0.246, 0, 0.031, 0.067, 0.029, 12)
  const head = stand(body, 0, 0.318, 0.007, id === 'courier' ? 0.227 : id === 'sailor' ? 0.19 : 0.158, -yaw * 0.37)
  head.rotation.z = -tilt * 0.65
  head.rotation.x = 0.067
  hairdo(head, hair, style, id === 'dancer')
  if (id === 'dancer') {
    bow(head, -0.475, 0.163, 0.051, 0.408, navy)
    for (const s of sides)
      wire(
        head,
        navy,
        0.021,
        [
          [-0.487, 0.16, 0.079],
          [-0.546, -0.236, 0.043],
          [-0.54 + s * 0.081, -0.811, 0.023],
        ],
        12,
        5,
      )
  }
  if (id !== 'sailor' && id !== 'courier') head.scale.y *= 1.07
  if (id === 'courier' || id === 'snow') {
    bead(head, hair, -0.151, 0.197, 0.384, 0.386, 0.664, 0.179, 16).rotation.z = -0.44
  }
  if (id === 'courier' || id === 'pilot') {
    for (const s of sides) bead(head, hair, s * 0.43, -0.196, -0.029, 0.202, 0.667, 0.277, 12).rotation.z = -s * 0.301
  }
  if (id === 'sailor')
    wire(
      head,
      hair,
      0.029,
      [
        [0, 0.43, 0],
        [0, 0.644, 0],
        [-0.069, 0.732, 0],
      ],
      8,
    )
  if (id === 'pilot') {
    cylinder(body, navy, 0, 0.046, 0, 0.096, 0.036, 0.088, 20)
    sculpt(
      body,
      ink,
      [
        [-0.068, 0.127, 0.112],
        [-0.025, 0.129, 0.113],
        [0.012, 0.113, 0.091],
        [0.054, 0.091, 0.079],
      ],
      24,
    )
  } else if (id === 'dancer' || id === 'fairy') {
    sculpt(
      body,
      cloth,
      [
        [-0.086, 0.128, 0.102],
        [-0.017, 0.119, 0.094],
        [0.032, 0.075, 0.067],
        [0.084, 0.062, 0.052],
      ],
      24,
    )
    cylinder(body, id === 'fairy' ? gilt : white, 0, 0.135, 0, 0.087, 0.014, 0.089, 20)
  } else skirt(body, id, cloth, maid, festive)
  for (const s of sides) {
    legs(toy, id, s, coat)
    arms(body, id, s, coat, maid)
  }
  outfit(body, head, id, hair, coat, maid, festive)
  if (id !== 'sailor' && id !== 'courier') {
    body.scale.x = 0.89
    body.scale.z = 0.94
    body.position.y = 0.533
  }
  return toy
}

// The seated display is turned sideways, with one elbow resting on a knee.
function seatedFigure(row) {
  const toy = stand(row, -0.297, 0, 0.051, 0.197, -0.87)
  const steel = paint('#c4beb3', { roughness: 0.27, metalness: 0.57 })
  cylinder(toy, '#c48843', 0, 0.012, 0.064, 0.233, 0.024, 0.235, 36)
  block(toy, '#ae6d33', 0, 0.302, 0, 0.238, 0.025, 0.233, 0.01)
  for (const s of sides) {
    for (const z of [-0.096, 0.096]) limb(toy, steel, [s * 0.106, 0.024, z], [s * 0.096, 0.301, z], 0.006, 0.007)
    wire(
      toy,
      steel,
      0.008,
      [
        [s * 0.095, 0.29, -0.091],
        [s * 0.094, 0.479, -0.11],
        [s * 0.071, 0.533, -0.115],
        [0, 0.54, -0.115],
      ],
      12,
      6,
    )
    const knee = [s * 0.054, 0.356, 0.201],
      ankle = [s * 0.056, 0.066, 0.237]
    limb(toy, ink, [s * 0.05, 0.362, 0.004], knee, 0.061, 0.037)
    bead(toy, ink, ...knee, 0.075, 0.075, 0.075)
    tapered(toy, ink, knee, ankle, [
      [0, 0.036],
      [0.24, 0.039],
      [0.85, 0.021],
      [1, 0.02],
    ])
    bead(toy, '#5d3725', s * 0.056, 0.056, 0.275, 0.074, 0.063, 0.139, 14)
  }
  const torso = group(toy, 0, 0.349, 0)
  torso.rotation.x = 0.44
  sculpt(
    torso,
    white,
    [
      [0, 0.112, 0.081],
      [0.073, 0.082, 0.063],
      [0.193, 0.111, 0.075],
      [0.24, 0.061, 0.049],
    ],
    20,
  )
  for (let i = 0; i < 3; i++)
    cylinder(torso, ink, 0, 0.025 + i * 0.033, 0, 0.107 - i * 0.007, 0.014, 0.103 - i * 0.007, 22)
  const head = stand(torso, 0, 0.321, 0.029, 0.212, 0.167)
  hairdo(head, '#19161c', 0, true)
  for (const s of sides) {
    const shoulder = [s * 0.09, 0.543, 0.088],
      elbow = [s * 0.097, s === 1 ? 0.404 : 0.422, 0.202]
    const hand = s === 1 ? [0.062, 0.548, 0.268] : [-0.091, 0.247, 0.329]
    limb(toy, white, shoulder, elbow, 0.04, 0.026)
    tapered(toy, skin, elbow, hand, [
      [0, 0.026],
      [0.32, 0.023],
      [1, 0.014],
    ])
    bead(toy, skin, ...hand, 0.041, 0.071, 0.045)
  }
}

export function lowerRow(row) {
  model(row, 'pine', -0.303, -0.05, 0.237, 0.52, 0.12)
  model(row, 'dusk', -0.095, -0.059, 0.244, 0.172, 0.14)
  model(row, 'pilot', 0.046, -0.057, 0.271, -0.29, 0.146)
  model(row, 'fairy', 0.154, -0.06, 0.264, 0.031, -0.054)
  model(row, 'raven', 0.267, -0.054, 0.262, -0.378, -0.058)
  seatedFigure(row)
  const small = stand(row, -0.234, 0, -0.035, 0.126, 0.26)
  cylinder(small, navy, 0, 0.044, 0, 0.314, 0.088, 0.332, 28)
  sculpt(
    small,
    '#759aa2',
    [
      [0.088, 0.229, 0.153],
      [0.277, 0.137, 0.105],
      [0.524, 0.151, 0.091],
      [0.66, 0.107, 0.077],
    ],
    16,
  )
  for (let i = 0; i < 3; i++) cylinder(small, navy, 0, 0.307 + i * 0.054, 0, 0.142, 0.021, 0.143, 20)
  const head = stand(small, 0, 0.756, 0, 0.386)
  hairdo(head, '#bc7136', 3, false)
  for (const s of sides) {
    limb(small, '#579899', [s * 0.117, 0.556, 0], [s * 0.212, 0.385, 0.06], 0.048, 0.03)
    limb(small, skin, [s * 0.212, 0.385, 0.06], [s * 0.263, 0.514, 0.131], 0.028, 0.019)
  }
  model(row, 'dancer', -0.161, 0.048, 0.245, 0.087, 0.082)
  model(row, 'blossom', -0.033, 0.063, 0.238, 0.136, 0.048)
  model(row, 'frost', 0.091, 0.058, 0.239, -0.153, -0.061)
  model(row, 'snow', 0.28, 0.037, 0.239, -0.824, 0.087)
}

const packageArt = paint('#fff', {
  map: printed(512, 512, (ctx) => {
    ctx.fillStyle = '#f6f0ec'
    ctx.fillRect(0, 0, 512, 512)
    ctx.clearRect(26, 64, 319, 365)
    ctx.fillStyle = '#7698b4'
    ctx.beginPath()
    ctx.arc(417, 87, 73, 0, Math.PI * 2)
    ctx.fill()
    ctx.fillStyle = '#fff'
    ctx.textAlign = 'center'
    ctx.font = 'bold 30px serif'
    ctx.fillText('LUMA', 417, 98)
    ctx.fillStyle = '#233148'
    ctx.font = 'bold 32px serif'
    ctx.fillText('NIGHT PARADE', 188, 476)
    ctx.font = 'bold 23px sans-serif'
    ctx.fillText('No. 07', 425, 474)
    ctx.fillStyle = '#ad4355'
    ctx.fillRect(35, 27, 149, 12)
    ctx.fillRect(362, 421, 117, 5)
    ctx.fillStyle = '#87a2b8'
    ctx.beginPath()
    ctx.arc(421, 289, 78, 0, Math.PI * 2)
    ctx.fill()
    ctx.fillStyle = '#262536'
    ctx.beginPath()
    ctx.arc(417, 271, 61, 0, Math.PI * 2)
    ctx.fill()
    ctx.fillStyle = '#ffddbf'
    ctx.beginPath()
    ctx.ellipse(415, 292, 45, 38, 0, 0, Math.PI * 2)
    ctx.fill()
    ctx.fillStyle = ink
    for (const x of [387, 428]) ctx.fillRect(x, 280, 12, 22)
  }),
  alphaTest: 0.45,
  roughness: 0.49,
})

function boxedDoll(row) {
  const box = stand(row, -0.04, 0, -0.05, 1, -0.099)
  const steel = '#8697af'
  block(box, steel, 0, 0.061, -0.046, 0.122, 0.122, 0.005)
  for (const s of sides) {
    block(box, steel, s * 0.059, 0.061, 0, 0.005, 0.122, 0.096)
    block(box, steel, 0, 0.061 + s * 0.059, 0, 0.122, 0.005, 0.096)
  }
  const liner = group(box, -0.012, 0.005, 0)
  doll(liner, 0, 0, 0.096, '#272534', navy, 1)
  plane(box, acrylic, 0.117, 0.116, 0, 0.061, 0.046)
  plane(box, packageArt, 0.122, 0.122, 0, 0.061, 0.049)
}

function cushion(row) {
  const pink = '#eb939f'
  const toy = stand(row, 0.018, 0, 0.056, 0.103, -0.28)
  bead(toy, white, 0, 0.131, 0, 0.861, 0.262, 0.646, 24)
  for (const s of sides) {
    bead(toy, skin, s * 0.204, 0.234, -0.065, 0.171, 0.347, 0.192, 14).rotation.z = -s * 0.69
    bead(toy, skin, s * 0.295, 0.138, 0.042, 0.14, 0.144, 0.327)
  }
  bead(toy, '#ae7748', 0.221, 0.43, -0.135, 0.412, 0.327, 0.384, 14)
  wire(
    toy,
    white,
    0.008,
    [
      [-0.415, 0.128, 0],
      [-0.305, 0.128, 0.219],
      [0, 0.128, 0.323],
      [0.304, 0.128, 0.219],
      [0.417, 0.128, 0],
    ],
    20,
  )
  bead(toy, pink, -0.014, 0.444, 0.004, 0.577, 0.329, 0.382, 16).rotation.z = -0.187
  const head = stand(toy, -0.258, 0.674, 0.082, 0.48, -0.39)
  head.rotation.z = 0.092
  head.rotation.x = 0.28
  hairdo(head, ink, 0, true)
  bow(toy, -0.24, 0.46, 0.166, 0.133, wine)
  for (const s of sides) {
    wire(toy, '#ffcec5', 0.011, [
      [-0.239, 0.566, 0.118 * s],
      [-0.139, 0.494, 0.217 * s],
      [-0.006, 0.451, 0.194 * s],
    ])
  }
  for (const s of sides) {
    limb(toy, pink, [s * 0.113, 0.492, 0.142], [s * 0.171, 0.244, 0.314], 0.079, 0.056)
    bead(toy, skin, s * 0.171, 0.218, 0.319, 0.104, 0.107, 0.134)
    limb(toy, '#f5b9ba', [s * 0.16, 0.293, 0.279], [s * 0.171, 0.256, 0.314], 0.065, 0.062)
  }
}

function pocket(row, index) {
  const toy = stand(row, -0.144 + index * 0.043, 0, 0.108, 0.04, 0.18 - index * 0.066)
  cylinder(toy, ink, 0, 0.044, 0, 0.473, 0.088, 0.471, 14)
  const body = [wine, '#ce9fc0', navy][index]
  bead(toy, body, 0, 0.326, 0, 0.429, 0.463, 0.387)
  for (const s of sides) {
    bead(toy, ink, s * 0.121, 0.134, 0.062, 0.124, 0.147, 0.194)
    bead(toy, body, s * 0.211, 0.372, 0, 0.121, 0.251, 0.148).rotation.z = s * 0.428
    bead(toy, skin, s * 0.256, 0.287, 0.024, 0.095, 0.106, 0.121)
  }
  bow(toy, 0, 0.408, 0.197, 0.136, white)
  const head = stand(toy, 0, 0.705, 0, 0.574)
  hairdo(head, [ink, '#754739', white][index], index, false)
  if (index === 0) {
    cylinder(toy, '#d7a348', 0, 0.838, 0, 0.443, 0.045, 0.444)
    bead(toy, '#f6bf48', 0, 0.87, 0, 0.646, 0.419, 0.647, 16)
    cylinder(toy, wine, 0, 0.898, 0, 0.33, 0.047)
  }
  if (index === 1) for (const s of sides) bead(toy, '#704731', s * 0.239, 0.895, 0, 0.226, 0.247, 0.232)
  if (index === 2) {
    bead(toy, white, 0, 0.839, 0, 0.675, 0.44, 0.646)
    for (let i = -2; i <= 2; i++)
      bead(toy, ink, 0.285 * Math.sin(i * 0.58), 0.814, 0.294 * Math.cos(i * 0.58), 0.081, 0.064, 0.09, 7)
  }
}

export function leftDisplay(row) {
  boxedDoll(row)
  model(row, 'sailor', -0.116, 0.036, 0.174, -0.282, -0.065)
  model(row, 'courier', 0.112, 0.018, 0.159, -0.29, 0.153)
  cushion(row)
  for (let i = 0; i < 3; i++) pocket(row, i)
  const moth = stand(row, 0.069, 0, 0.104, 0.046, 0.16)
  bead(moth, '#466876', 0, 0.434, 0, 0.92, 0.858, 0.721, 16)
  bead(moth, '#d2d6db', 0, 0.453, 0.209, 0.836, 0.696, 0.474, 16)
  bead(moth, ink, 0, 0.427, 0.393, 0.634, 0.229, 0.194, 14)
  for (const s of sides) {
    bead(moth, '#e8d360', s * 0.162, 0.421, 0.483, 0.114, 0.131, 0.042)
    bead(moth, '#8c9dba', s * 0.317, 0.138, 0.098, 0.354, 0.276, 0.414)
    bead(moth, '#6fadc1', s * 0.27, 0.785, 0, 0.309, 0.308, 0.269)
  }
  const bud = stand(row, 0.126, 0, 0.097, 0.048, -0.073)
  bead(bud, '#ee8788', 0, 0.463, 0, 0.882, 0.906, 0.779, 18)
  for (const s of sides) {
    bead(bud, wine, s * 0.228, 0.112, 0.058, 0.428, 0.222, 0.53)
    bead(bud, '#de808e', s * 0.404, 0.39, 0, 0.211, 0.299, 0.282)
    bead(bud, ink, s * 0.14, 0.492, 0.364, 0.069, 0.185, 0.047)
    bead(bud, white, s * 0.14, 0.529, 0.389, 0.038, 0.06, 0.017)
  }
  bead(bud, wine, 0, 0.378, 0.375, 0.082, 0.039, 0.029)
}

export function rightDisplay(row) {
  for (const s of sides) {
    const figure = stand(row, s < 0 ? -0.114 : -0.01, 0, s < 0 ? 0.029 : 0.055, 0.107, -s * 0.213)
    cylinder(figure, ink, 0, 0.021, 0, 0.318, 0.042, 0.318, 24)
    for (const t of sides) {
      limb(figure, ink, [t * 0.075, 0.096, 0], [t * 0.048, 0.394, 0], 0.032, 0.059)
      bead(figure, ink, t * 0.08, 0.084, 0.018, 0.104, 0.085, 0.154)
      limb(figure, ink, [t * 0.094, 0.55, 0], [t * 0.158, 0.322, 0.069], 0.046, 0.036)
      for (const dir of sides) {
        const x = t * (s > 0 ? 0.486 : 0.371)
        const y = 0.369 + dir * 0.149
        wire(
          figure,
          '#34212a',
          0.023,
          [
            [0, 0.33, -0.047],
            [x * 0.52, 0.349 + dir * 0.061, -0.106],
            [x, y, -0.045],
          ],
          9,
        )
        bead(figure, '#37232c', x, y, -0.051, 0.237, 0.124, 0.114).rotation.z = t * dir * 0.64
      }
    }
    sculpt(figure, ink, [
      [0.312, 0.113, 0.076],
      [0.42, 0.08, 0.067],
      [0.566, 0.119, 0.089],
      [0.608, 0.052, 0.051],
    ])
    wire(
      figure,
      '#8b8b94',
      0.008,
      [
        [-0.038, 0.551, 0.085],
        [0, 0.462, 0.08],
        [0.048, 0.563, 0.086],
      ],
      6,
    )
    const head = stand(figure, 0, 0.746, 0, 0.39)
    hairdo(head, s > 0 ? '#d7d6d5' : '#b7ada4', 0, false)
    if (s > 0) {
      bead(head, ink, 0, -0.126, 0.353, 0.811, 0.462, 0.292, 16)
      for (let j = -3; j <= 3; j++) block(head, white, 0.064 * j, -0.171, 0.496 - j * j * 0.004, 0.055, 0.055, 0.02)
    }
  }
  const ranger = stand(row, 0.098, 0, 0.021, 0.165, -0.238)
  cylinder(ranger, ink, 0, 0.028, 0, 0.292, 0.056, 0.267, 28)
  for (const s of sides) {
    cylinder(ranger, '#c6be9f', s * 0.065, 0.228, 0, 0.048, 0.301, 0.062, 12)
    bead(ranger, '#434644', s * 0.074, 0.095, 0.021, 0.128, 0.081, 0.186)
    bead(ranger, gilt, s * 0.066, 0.224, 0.046, 0.088, 0.069, 0.041)
    bead(ranger, '#93473d', s * 0.119, 0.509, 0.031, 0.122, 0.162, 0.139)
    limb(ranger, '#b8b6a9', [s * 0.142, 0.48, 0.031], [s * 0.072, 0.449, 0.191], 0.042, 0.032)
    bead(ranger, ink, s * 0.068, 0.455, 0.188, 0.083, 0.081, 0.072)
  }
  cylinder(ranger, '#667560', 0, 0.464, 0, 0.109, 0.231, 0.14, 12)
  cylinder(ranger, '#814338', 0, 0.366, 0, 0.135, 0.056, 0.135, 14)
  block(ranger, ink, 0, 0.495, 0.19, 0.368, 0.048, 0.061, 0.009)
  block(ranger, '#485354', 0.112, 0.504, 0.192, 0.175, 0.065, 0.055, 0.008)
  const mask = group(ranger, 0, 0.764, 0)
  block(mask, '#68765a', 0, -0.039, 0, 0.389, 0.297, 0.347, 0.079)
  bead(mask, '#728267', 0, 0.079, 0, 0.388, 0.307, 0.353, 22)
  block(mask, '#7d3939', 0, 0.011, 0.156, 0.393, 0.093, 0.051, 0.02)
  block(mask, '#853c37', 0, -0.068, 0.156, 0.117, 0.216, 0.071, 0.018)
  block(mask, ink, 0, 0.017, 0.184, 0.351, 0.045, 0.014)
  block(mask, ink, 0, -0.068, 0.193, 0.057, 0.176, 0.014)
  for (const s of sides) block(mask, '#455640', s * 0.121, -0.093, 0.165, 0.1, 0.122, 0.039, 0.017)
}
