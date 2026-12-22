import { furniture } from '../config.js'
import { black, block, group, oval, paint, wire } from './kit.js'
import { contact } from './finishes.js'

const aluminium = paint('#c9ccd0', { metalness: 0.75, roughness: 0.34 })
const trim = paint('#9a9ea4', { metalness: 0.8, roughness: 0.3 })

// Silver aluminium hard case standing on its edge against the wall, with
// ridged frame rails, two latches, a handle, and a few tissues on top.
function hardCase(root) {
  const { x, z, w, h, d } = furniture.hardCase
  const box = group(root, x, 0, z)
  contact(box, 0, 0.002, 0, w + 0.05, d + 0.05, 0.6)
  block(box, aluminium, 0, h/2, 0, w, h, d, 0.012)
  // Frame rails around both faces and the seam between the halves.
  for (const s of [-1, 1]) {
    block(box, trim, 0, h/2, s*(d/2 - 0.006), w + 0.004, h + 0.004, 0.014, 0.006)
    block(box, aluminium, 0, h/2, s*(d/2 - 0.004), w - 0.04, h - 0.04, 0.012, 0.004)
  }
  block(box, trim, 0, h/2, 0, w + 0.006, h + 0.006, 0.012, 0.004)
  for (const s of [-1, 1]) {
    block(box, black, s*0.11, h + 0.004, 0, 0.04, 0.012, 0.03, 0.003)
    block(box, trim, s*0.11, h + 0.009, 0, 0.026, 0.006, 0.02, 0.002)
  }
  wire(box, black, 0.009, [[-0.05, h + 0.004, 0], [-0.046, h + 0.04, 0], [0.046, h + 0.04, 0], [0.05, h + 0.004, 0]], 16)
  const tissue = paint('#f6f6f2', { roughness: 1 })
  for (let i = 0; i < 4; i++) {
    const t = oval(box, tissue, -0.12 + i*0.035, h + 0.03 + (i%2)*0.012, (i%3 - 1)*0.025,
      0.09, 0.05 + 0.01*(i%2), 0.08, 10)
    t.rotation.set(0.4*i, i, 0.3*(i%2))
  }
}

// Small black lockbox on the floor with a fold-down handle on its lid.
function lockbox(root) {
  const { x, z, w, h, d, yaw } = furniture.lockbox
  const box = group(root, x, 0, z)
  box.rotation.y = yaw
  contact(box, 0, 0.002, 0, w + 0.04, d + 0.04, 0.6)
  block(box, '#1b1b1f', 0, h/2, 0, w, h, d, 0.008)
  block(box, '#26262b', 0, h - 0.012, 0, w + 0.004, 0.006, d + 0.004, 0.002)
  block(box, trim, 0, h*0.62, d/2 + 0.002, 0.034, 0.024, 0.004, 0.002)
  wire(box, black, 0.005, [[-0.05, h, 0.02], [-0.045, h + 0.012, 0.03], [0.045, h + 0.012, 0.03], [0.05, h, 0.02]], 12)
}

export function addCases(root) {
  hardCase(root)
  lockbox(root)
}
