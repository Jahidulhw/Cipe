import { addBooks } from './shelfBooks.js'
import { leftDisplay, rightDisplay, lowerRow } from './shelfFigures.js'
import { BoxGeometry, Mesh, MeshBasicMaterial, PlaneGeometry } from 'three'
import { acrobat, silverHelmet, chrome, crest, diorama, heartBot, sentry } from './shelfMiniatures.js'
import { redstoneOre, steve } from './shelfMinecraft.js'
import { marioPlush } from './shelfMario.js'
import { plushDoll } from './shelfPlush.js'
import { shadeShelf } from './shelfLight.js'
import { furniture } from '../config.js'
import { black, block, brass, cylinder, group, paint, place, plane, printed, wire } from './kit.js'
import { contact } from './finishes.js'
import { bead, critter, doll, guard, topTrio } from './shelfToys.js'

const coal = '#26232b',
  silver = '#aba6a1',
  white = '#fff8ec',
  red = '#b82026',
  gold = '#e6a337'
const enamel = paint('#fffcf3', { roughness: 0.46 })
enamel.name = 'shelf enamel'
enamel.color.multiplyScalar(1.29)

// Recessed back, with the bounce fading towards the corners and under the board above.
const backing = paint('#fffcf6', {
  map: printed(512, 256, (ctx, w, h) => {
    const g = ctx.createLinearGradient(0, 0, 0, h)
    for (const [stop, c] of [
      [0, '#a69e97'],
      [0.16, '#d5d0c8'],
      [0.63, '#fffdfa'],
      [0.91, '#e5e1dd'],
      [1, '#afa29a'],
    ])
      g.addColorStop(stop, c)
    ctx.fillStyle = g
    ctx.fillRect(0, 0, w, h)
    for (const x of [0, w]) {
      const edge = ctx.createLinearGradient(x, 0, x === 0 ? 82 : w - 82, 0)
      edge.addColorStop(0, '#34212095')
      edge.addColorStop(1, '#34212000')
      ctx.fillStyle = edge
      ctx.fillRect(0, 0, w, h)
    }
  }),
})

function casework(unit, layout) {
  const { w, d, cap, board: t, middleWidth } = layout
  const h = layout.top - layout.bottom
  const outer = w / 2 - 0.012 - t / 2,
    inner = (middleWidth + t) / 2
  const span = h - cap - t
  const back = -d / 2 + 0.014
  contact(unit, 0, h / 2 - 0.037, -d / 2 + 0.002, w, h + 0.04, 0.32, true)
  // Subdivide the large faces so nearby objects cast soft contact shadows.
  const steps = (length) => (length < 0.05 ? 1 : Math.ceil(length / 0.014))
  function board(x, y, z, w, h, d, bevel) {
    const geo = new BoxGeometry(w, h, d - 0.005, steps(w), steps(h), steps(d))
    place(unit, new Mesh(geo, enamel), x, y, z - 0.0025)
    block(unit, enamel, x, y, z + d / 2 - 0.003, w, h, 0.006, bevel)
  }
  board(0, t / 2, 0, w, t, d, 0.002)
  board(0, h - cap + 0.008, 0, w, 0.016, d, 0.002)
  board(0, h - cap / 2 + 0.008, -0.004, w - 0.011, cap - 0.016, d - 0.008, 0.002)
  for (const x of [-(outer + inner) / 2, (outer + inner) / 2]) {
    cylinder(unit, enamel, x, h - cap - 0.002, 0, 0.036, 0.005, 0.04, 36)
    cylinder(unit, silver, x, h - cap - 0.005, 0, 0.026, 0.003, 0.032, 36)
    cylinder(unit, '#787670', x, h - cap - 0.007, 0, 0.017, 0.002, 0.022, 32)
  }
  for (const x of [-outer, -inner, inner, outer]) {
    board(x, t + span / 2, 0.001, t, span, d - 0.021, 0.0017)
  }
  function column(left, right, count) {
    const x = (right + left) / 2
    const width = right - left - t
    const pitch = (span + t) / count
    const rows = []
    for (let i = 0; i < count; i++) {
      const y = t + i * pitch
      if (i) board(x, y - t / 2, 0.001, width, t, d - 0.021, 0.0017)
      const panel = new PlaneGeometry(width, pitch - t, steps(width), steps(pitch - t))
      place(unit, new Mesh(panel, backing), x, y + (pitch - t) / 2, back)
      const row = group(unit, x, y, 0)
      row.name = 'cubby'
      rows.push(row)
    }
    return rows
  }
  return {
    left: column(-outer, -inner, 4),
    center: column(-inner, inner, 3),
    right: column(inner, outer, 4),
    roof: group(unit, 0, h, 0),
  }
}

function truck(row) {
  const toy = group(row, -0.181, 0, 0.061)
  toy.scale.set(0.946, 0.833, 0.95)
  const window = paint('#14202c', { metalness: 0.23, roughness: 0.154 })
  const trim = paint('#26232a', { metalness: 0.26, roughness: 0.27 })
  block(toy, coal, 0, 0.034, 0, 0.337, 0.027, 0.103, 0.004)
  block(toy, red, -0.09, 0.064, 0, 0.16, 0.045, 0.102, 0.006)
  block(toy, red, 0.079, 0.079, 0, 0.168, 0.074, 0.103, 0.004)
  block(toy, brass, -0.186, 0.012, 0, 0.046, 0.013, 0.124, 0.002).rotation.z = 0.128
  block(toy, black, -0.164, 0.026, 0, 0.021, 0.019, 0.114, 0.002)
  block(toy, window, -0.071, 0.104, 0, 0.105, 0.052, 0.099, 0.005)
  block(toy, red, -0.069, 0.132, 0, 0.122, 0.012, 0.11, 0.003)
  for (const s of [-1, 1]) {
    for (const x of [-0.114, 0.024, 0.121]) {
      const wheel = group(toy, x, 0.036, 0.049 * s)
      wheel.rotation.x = (s * Math.PI) / 2
      for (const [m, r, y, h] of [
        [black, 0.036, 0, 0.031],
        [trim, 0.026, 0.016, 0.005],
        [brass, 0.0155, 0.02, 0.008],
        [gold, 0.012, 0.024, 0.002],
      ]) {
        cylinder(wheel, m, 0, y, 0, r, h, r, 32)
      }
      for (let i = 0; i < 12; i++) {
        const a = (i * Math.PI) / 6
        block(wheel, coal, 0.033 * Math.sin(a), 0, 0.033 * Math.cos(a), 0.012, 0.03, 0.006).rotation.y = a
      }
    }
    for (const x of [-0.12, -0.063, -0.016]) block(toy, red, x, 0.103, s * 0.05, 0.008, 0.047, 0.006)
    block(toy, gold, -0.086, 0.074, s * 0.052, 0.16, 0.007, 0.003)
    block(toy, '#ffe6ac', -0.166, 0.061, s * 0.047, 0.014, 0.017, 0.016)
    block(toy, chrome, -0.094, 0.104, s * 0.052, 0.003, 0.046, 0.002)
    block(toy, '#748497', -0.105, 0.103, s * 0.051, 0.011, 0.036, 0.001).rotation.z = -0.224
    block(toy, chrome, -0.047, 0.043, s * 0.06, 0.042, 0.009, 0.016, 0.002)
    for (const x of [-0.114, 0.024, 0.121]) {
      block(toy, red, x, 0.076, s * 0.055, 0.074, 0.009, 0.021, 0.002)
    }
    // The gold exhaust bends back over the front wheel.
    wire(
      toy,
      brass,
      0.005,
      [
        [-0.143, 0.076, 0.061 * s],
        [-0.045, 0.076, 0.061 * s],
        [-0.031, 0.081, 0.061 * s],
        [-0.031, 0.154, 0.061 * s],
        [-0.035, 0.171, 0.061 * s],
      ],
      22,
      8,
    )
    block(toy, trim, -0.041, 0.037, s * 0.061, 0.046, 0.023, 0.01, 0.002)
    for (let i = 0; i < 4; i++) block(toy, brass, -0.041, 0.029 + i * 0.005, s * 0.067, 0.021, 0.002, 0.002)
    block(toy, chrome, -0.038, 0.076, s * 0.055, 0.018, 0.005, 0.006)

    cylinder(toy, red, -0.083, 0.144, s * 0.037, 0.012, 0.015, 0.01, 12)
    for (let j = 0; j < 2; j++) {
      const x = 0.029 + j * 0.084
      block(toy, window, x, 0.092, s * 0.052, 0.073, 0.043, 0.003)
      for (let k = 0; k < 3; k++)
        block(toy, j === 0 && k === 0 ? red : window, x, 0.081 + k * 0.014, s * 0.055, 0.067, 0.013, 0.003, 0.001)
      for (const side of [-1, 1]) {
        block(toy, gold, x + side * 0.03, 0.069, s * 0.06, 0.009, 0.006, 0.005)
        block(toy, black, x + side * 0.039, 0.093, s * 0.055, 0.005, 0.051, 0.005)
      }
    }
    block(toy, black, 0.049, 0.142, s * 0.02, 0.231, 0.012, 0.007)
    for (const x of [0.008, 0.132]) block(toy, trim, x, 0.128, s * 0.019, 0.023, 0.023, 0.011, 0.0015)
    block(toy, black, 0.078, 0.121, s * 0.052, 0.176, 0.006, 0.006)
    for (let j = 0; j < 9; j++) {
      cylinder(toy, red, 0.008 + j * 0.018, 0.119, s * 0.042, 0.005, 0.006, 0.005, 10)
      if (j < 4) block(toy, black, -0.061, 0.054 + j * 0.012, s * 0.053, 0.067, 0.002, 0.002)
    }
    for (const x of [-0.114, 0.024, 0.121])
      for (let i = 0; i < 4; i++) {
        const a = (i * Math.PI) / 2
        cylinder(
          toy,
          brass,
          x + 0.026 * Math.cos(a),
          0.036 + 0.026 * Math.sin(a),
          0.066 * s,
          0.009,
          0.004,
          0.009,
          3,
        ).rotation.set(Math.PI / 2, a, 0)
      }
    for (let i = 0; i < 5; i++)
      block(toy, brass, 0.013 + i * 0.009, 0.072, s * 0.06, 0.004, 0.009, 0.002).rotation.z = -0.63
  }
  for (let j = 0; j < 2; j++)
    for (let i = 0; i < 10; i++) block(toy, black, -0.061 + i * 0.024, 0.143 + j * 0.008, 0, 0.005, 0.007, 0.038)
  contact(toy, 0, 0.001, 0, 0.26, 0.093)
}

function middleRow(row) {
  // Two tiers, with the truck parked across the feet of the rear dolls.
  block(row, coal, -0.139, 0.0425, -0.061, 0.445, 0.085, 0.115, 0.003)
  const riser = group(row, 0, 0.085, -0.054)
  plushDoll(riser, -0.299, 0.011, 0.167, 'mint', 0.143, 0.017)
  plushDoll(riser, -0.205, 0, 0.192, 'midnight', 0.043, -0.06)
  plushDoll(riser, -0.088, 0, 0.187, 'violet', -0.158, -0.126)
  plushDoll(riser, 0.023, 0.026, 0.161, 'plum', 0.18, -0.305)
  plushDoll(row, 0.134, 0.015, 0.18, 'moss', 0.16, 0.054)
  plushDoll(row, 0.271, -0.007, 0.194, 'sky', -0.11, -0.033)
  truck(row)
  heartBot(row)
  diorama(row)
}

function upperRow(row) {
  acrobat(row, false)
  acrobat(row, true)
  plushDoll(row, -0.144, 0.018, 0.19, 'frost', -0.071, 0.059)
  plushDoll(row, 0.055, -0.024, 0.239, 'maple', -0.169, -0.177)
  critter(row, 0.142, 0.081, 0.097, white, 'pup', -0.67)
}

function leftColumn([bottom, guards, pair, top]) {
  plushDoll(top, 0, 0.014, 0.178, 'flax', 0.04, -0.066)
  for (const s of [-1, 1]) sentry(top, s * 0.124, -s * 0.208)
  steve(pair)
  silverHelmet(redstoneOre(pair))
  marioPlush(pair, -0.086, -0.005, 0.166, 0.29, 0.144)
  marioPlush(pair, 0.047, -0.008, 0.178, -0.66, -0.105)
  guard(guards, -0.107, -0.036, 0.183, '#675349', '#77767b', 0, 'coat', 0.29)
  guard(guards, -0.026, 0.04, 0.17, '#dddeda', '#282737', 4, 'seat', -0.12)
  guard(guards, 0.022, 0.095, 0.105, '#482f2d', '#242631', 3, 'guard', 0.36)
  guard(guards, 0.106, 0.028, 0.172, '#723c2c', '#282327', 0, 'salute', -0.232)
  doll(guards, -0.141, 0.081, 0.061, white, '#b2947b', 6)
  leftDisplay(bottom)
}

function rightColumn([bottom, robots, novels, top]) {
  addBooks(bottom, novels)
  crest(top)
  critter(top, -0.083, 0.047, 0.143, '#f794aa', 'blob', 0.244)
  critter(top, 0.079, 0.014, 0.153, '#6f527b', 'owl', -0.26)
  rightDisplay(robots)
}

const shade = new MeshBasicMaterial({
  color: '#241824',
  transparent: true,
  opacity: 0.57,
  depthWrite: false,
  map: printed(96, 96, (ctx) => {
    const falloff = ctx.createRadialGradient(48, 48, 0, 48, 48, 47)
    falloff.addColorStop(0, '#ffffff')
    falloff.addColorStop(0.51, '#ffffffad')
    falloff.addColorStop(1, '#ffffff00')
    ctx.fillStyle = falloff
    ctx.fillRect(0, 0, 96, 96)
  }),
})

function shadows(row) {
  for (const item of [...row.children]) {
    if (!item.isGroup) continue
    const { x, y, z } = item.position
    if (y > 0.001) continue
    const scale = item.scale.x
    const width = scale === 1 ? 0.11 : scale * (item.userData.plush ? 1.03 : 0.69)
    const depth = Math.min(width, furniture.shelves.d - 2 * Math.abs(z))
    plane(row, shade, width, depth, x, 0.0004, z).rotation.x = -Math.PI / 2
  }
}

export function addShelf(scene, { shelfLight } = {}) {
  const layout = furniture.shelves
  const unit = group(scene, layout.x, layout.bottom, layout.z)
  unit.rotation.y = layout.yaw
  const { left, center, right, roof } = casework(unit, layout)
  roof.name = 'shelfTop'
  leftColumn(left)
  lowerRow(center[0])
  middleRow(center[1])
  upperRow(center[2])
  rightColumn(right)
  topTrio(roof)
  for (const row of [...left, ...center, ...right, roof]) shadows(row)
  shadeShelf(unit, shelfLight)
}
