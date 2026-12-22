import { DoubleSide } from 'three'
import { black, block, cylinder, group, paint, sheet, stand, wire } from './kit.js'
import { bead, limb, sculpt } from './shelfToys.js'

const sides = [-1, 1]
const porcelain = '#f8eee0',
  ink = '#191722',
  red = '#ae1b23'
export const chrome = paint('#e9e6de', { metalness: 0.59, roughness: 0.23 })
const cast = paint('#aaa9aa', { metalness: 0.72, roughness: 0.34 })
const gold = paint('#efb740', { metalness: 0.36, roughness: 0.27 })

// Small cast pewter busts. Recessed eyes, hammer marks and stepped helmets.
export function sentry(row, x, angle) {
  const bust = stand(row, x, 0, 0.078, 0.09, angle)
  block(bust, cast, 0, 0.388, 0, 0.749, 0.771, 0.628, 0.095)
  bead(bust, cast, 0, 0.691, 0, 0.762, 0.615, 0.633, 24)
  block(bust, chrome, 0, 0.757, 0, 0.816, 0.085, 0.686, 0.035)
  block(bust, cast, 0, 0.075, 0, 0.794, 0.15, 0.66, 0.04)
  for (const s of sides) {
    block(bust, ink, s * 0.181, 0.536, 0.315, 0.269, 0.129, 0.044, 0.018).rotation.z = s * 0.135
    bead(bust, chrome, s * 0.177, 0.534, 0.343, 0.116, 0.073, 0.032, 10)
    block(bust, chrome, s * 0.206, 0.628, 0.356, 0.306, 0.096, 0.092, 0.033).rotation.z = s * 0.192
    block(bust, cast, s * 0.245, 0.372, 0.298, 0.217, 0.152, 0.105, 0.02).rotation.z = s * 0.24
    block(bust, chrome, s * 0.25, 0.217, 0.33, 0.256, 0.082, 0.061, 0.026).rotation.z = -s * 0.32
    cylinder(bust, chrome, s * 0.381, 0.51, 0.036, 0.145, 0.116, 0.139, 20).rotation.z = Math.PI / 2
    for (let i = 0; i < 3; i++) bead(bust, chrome, s * (0.062 + 0.106 * i), 0.752, 0.35, 0.046, 0.046, 0.034, 8)
  }
  block(bust, chrome, 0, 0.528, 0.347, 0.103, 0.324, 0.089, 0.039)
  for (let i = -2; i <= 2; i++) block(bust, ink, 0.06 * i, 0.209, 0.32, 0.028, 0.169, 0.021)
}

// A pair of jointed display statues with different leaping poses. The darker
// one carries a sweeping pair of lacquered ribbons behind the shoulders.
export function acrobat(row, right) {
  const base = stand(
    row,
    right ? 0.262 : -0.311,
    0,
    right ? 0.016 : -0.036,
    right ? 0.216 : 0.204,
    right ? -0.304 : 0.324,
  )
  const suit = right ? '#201e28' : '#ddd4b9',
    skin = '#eabe98'
  cylinder(base, black, 0, 0.014, 0, 0.205, 0.028, 0.21)
  cylinder(base, cast, 0, 0.035, 0, 0.165, 0.02, 0.156)
  const turn = right ? 1 : -1
  const foot = [turn * 0.181, 0.068, 0]
  const waist = [0, 0.524, 0]
  const knee = [turn * 0.07, 0.271, 0.017]
  const high = right ? [-0.277, 0.399, 0.107] : [0.247, 0.497, 0.152]
  const toe = right ? [-0.327, 0.168, 0.069] : [0.159, 0.292, 0.082]
  limb(base, ink, foot, [0, 0.043, 0], 0.036, 0.04)
  for (const [joint, end] of [
    [knee, foot],
    [high, toe],
  ]) {
    limb(base, right ? porcelain : ink, waist, joint, 0.076, 0.048)
    limb(base, right ? skin : ink, joint, end, 0.043, 0.025)
    bead(base, right ? skin : ink, ...joint, 0.084, 0.084, 0.091)
    bead(base, black, ...end, 0.084, 0.081, 0.157).rotation.x = -0.35
    const ankle = end.map((v, i) => 0.74 * v + 0.26 * joint[i])
    limb(base, ink, ankle, end, 0.043, 0.037)
    limb(
      base,
      gold,
      ankle,
      ankle.map((v, i) => 0.87 * v + 0.13 * end[i]),
      0.044,
      0.044,
    )
    bead(base, ink, end[0], end[1] - 0.013, end[2] + 0.055, 0.086, 0.065, 0.125, 12)
    const cuff = joint.map((v, i) => 0.793 * v + 0.207 * waist[i])
    limb(base, right ? '#bba883' : '#44353b', joint, cuff, 0.049, 0.058)
  }
  const torso = group(base, ...waist)
  torso.rotation.z = right ? -0.089 : 0.157
  sculpt(
    torso,
    suit,
    [
      [-0.026, 0.11, 0.078],
      [0.075, 0.077, 0.06],
      [0.183, 0.125, 0.076],
      [0.217, 0.118, 0.061],
      [0.254, 0.046, 0.044],
    ],
    16,
  )
  cylinder(torso, '#684432', 0, 0.025, 0, 0.103, 0.036, 0.099, 16)
  block(torso, gold, 0, 0.024, 0.088, 0.057, 0.04, 0.017, 0.006)
  cylinder(torso, skin, 0, 0.269, 0, 0.035, 0.07)
  bead(torso, skin, 0, 0.349, 0.01, 0.139, 0.172, 0.147, 16)
  bead(torso, right ? '#acabb8' : '#683d33', 0, 0.389, -0.012, 0.17, 0.169, 0.176, 16)
  if (right) {
    bead(torso, ink, 0, 0.351, 0.057, 0.16, 0.049, 0.062)
    cylinder(torso, ink, 0, 0.265, 0, 0.064, 0.075, 0.055, 16)
    for (const s of sides) bead(torso, '#977042', s * 0.119, 0.191, 0, 0.07, 0.034, 0.11)
  } else {
    for (const s of sides) {
      bead(torso, ink, s * 0.03, 0.347, 0.077, 0.016, 0.019, 0.011)
      bead(torso, ink, s * 0.03, 0.36, 0.078, 0.032, 0.006, 0.005).rotation.z = s * 0.157
      limb(torso, '#744439', [s * 0.041, 0.244, 0.055], [s * 0.018, 0.193, 0.093], 0.012, 0.007)
    }
  }
  wire(
    torso,
    '#81403c',
    0.004,
    [
      [-0.023, 0.311, 0.073],
      [0, 0.307, 0.079],
      [0.023, 0.311, 0.073],
    ],
    5,
  )
  for (let j = 0; j < 4; j++) bead(torso, right ? gold : ink, 0, 0.08 + 0.037 * j, 0.079, 0.014, 0.014, 0.012, 8)
  for (let i = -3; i <= 3; i++) {
    const a = i * 0.39
    bead(
      torso,
      right ? '#dcdbe4' : '#643630',
      0.063 * Math.sin(a),
      0.409,
      0.071 * Math.cos(a),
      0.04,
      0.128,
      0.047,
    ).rotation.z = 0.401 + i * 0.113
  }
  for (const s of sides) {
    const elbow = right ? [s * 0.183, 0.116, 0.018] : [s * 0.193, 0.2, 0.025]
    const hand = right ? [s * 0.24, -0.006, 0.062] : [s * 0.275, 0.208 + 0.053 * s, 0.066]
    limb(torso, suit, [s * 0.098, 0.196, 0], elbow, 0.05, 0.034)
    limb(torso, right ? skin : suit, elbow, hand, 0.036, 0.024)
    bead(torso, skin, ...hand, 0.062, 0.068, 0.06)
    bead(torso, skin, hand[0] - s * 0.019, hand[1] + 0.017, hand[2] + 0.021, 0.026, 0.043, 0.028)
    const wrist = hand.map((v, i) => 0.75 * v + 0.25 * elbow[i])
    limb(torso, right ? ink : '#9b8371', wrist, hand, 0.033, 0.028)
    bead(torso, suit, s * 0.108, 0.195, 0, 0.091, 0.085, 0.098)
    bead(torso, suit, ...elbow, 0.07, 0.073, 0.07)
  }
  if (right) {
    const silk = paint('#77212d', { roughness: 0.37, side: DoubleSide })
    for (const s of sides) {
      sheet(torso, silk, 32, 8, (u, v) => {
        const t = 1.22 * Math.PI * u
        return [
          s * (0.054 + 0.385 * Math.sin(t * 0.651)),
          0.204 - 0.053 * t + 0.129 * Math.sin(t * 1.6) * s + (v - 0.5) * 0.118,
          -0.135 + 0.111 * Math.cos(t + 0.7 * v),
        ]
      })
    }
    limb(torso, cast, [-0.327, -0.145, 0.061], [0.283, 0.018, 0.062], 0.012, 0.014)
    block(torso, gold, 0.145, -0.021, 0.054, 0.02, 0.105, 0.022).rotation.z = 0.247
  } else {
    limb(torso, cast, [-0.311, 0.15, 0.066], [0.305, 0.267, 0.066], 0.013, 0.01)
    block(torso, ink, -0.016, 0.132, 0.078, 0.027, 0.149, 0.019).rotation.z = -0.178
  }
}

export function blockDiver(row) {
  const toy = stand(row, -0.121, 0.0, 0.096, 0.086, 0.16)
  block(toy, '#3095aa', 0, 0.522, 0, 0.48, 0.401, 0.296, 0.015)
  for (const s of sides) {
    block(toy, '#4c545c', s * 0.128, 0.158, 0, 0.242, 0.316, 0.254, 0.009)
    block(toy, '#f0c375', s * 0.311, 0.51, 0, 0.14, 0.367, 0.203, 0.015)
  }
  const head = stand(toy, 0, 0.862, 0, 1, 0.126)
  head.rotation.z = -0.267
  block(head, '#f0c375', 0, 0, 0, 0.343, 0.324, 0.342, 0.034)
  for (const s of sides) bead(head, ink, s * 0.077, 0.027, 0.169, 0.032, 0.046, 0.018)
  wire(
    head,
    ink,
    0.009,
    [
      [-0.078, -0.037, 0.172],
      [0, -0.081, 0.172],
      [0.081, -0.042, 0.172],
    ],
    7,
  )
  const tower = stand(row, 0.131, 0, 0.075, 0.095, -0.23)
  for (let j = 0; j < 6; j++)
    for (let i = -1; i <= 1; i++) {
      block(
        tower,
        (i + 2 * j) % 4 === 0 ? red : '#d7d7d9',
        i * 0.227,
        0.056 + j * 0.113,
        0,
        0.222,
        0.11,
        0.566,
        0.008,
      )
    }
  const dome = group(tower, 0, 0.687, 0)
  bead(dome, chrome, 0, 0.24, 0, 0.638, 0.592, 0.555, 18)
  block(dome, black, 0, 0.218, 0.264, 0.372, 0.131, 0.068, 0.03)
  for (const s of sides) cylinder(dome, cast, s * 0.297, 0.198, 0, 0.119, 0.094).rotation.z = Math.PI / 2
  cylinder(dome, cast, 0.224, 0.613, 0, 0.015, 0.55, 0.012, 8)
}

export function heartBot(row) {
  const bot = stand(row, 0.014, 0, 0.084, 0.096, -0.163)
  bead(bot, '#cb1d32', 0, 0.481, 0, 0.79, 0.94, 0.725, 24)
  for (const s of sides) {
    bead(bot, porcelain, s * 0.123, 0.733, 0.276, 0.258, 0.245, 0.113, 16)
    bead(bot, black, s * 0.116, 0.742, 0.334, 0.103, 0.128, 0.041, 12)
    bead(bot, '#ededdd', s * 0.097, 0.765, 0.35, 0.034, 0.035, 0.014)
    bead(bot, chrome, s * 0.376, 0.445, 0.108, 0.197, 0.208, 0.196, 16)
    bead(bot, chrome, s * 0.249, 0.177, 0.227, 0.27, 0.345, 0.386, 18).rotation.x = -0.408
    bead(bot, '#fbb1b2', s * 0.042, 0.438, 0.364, 0.105, 0.164, 0.022, 12).rotation.z = -s * 0.646
  }
  cylinder(bot, cast, 0, 0.96, 0, 0.064, 0.119, 0.053, 10)
  bead(bot, gold, 0, 1.03, 0, 0.106, 0.102, 0.111)
}

// Studded model of two little stone islands, with a timber footbridge and tree.
export function diorama(row) {
  const toy = group(row, 0.231, 0, 0.1)
  toy.scale.y = 0.774
  const stone = ['#706e67', '#a6a59e', '#c3bfb1', '#585954']
  const green = '#486237'
  function brick(x, y, z, w, h, d, color) {
    block(toy, color, x, y, z, w - 0.0004, h - 0.0003, d - 0.0004)
  }
  function stud(x, y, z, color) {
    cylinder(toy, color, x, y, z, 0.0041, 0.003, 0.0041, 10)
  }
  for (const s of sides) {
    const x = s * 0.048
    for (let j = 0; j < 5; j++) {
      const count = 3 + Math.floor(j * 0.61)
      for (let i = 0; i < count; i++) {
        brick(
          x + (i - (count - 1) / 2) * 0.013,
          0.005 + j * 0.01,
          0,
          0.013,
          0.01,
          0.047 + ((i * 5 + j) % 4) * 0.004,
          stone[(i + 3 * j + s + 4) % 4],
        )
      }
    }
    brick(x, 0.055, 0, 0.084, 0.01, 0.062, '#76523a')
    brick(x, 0.062, 0, 0.083, 0.004, 0.061, green)
    for (let i = -2; i < 3; i++) for (let j = -1; j < 2; j++) stud(x + i * 0.014, 0.065, j * 0.016, green)
  }
  for (let i = -2; i <= 2; i++) brick(i * 0.012, 0.057, 0.016, 0.012, 0.006, 0.026, '#956039')
  brick(0.048, 0.077, 0, 0.015, 0.032, 0.014, '#644831')
  brick(0.048, 0.094, 0, 0.046, 0.013, 0.037, '#376138')
  brick(0.043, 0.104, 0, 0.029, 0.008, 0.032, '#547c42')
  brick(-0.049, 0.077, 0.008, 0.016, 0.026, 0.017, '#3491aa')
  brick(-0.049, 0.1, 0.008, 0.022, 0.02, 0.02, '#966446')
  brick(-0.05, 0.104, 0.008, 0.023, 0.012, 0.022, '#4f382c')
  for (let i = 0; i < 2; i++) brick(-0.05 + i * 0.009, 0.098, 0.019, 0.004, 0.004, 0.002, ink)
}

export function crest(row) {
  const pin = stand(row, -0.127, 0, -0.046, 0.2, 0.274)
  cylinder(pin, gold, 0, 0.417, 0, 0.025, 0.831, 0.025, 10)
  cylinder(pin, gold, 0, 0.807, 0, 0.196, 0.068, 0.196, 32).rotation.x = Math.PI / 2
  cylinder(pin, '#ffe89c', 0, 0.807, 0.037, 0.153, 0.015, 0.153, 32).rotation.x = Math.PI / 2
  for (let i = 0; i < 5; i++) {
    const a = (i * 2 * Math.PI) / 5
    bead(pin, red, 0.065 * Math.sin(a), 0.807 + 0.065 * Math.cos(a), 0.047, 0.079, 0.143, 0.035).rotation.z = -a
  }
}
