import { furniture } from '../config.js'
import { block, cylinder, group, paint, place, sheet, wire } from './kit.js'
import { board, contact } from './finishes.js'
import { createMirror, mirrorSurround } from './dresserMirror.js'
import { dresserClutter } from './dresserClutter.js'

const dresser = furniture.dresser
const pewter = paint('#c7b297', { roughness: 0.26, metalness: 0.78 })

function pull(parent, x, y, z) {
  const base = group(parent, x, y, z)
  for (const sign of [-1, 1]) {
    const end = group(base, sign * 0.064, 0, 0)
    end.rotation.x = Math.PI / 2
    cylinder(end, pewter, 0, 0.002, 0, 0.014, 0.004, 0.012)
    cylinder(end, pewter, 0, 0.008, 0, 0.009, 0.01, 0.006)
  }
  wire(base, pewter, 0.005, [
    [-0.064,0,0.01], [-0.061,-0.004,0.022], [-0.047,-0.012,0.03], [0,-0.016,0.033],
    [0.047,-0.012,0.03], [0.061,-0.004,0.022], [0.064,0,0.01],
  ], 26, 10)
}

function drawers(parent, finish) {
  const { w, d, h } = dresser
  const z = d / 2 - 0.044
  const width = w - 0.119
  const pitch = (h - 0.143) / 4
  block(parent, '#462517', 0, (h + 0.05) / 2, -0.022, w - 0.078, h - 0.13, d - 0.094)
  for (const sign of [-1, 1]) {
    for (const end of [-1, 1]) {
      const x = sign * (w / 2 - 0.089)
      board(parent, finish, x, 0.024, end * (d / 2 - 0.082), 0.103, 0.048, 0.09, 0.008)
      contact(parent, x, 0.002, end * (d / 2 - 0.082), 0.146, 0.126)
    }
    board(parent, finish, sign * (w / 2 - 0.034), h / 2, -0.015, 0.036, h - 0.094, d - 0.073)
    board(parent, finish, sign * (w / 2 - 0.036), h / 2 + 0.022, z, 0.042, h - 0.135, 0.038)
  }
  board(parent, finish, 0, 0.064, -0.01, w - 0.022, 0.046, d - 0.023, 0.008)
  board(parent, finish, 0, 0.09, -0.01, w - 0.039, 0.012, d - 0.046, 0.003)
  for (let i = 0; i < 4; i++) {
    const y = 0.095 + (i + 0.5) * pitch
    const split = i === 3
    const span = split ? width / 2 : width
    for (const x of split ? [-span / 2, span / 2] : [0]) {
      board(parent, finish, x, y, z, span - 0.004, pitch - 0.004, 0.028, 0.004)
      board(parent, finish, x, y, z + 0.013, span - 0.028, pitch - 0.029, 0.011, 0.005)
    }
    for (const sign of [-1, 1]) pull(parent, sign * width / 4, y + 0.009, z + 0.018)
  }
  board(parent, finish, 0, h - 0.041, 0, w - 0.021, 0.016, d - 0.019)
  board(parent, finish, 0, h - 0.0185, 0, w, 0.035, d, 0.008)
  // A finely subdivided surface picks up contact shadows between the papers.
  const surface = sheet(parent, finish, 178, 62,
    (u, v) => [(u - 0.5) * (w - 0.014), h, (0.5 - v) * (d - 0.014)])
  const { position, uv } = surface.geometry.attributes
  for (let i = 0; i < uv.count; i++) uv.setXY(i, position.getX(i) * 0.8, position.getZ(i) * 0.9)
  contact(parent, 0, 0.0018, 0, w * 0.93, d, 0.64)
}

export function addStorage(scene, wood) {
  const { x, z, yaw, h, mirror } = dresser
  const unit = group(scene, x, 0, z)
  unit.name = 'addStorage'
  unit.rotation.y = yaw
  const cabinet = group(unit)
  const finish = wood.honey.clone()
  finish.color.setRGB(3.08, 1.17, 0.39)
  finish.roughness = 0.4
  drawers(cabinet, finish)
  const top = group(cabinet, 0, h, 0)
  top.name = 'dressing table'
  mirrorSurround(top, finish)
  dresserClutter(top)
  const glass = place(unit, createMirror(), 0, h, mirror.z + 0.008)
  return { cabinet, glass }
}
