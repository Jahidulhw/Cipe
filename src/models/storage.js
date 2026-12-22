import { Float32BufferAttribute } from 'three'
import { furniture } from '../config.js'
import { block, cylinder, group, noise, paint, place, plane, printed, sheet, wire } from './kit.js'
import { board, contact } from './finishes.js'
import { createMirror, mirrorSurround } from './dresserMirror.js'
import { dresserClutter } from './dresserClutter.js'
import { bakedVisibility, staticParts } from './staticLight.js'

const dresser = furniture.dresser
const pewter = paint('#c7b297', { roughness: 0.26, metalness: 0.78 })

// Exposed end grain and small nicks where hands catch the drawer lips.
const abrasion = paint('#fff', {
  transparent: true, depthWrite: false, roughness: 0.66,
  map: printed(2048, 32, (ctx, w) => {
    const rand = noise(419)
    for (let i = 0; i < 57; i++) {
      const x = rand() * w
      for (let j = 0; j < 8; j++) {
        ctx.fillStyle = rand() < 0.2 ? '#69361460' : '#ffce8690'
        ctx.fillRect(x + rand() * 14, 2 + rand() ** 3 * 18, 1 + rand() * 11, 1 + rand() * 4)
      }
    }
  }),
})

function wear(parent, x, y, z, width, offset) {
  const strip = plane(parent, abrasion, width, 0.011, x, y - 0.0055, z + 0.00025)
  const uv = strip.geometry.attributes.uv
  for (let i = 0; i < uv.count; i++) uv.setX(i, uv.getX(i) * width + offset)
}

// Put the baked occlusion and wood edge highlights into vertex colours.
// Plain paints share a draw, even across the densely packed miniatures.
function shadeCabinet(cabinet, wood, bake) {
  const data = staticParts(cabinet)
  const visibility = bakedVisibility(data, bake)
  if (!visibility) {
    console.warn('Regenerate public/light/dresser.bin with tools/bake-shelf.py -- dresser.')
    return
  }
  const finishes = new Map()
  let offset = 0
  for (const { mesh } of data.parts) {
    const { geometry, material } = mesh
    const { normal, position } = geometry.attributes
    const key = [material.map?.uuid, material.side, material.roughness, material.metalness].join('/')
    if (!finishes.has(key)) {
      const finish = material.clone()
      finish.color.setScalar(1)
      finish.vertexColors = true
      finishes.set(key, finish)
    }
    mesh.material = finishes.get(key)
    const color = new Float32BufferAttribute(new Float32Array(3 * position.count), 3)
    for (let i = 0; i < position.count; i++) {
      const open = visibility[offset++] / 255
      const shade = 0.095 + 1.08 * open ** 1.55
      const edge = material === wood ? 1 - Math.max(
        Math.abs(normal.getX(i)), Math.abs(normal.getY(i)), Math.abs(normal.getZ(i))) : 0
      const { r, g, b } = material.color
      color.setXYZ(i, (r + edge * 2.4) * shade, (g + edge * 2.1) * shade, (b + edge * 1.55) * shade)
    }
    geometry.setAttribute('color', color)
  }
}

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
      wear(parent, x, y + (pitch - 0.029) / 2 - 0.005, z + 0.0185, span - 0.04, i * 0.36 + x)
    }
    for (const sign of [-1, 1]) {
      pull(parent, sign * width / 4, y + 0.009, z + 0.018)
      contact(parent, sign * width / 4, y - 0.012, z + 0.0188, 0.157, 0.049, 0.22, true)
    }
  }
  board(parent, finish, 0, h - 0.041, 0, w - 0.021, 0.016, d - 0.019)
  board(parent, finish, 0, h - 0.018, 0, w, 0.035, d, 0.008)
  wear(parent, 0, h - 0.0085, d / 2, w - 0.016, 0.13)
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
  finish.color.setRGB(3.35, 1.45, 0.43)
  finish.roughness = 0.4
  drawers(cabinet, finish)
  const top = group(cabinet, 0, h, 0)
  top.name = 'dressing table'
  mirrorSurround(top, finish)
  dresserClutter(top)
  if (wood.dresserLight) shadeCabinet(cabinet, finish, wood.dresserLight)
  const glass = place(unit, createMirror(), 0, h, mirror.z + mirror.glassDepth)
  return { cabinet, glass }
}
