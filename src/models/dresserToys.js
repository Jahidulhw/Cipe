import { black, block, brass, cylinder, group, oval, paint, stand, wire } from './kit.js'
import { fleece, rim } from './deskFinish.js'

const thread = '#432e3c'
const snow = fleece('#fff9eb')
const sea = fleece('#5abadd')
const berry = fleece('#cd2444')
const sparkle = paint('#fff', { roughness: 0.21 })

// Two little cloud hares. One has long blue ears, the other a ribbon and
// pompom antennae. Their faces point out of the mirror at different angles.
function cloud(top, x, z, size, angle, ribbon) {
  const toy = stand(top, x, 0, z, size, angle)
  toy.name = ribbon ? 'ribbon cloud' : 'blue cloud'
  const accent = ribbon ? berry : sea
  oval(toy, snow, 0, 0.32, 0, 0.78, 0.65, 0.72, 24)
  oval(toy, snow, 0, 0.69, 0.018, 0.955, 0.736, 0.805, 32)
  oval(toy, snow, 0, 0.23, -0.333, 0.253, 0.26, 0.22)
  for (const s of [-1, 1]) {
    oval(toy, snow, s * 0.23, 0.13, 0.234, 0.31, 0.267, 0.324)
    oval(toy, accent, s * 0.23, 0.135, 0.376, 0.158, 0.123, 0.054)
    oval(toy, snow, s * 0.374, 0.345, 0.158, 0.246, 0.31, 0.245).rotation.z = s * 0.52
    const ear = group(toy, 0.333 * s, 0.862, -0.026)
    ear.rotation.z = s * (ribbon ? 0.68 : 0.49)
    oval(ear, snow, s * 0.096, -0.131, 0, 0.25, 0.563, 0.268)
    oval(ear, accent, s * 0.132, -0.17, 0.094, 0.18, 0.496, 0.134)
    if (ribbon) {
      wire(toy, thread, 0.014, [[0.074*s,1,0],[0.083*s,1.115,0],[0.103*s,1.18,0]], 7)
      oval(toy, berry, 0.103*s, 1.18, 0, 0.133, 0.132, 0.132)
    }
    const eye = group(toy, s * 0.177, 0.703, 0.387)
    eye.rotation.y = s * 0.36
    oval(eye, thread, 0, 0, 0, 0.063, 0.095, 0.041)
    oval(eye, sparkle, -0.008, 0.016, 0.019, 0.017, 0.022, 0.009, 8)
    oval(eye, '#efa8a5', s * 0.052, -0.082, -0.013, 0.085, 0.042, 0.016)
    wire(toy, thread, 0.007, [[0,0.624,0.415],[0.036*s,0.595,0.405],[0.069*s,0.616,0.408]], 8)
  }
  oval(toy, thread, 0, 0.644, 0.422, 0.072, 0.045, 0.033)
  oval(toy, accent, 0, 0.42, 0, 0.763, 0.129, 0.728)
  oval(toy, brass, 0, 0.38, 0.36, 0.113, 0.12, 0.059)
  if (ribbon) {
    const bow = group(toy, -0.266, 0.936, 0.236)
    bow.rotation.z = 0.436
    for (const s of [-1, 1]) {
      oval(bow, berry, s * 0.12, 0.015, 0, 0.254, 0.193, 0.125).rotation.z = s * 0.35
      oval(bow, berry, s * 0.079, -0.09, -0.017, 0.092, 0.202, 0.096).rotation.z = s * 0.61
    }
    oval(bow, berry, 0, 0, 0.059, 0.138, 0.132, 0.116)
  } else {
    for (let i = -1; i <= 1; i++) {
      oval(toy, snow, i * 0.094, 1.01, 0.024, 0.17, 0.18 - Math.abs(i) * 0.07, 0.204).rotation.z = -0.46
    }
  }
}

// A tiny courier in a cream flightsuit with an ice-blue bob and brass goggles.
function courier(top) {
  const toy = stand(top, -0.059, 0, 0.148, 0.19, 0.34)
  toy.name = 'sky courier'
  const hair = '#39a8de', suit = '#ecdfc2', boots = '#473441', skin = '#ffc997'
  cylinder(toy, black, 0, 0.025, 0, 0.259, 0.05, 0.246, 32)
  rim(toy, brass, 0, 0.041, 0, 0.247, 0.007)
  cylinder(toy, suit, 0, 0.502, 0, 0.144, 0.304, 0.091, 16)
  cylinder(toy, boots, 0, 0.435, 0, 0.136, 0.036)
  block(toy, brass, 0, 0.435, 0.133, 0.054, 0.045, 0.012)
  const head = group(toy, 0, 0.809, 0.002)
  head.rotation.z = 0.121
  oval(head, hair, 0, 0.01, -0.032, 0.41, 0.451, 0.403, 24)
  oval(head, skin, 0, -0.03, 0.044, 0.354, 0.35, 0.346, 24)
  for (let i = -4; i <= 4; i++) {
    const fringe = group(head)
    fringe.rotation.y = i * 0.305
    oval(fringe, i % 2 ? hair : '#68c5ef', 0, 0.132 - Math.abs(i) * 0.022, 0.144,
      0.089, 0.206 + Math.abs(i) ** 2 * 0.014, 0.122).rotation.z = -0.35
  }
  for (const s of [-1, 1]) {
    oval(toy, boots, s * 0.101, 0.097, 0.029, 0.127, 0.103, 0.196)
    cylinder(toy, boots, s * 0.094, 0.192, 0, 0.049, 0.174, 0.059)
    cylinder(toy, suit, s * 0.082, 0.314, 0, 0.044, 0.146, 0.06).rotation.z = s * 0.12
    cylinder(toy, brass, s * 0.095, 0.258, 0, 0.061, 0.019)
    const hand = s > 0 ? [0.229,0.827,0.138] : [-0.24,0.391,0.093]
    wire(toy, suit, 0.055, [[s*0.089,0.586,0],[s*0.226,s>0?0.636:0.48,0.039],hand], 12, 10)
    oval(toy, boots, ...hand, 0.118, 0.132, 0.114)
    wire(toy, boots, 0.014, [[0.091*s,0.626,0.03],[0.054*s,0.544,0.108],[0,0.45,0.132]], 8)
    oval(head, boots, 0.075*s,-0.039,0.201,0.039,0.071,0.026)
    oval(head, sparkle, 0.079*s,-0.023,0.213,0.017,0.021,0.009,8)
    const lens = group(head, 0.077*s, 0.134, 0.197)
    lens.rotation.set(-0.46, s * 0.31, 0)
    rim(lens, brass, 0, 0, 0, 0.071, 0.013).rotation.x = 0
    oval(lens, '#183854', 0, 0, 0, 0.139, 0.14, 0.056)
    oval(lens, sparkle, -0.023, 0.029, 0.023, 0.049, 0.014, 0.008, 10).rotation.z = 0.52
  }
  wire(head, boots, 0.005, [[-0.033,-0.098,0.199],[0,-0.11,0.198],[0.033,-0.098,0.199]], 6)
  rim(toy, paint('#d64332'), 0, 0.624, 0, 0.123, 0.036)
  wire(toy, '#d64332', 0.023, [[-0.092,0.639,0],[-0.192,0.695,-0.083],[-0.363,0.662,-0.039]], 12)
}

export function dresserToys(top) {
  cloud(top, 0.032, -0.022, 0.23, -0.27, false)
  cloud(top, 0.489, 0.012, 0.188, -0.52, true)
  courier(top)
  const chick = stand(top, 0.093, 0, 0.141, 0.123, 0.21)
  chick.name = 'pocket bird'
  oval(chick, sea, 0, 0.414, 0, 0.947, 0.837, 0.872, 24)
  oval(chick, snow, 0, 0.312, 0.322, 0.531, 0.483, 0.227)
  for (const s of [-1, 1]) {
    oval(chick, thread, s*0.162,0.51,0.401,0.069,0.097,0.059)
    oval(chick, sea, s*0.414,0.314,0.079,0.254,0.416,0.362).rotation.z = s*0.54
    oval(chick, '#ffac42', s*0.164,0.069,0.195,0.254,0.136,0.299)
  }
  oval(chick, '#ffac42', 0,0.426,0.443,0.185,0.12,0.126)
  oval(chick, sea, 0,0.822,0,0.201,0.31,0.15).rotation.z = -0.65
}
