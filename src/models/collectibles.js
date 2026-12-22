import { black, block, brass, cylinder, fabric, group, mat, metal, oval, stand, wire } from './kit.js'

const cream = fabric('#fff0cf')
const accents = ['#e76947', '#78b5c8', '#d790ae', '#ebba42', '#7474aa', '#71ad8b', '#423956']

// Small original fox, rabbit and bear collectibles. The same stitching and
// face details carry over from a tiny desk toy to a full cushion.
export function plush(parent, x, y, z, height, variant, yaw = 0) {
  const root = stand(parent, x, y, z, height, yaw)
  const fur = mat(accents[variant % accents.length])
  const kind = variant % 3
  oval(root, fur, 0, 0.33, 0, 0.6, 0.65, 0.54)
  oval(root, cream, 0, 0.31, 0.216, 0.36, 0.4, 0.13)
  oval(root, fur, 0, 0.7, 0.025, 0.78, 0.64, 0.62, 24)
  for (const s of [-1, 1]) {
    oval(root, fur, s * 0.32, 0.35, 0.1, 0.22, 0.38, 0.22).rotation.z = s * 0.43
    oval(root, fur, s * 0.19, 0.11, 0.16, 0.25, 0.24, 0.32)
    if (kind === 0) {
      cylinder(root, fur, s * 0.25, 0.98, 0, 0.16, 0.34, 0.018, 12).rotation.z = -s * 0.32
    } else {
      const h = kind === 1 ? 0.56 : 0.26
      oval(root, fur, s * 0.215, 0.85 + h * 0.31, 0, 0.23, h, 0.17).rotation.z = -s * 0.32
      oval(root, cream, s * 0.22, 0.87 + h * 0.31, 0.066, 0.13, h * 0.68, 0.046).rotation.z = -s * 0.32
    }
    oval(root, black, s * 0.16, 0.722, 0.31, 0.068, 0.085, 0.044)
    oval(root, '#fff', s * 0.16 - 0.01, 0.74, 0.331, 0.018, 0.02, 0.009, 8)
    oval(root, '#ec948d', s * 0.205, 0.65, 0.29, 0.082, 0.045, 0.022)
  }
  oval(root, cream, 0, 0.624, 0.302, 0.26, 0.16, 0.105)
  oval(root, '#52343a', 0, 0.655, 0.357, 0.064, 0.042, 0.024)
  wire(root, '#422735', 0.009, [[-0.048,0.616,0.352],[0,0.594,0.354],[0.048,0.616,0.352]], 6)
  return root
}

export function figure(parent, x, y, z, h, i, yaw = 0) {
  const root = stand(parent, x, y, z, h, yaw)
  const c = mat(accents[i % accents.length])
  const hair = mat(accents[(i+3) % accents.length])
  const skin = '#ffceb1'
  cylinder(root, i % 2 ? black : '#e7ded2', 0, 0.024, 0, 0.249, 0.048)
  for (const s of [-1, 1]) {
    oval(root, black, s*0.094, 0.091, 0.055, 0.117, 0.096, 0.186)
    cylinder(root, '#ede8e8', s*0.081, 0.24, 0, 0.037, 0.3, 0.055, 12).rotation.z = s*0.09
    const raised = s === 1 && i % 2
    const p = [s*0.276, raised ? 0.76 : 0.376, 0.066]
    wire(root, c, 0.042, [[s*0.089,0.584,0],[s*0.21,0.512,0],p], 8)
    oval(root, skin, ...p, 0.098, 0.098, 0.095)
  }
  cylinder(root, c, 0, 0.484, 0, 0.181, 0.31, 0.098, 14)
  cylinder(root, brass, 0, 0.46, 0, 0.155, 0.022)
  oval(root, hair, 0, 0.813, -0.056, 0.426, 0.416, 0.368)
  oval(root, skin, 0, 0.789, 0.026, 0.375, 0.36, 0.34)
  for (const s of [-1,1]) {
    oval(root, hair, 0.173*s, 0.771, 0, 0.125, 0.33, 0.265, 12)
    oval(root, black, s*0.08, 0.787, 0.181, 0.042, 0.072, 0.026, 10)
    oval(root, hair, s*0.084, 0.91, 0.113, 0.235, 0.145, 0.15).rotation.z = -s*0.49
  }
  if (i % 3 === 0) {
    cylinder(root, c, 0, 0.966, 0, 0.283, 0.027)
    cylinder(root, c, 0, 1.06, 0, 0.159, 0.208, 0.015)
  }
  return root
}

export function books(root, x, y, z, count, height, w = 0.024) {
  for (let i = 0; i < count; i++) {
    const h = height - (i % 4 === 1 ? 0.014 : 0)
    const body = group(root, x + i*w, y, z)
    if (i === count-1) body.rotation.z = -0.13
    const c = i < count*0.6 ? '#f7eddd' : '#292635'
    block(body, c, 0, h/2, 0, w-0.001, h, 0.12, 0.001)
    block(body, accents[i%7], 0, h*0.61, 0.061, w*0.8, h*0.43, 0.003)
    block(body, metal, 0, h*0.17, 0.061, w*0.56, 0.005, 0.002)
  }
}
