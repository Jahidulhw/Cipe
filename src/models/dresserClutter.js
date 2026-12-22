import { DoubleSide } from 'three'
import { furniture } from '../config.js'
import { black, block, cylinder, group, metal, noise, oval, paint, plane, printed, sheet, wire } from './kit.js'
import { dresserToys } from './dresserToys.js'

const ivory = '#f6ebd5'
const ink = '#212030'

// Stack hardbacks with separate boards, endpapers, and slightly uneven leaves.
function journal(parent, x, y, z, yaw, w, h, d, cover) {
  const book = group(parent, x, y, z)
  book.rotation.y = yaw
  for (const dy of [0.001, h - 0.001]) block(book, cover, 0, dy, 0, w, 0.002, d, 0.0008)
  block(book, cover, -w / 2 + 0.002, h / 2, 0, 0.004, h, d, 0.002)
  const section = (h - 0.004) / 4
  for (let i = 0; i < 4; i++) {
    block(book, i % 2 ? '#e1cba9' : ivory, 0, 0.002 + section * (i + 0.5), 0,
      w - 0.006 + (i % 3) * 0.001, section, d - 0.004 - (i % 2) * 0.001)
  }
  return book
}

function coverArt(ctx, w, h) {
  ctx.fillStyle = '#282533'
  ctx.fillRect(0, 0, w, h)
  ctx.fillStyle = '#bd4541'
  ctx.fillRect(0, 0, w, 68)
  ctx.fillRect(0, h - 66, w, 66)
  ctx.beginPath()
  ctx.arc(197, 210, 93, 0, 2 * Math.PI)
  ctx.fill()
  for (let j = 0; j < 4; j++) {
    ctx.fillStyle = ['#e9b785', '#bc6954', '#763e46', '#282533'][j]
    ctx.beginPath()
    ctx.moveTo(0, h)
    for (let x = 0; x <= w; x++) {
      ctx.lineTo(x, 248 + j * 40 + Math.sin(x / 40 + j) * 37 + 12 * Math.sin(x / 16 + j))
    }
    ctx.lineTo(w, h)
    ctx.fill()
  }
  ctx.fillStyle = ivory
  ctx.textAlign = 'center'
  ctx.font = 'bold 51px Georgia'
  ctx.fillText('NIGHT TRAIN', w / 2, 486)
  ctx.font = 'bold 18px Arial'
  ctx.fillText('T H E   L A S T   C R O S S I N G', w / 2, 541)
  ctx.fillText('V O L .   0 3', w / 2, 41)
}

// The high, dark box and overhanging pile on the left of the glass.
function bookStack(top) {
  const { x, z, yaw } = furniture.dresser.books
  const box = group(top, x, 0, z)
  box.name = 'receiver and books'
  box.rotation.y = yaw
  block(box, black, 0, 0.111, 0, 0.299, 0.214, 0.249, 0.008)
  block(box, '#2c2c33', 0, 0.112, 0.123, 0.288, 0.2, 0.008, 0.005)
  for (const s of [-1, 1]) {
    for (const t of [-1, 1]) cylinder(box, black, s * 0.119, 0.004, t * 0.091, 0.014, 0.008)
    for (let i = 0; i < 15; i++) {
      block(box, '#101015', s * 0.1497, 0.063 + i * 0.006, -0.019, 0.001, 0.003, 0.121)
    }
  }
  block(box, '#14151c', 0, 0.14, 0.128, 0.262, 0.104, 0.003, 0.001)
  block(box, '#3a3942', -0.028, 0.114, 0.13, 0.178, 0.003, 0.001)
  for (let i = 0; i < 8; i++) block(box, '#56555d', -0.107 + i * 0.016, 0.06, 0.13, 0.011, 0.006, 0.007, 0.002)
  for (const [z, r, mat] of [[0.13, 0.029, black], [0.139, 0.023, metal], [0.143, 0.022, '#48454c']]) {
    cylinder(box, mat, 0.096, 0.059, z, r, 0.008, r, 36).rotation.x = Math.PI / 2
  }
  block(box, ivory, 0.092, 0.074, 0.1473, 0.001, 0.008, 0.001).rotation.z = 0.31
  journal(box, 0.005, 0.218, 0.016, 0.108, 0.318, 0.029, 0.289, '#624234')
  journal(box, -0.009, 0.247, 0.02, -0.055, 0.307, 0.012, 0.274, '#b8ab92')
  journal(box, 0.018, 0.259, 0.025, 0.039, 0.292, 0.024, 0.278, '#ddcba8')
  const novel = journal(box, -0.012, 0.283, 0.015, -0.126, 0.187, 0.027, 0.251, '#a8333b')
  plane(novel, paint('#fff', { map: printed(512, 688, coverArt) }), 0.186, 0.25, 0, 0.0273, 0).rotation.x = -Math.PI / 2
  // Leaning sketchbooks wedged behind the drink.
  const row = group(top, -0.432, 0, -0.031)
  row.rotation.y = 0.094
  for (const [i, color] of ['#574034', '#d1aa70', '#677881', '#173340', '#963e39'].entries()) {
    const h = [0.232, 0.242, 0.207, 0.251, 0.177][i]
    const book = journal(row, -i * 0.037, h / 2, i * 0.007, 0, h, 0.031, 0.168, color)
    book.rotation.z = 1.49
    block(book, color, 0, 0.015, 0.085, h, 0.031, 0.005, 0.002)
    for (const u of [0.027, 0.032, h - 0.023]) block(book, ivory, u - h / 2, 0.015, 0.088, 0.002, 0.027, 0.001)
  }
}

function stationery(ctx, w, h) {
  const rand = noise(57)
  ctx.fillStyle = '#faf4e8'
  ctx.fillRect(0, 0, w, h)
  ctx.fillStyle = '#334157'
  ctx.fillRect(40, 39, w - 80, 136)
  ctx.fillStyle = '#e0ae67'
  ctx.fillRect(52, 51, w - 104, 4)
  ctx.fillRect(52, 159, w - 104, 4)
  ctx.fillStyle = '#eee5d0'
  ctx.font = 'bold 32px Georgia'
  ctx.fillText('CONCERT SERIES', 84, 105)
  ctx.font = '17px Arial'
  ctx.fillText('S A T U R D A Y     /     1 9 : 3 0', 99, 138)
  ctx.fillStyle = '#787376'
  for (let i = 0; i < 23; i++) {
    if (i % 6 === 0) continue
    ctx.fillRect(45, 192 + 15 * i, 216 + 153 * rand(), 4)
  }
}

function papers(top) {
  const pile = group(top, 0.273, 0, 0.045)
  pile.name = 'letters and notebooks'
  pile.rotation.y = -0.39
  journal(pile, 0, 0, 0, -0.08, 0.205, 0.022, 0.26, '#344251')
  journal(pile, 0.007, 0.022, -0.006, 0.115, 0.197, 0.017, 0.237, '#a25e3f')
  const notice = paint('#fff', { map: printed(480, 576, stationery), side: DoubleSide })
  const paper = paint('#fffdf3', { side: DoubleSide })
  // The top leaves curl up against the toys behind them.
  for (let i = 0; i < 10; i++) {
    const page = group(pile, 0.005 * Math.sin(i * 5), 0.041 + i * 0.0009, 0.0007 * i)
    page.rotation.y = -0.12 + 0.019 * i
    sheet(page, i === 9 ? notice : paper, 9, 18, (u, v) => [
      (u - 0.5) * 0.184,
      (0.081 + 0.006 * i) * v ** 2.7 + 0.048 * v ** 5 * (1 - u) ** 3 + 0.001 * Math.sin(u * 7),
      0.115 - v * (0.233 - 0.003 * i),
    ])
  }
  for (const [i, color] of ['#e8a744', ink].entries()) {
    const pen = group(pile, i * 0.009, 0.055 + i * 0.004, 0.094 - i * 0.024)
    pen.rotation.y = -0.1 + i * 0.22
    pen.rotation.z = Math.PI / 2
    cylinder(pen, color, 0, 0, 0, 0.0044, 0.132, 0.0044, 10)
    cylinder(pen, metal, 0, 0.071, 0, 0.0044, 0.01, 0.0005)
    cylinder(pen, metal, 0, -0.054, 0, 0.0048, 0.006)
  }
  // Folded sheets poking out from behind the centre plush.
  for (let i = 0; i < 4; i++) {
    const letter = group(top, 0.168 + i * 0.01, 0, -0.092 + i * 0.006)
    letter.rotation.set(-0.23 + i * 0.04, 0.06 * i, 0.12 - i * 0.072)
    sheet(letter, paper, 10, 12, (u, v) => [
      (u - 0.5) * 0.187, v * (0.23 - i * 0.012), 0.023 * Math.sin(u * 3.14) + 0.028 * v ** 7,
    ])
  }
  const pad = group(top, 0.482, 0, 0.159)
  pad.rotation.y = 0.17
  journal(pad, 0, 0, 0, -0.14, 0.149, 0.015, 0.091, '#783441')
  for (let i = 0; i < 4; i++) {
    const stub = group(pad, i * 0.006, 0.0156 + i * 0.0009, 0.002)
    stub.rotation.y = 0.155 * i
    block(stub, i % 2 ? ivory : '#facabc', 0, 0, 0, 0.117, 0.0008, 0.055)
    block(stub, '#af4b3c', -0.04, 0.0005, 0, 0.012, 0.0002, 0.053)
    for (let j = 0; j < 4; j++) block(stub, ink, 0.002, 0.0005, j*0.007-0.011, 0.05-j*0.005, 0.0002, 0.002)
  }
}

export function dresserClutter(top) {
  bookStack(top)
  papers(top)
  dresserToys(top)
  const cord = group(top, -0.265, 0, 0.17)
  cord.rotation.y = 0.08
  for (let i = 0; i < 3; i++) {
    wire(cord, black, 0.002, Array.from({ length: 25 }, (_, j) => {
      const a = j * Math.PI / 12
      return [Math.sin(a) * (0.052 + i * 0.004), 0.002 + 0.0036 * i, Math.cos(a) * 0.029]
    }), 32)
  }
  block(cord, black, 0.071, 0.005, 0, 0.037, 0.01, 0.015, 0.003)
  block(cord, metal, 0.095, 0.005, 0, 0.014, 0.006, 0.012)
}
