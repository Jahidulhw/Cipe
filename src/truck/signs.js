import { CanvasTexture } from 'three'
import { createRandom } from '../world/random.js'

// Where each painted board is in the picture they share: left, top, width and
// height in pixels.
export const cells = {
  size: 1024,
  title: [0, 0, 1024, 236],
  menu: [0, 240, 560, 344],
  doorL: [568, 240, 224, 464],
  doorR: [796, 240, 224, 464],
  plate: [0, 592, 256, 104],
}
const cream = '#ded6c0', red = '#93251f', blue = '#2b4b73', yellow = '#c39a2f', dark = '#1c1a22'
const fat = '"Arial Black", Impact, Arial, sans-serif', hand = '"Segoe Print", "Comic Sans MS", cursive'

// Fat letters that bounce, each painted by hand with a thick edge.
function bouncy(c, text, x, y, size, { width, tones, edge = dark, wobble = 0.05, random }) {
  c.save()
  c.font = `900 ${size}px ${fat}`
  c.textAlign = 'center'
  c.textBaseline = 'middle'
  c.lineJoin = 'round'
  const letters = [...text], wide = letters.map(l => c.measureText(l).width + size * 0.02)
  const total = wide.reduce((a, b) => a + b, 0), squeeze = Math.min(1, width / total)
  let at = x - total * squeeze / 2
  letters.forEach((letter, i) => {
    c.save()
    c.translate(at + wide[i] * squeeze / 2, y + size * wobble * Math.sin(i * 1.9) * 1.3)
    c.rotate((random() - 0.5) * wobble * 2.2)
    c.scale(squeeze * 1.02, 1 + 0.12 * Math.cos(i * 2.3))
    c.lineWidth = size * 0.2
    c.strokeStyle = edge
    c.strokeText(letter, size * 0.03, size * 0.05)
    c.fillStyle = tones[i % tones.length]
    c.fillText(letter, 0, 0)
    c.restore()
    at += wide[i] * squeeze
  })
  c.restore()
}

// The ices on the menu, about 60 pixels high.
const ices = {
  balloon(c) {
    c.fillStyle = '#b8a27a'
    c.fillRect(-4, 14, 8, 34)
    disc(c, '#a81f1c', 0, -4, 22)
    disc(c, '#e88d7d', -8, -12, 5)
  },
  nose(c) {
    shape(c, '#b98a4b', [[-15, 6], [15, 6], [0, 46]])
    disc(c, cream, 0, -6, 19)
    disc(c, '#a81f1c', 0, -4, 7)
  },
  tooth(c) {
    c.fillStyle = '#b8a27a'
    c.fillRect(-4, 14, 8, 34)
    c.fillStyle = '#e6dcc0'
    c.beginPath()
    c.moveTo(-17, -24)
    for (const curve of [[0, -14, 17, -24], [22, 2, 11, 22], [5, 4, 0, 4], [-5, 4, -11, 22], [-22, 2, -17, -24]]) c.quadraticCurveTo(...curve)
    c.fill()
  },
  scoop(c) {
    shape(c, '#b98a4b', [[-15, 8], [15, 8], [0, 46]])
    for (const [y, r, tone] of [[-2, 17, '#7fa2bd'], [-20, 14, '#cda03a'], [-34, 10, cream]]) disc(c, tone, 0, y, r)
  },
  flower(c) {
    c.strokeStyle = '#6f9a72'
    c.lineWidth = 4
    c.beginPath()
    c.moveTo(0, 0)
    c.quadraticCurveTo(5, 24, 0, 46)
    c.stroke()
    c.fillStyle = '#8fd8e6'
    for (let i = 0; i < 6; i++) {
      const a = i * Math.PI / 3
      c.beginPath()
      c.ellipse(15 * Math.cos(a), -8 + 15 * Math.sin(a), 11, 7, a, 0, 7)
      c.fill()
    }
    disc(c, '#f7f3cf', 0, -8, 7)
  },
}
function disc(c, tone, x, y, r) {
  c.fillStyle = tone
  c.beginPath()
  c.arc(x, y, r, 0, 7)
  c.fill()
}
function shape(c, tone, points) {
  c.fillStyle = tone
  c.beginPath()
  for (const p of points) c.lineTo(...p)
  c.fill()
}

// A small hand, pressed there with something wet.
function palm(c, x, y, size, turn, random) {
  c.save()
  c.translate(x, y)
  c.rotate(turn)
  c.fillStyle = '#4a1210'
  c.globalAlpha = 0.86
  const blot = (...where) => {
    c.beginPath()
    c.ellipse(...where, 0, 7)
    c.fill()
  }
  blot(0, 0, size * 0.5, size * 0.56, 0)
  for (let i = 0; i < 4; i++) blot((i - 1.5) * size * 0.29, -size * (0.86 + 0.1 * Math.sin(i * 1.3 + 0.6)), size * 0.13, size * 0.36, (i - 1.5) * 0.14)
  blot(size * 0.66, -size * 0.12, size * 0.13, size * 0.32, 0.9)
  // It ran before it dried.
  for (let i = 0; i < 3; i++) c.fillRect((random() - 0.5) * size * 0.7, 0, size * 0.09, size * (0.8 + random() * 1.5))
  c.restore()
}

// Every board on the truck, painted by hand once.
export function signs() {
  const canvas = document.createElement('canvas'), random = createRandom(6121)
  canvas.width = canvas.height = cells.size
  const c = canvas.getContext('2d')
  function board(cell, draw) {
    const [x, y, w, h] = cells[cell]
    c.save()
    c.beginPath()
    c.rect(x, y, w, h)
    c.clip()
    c.translate(x, y)
    draw(w, h)
    c.restore()
  }
  function edge(tone, width, inset, w, h) {
    c.strokeStyle = tone
    c.lineWidth = width
    c.strokeRect(inset, inset, w - 2 * inset, h - 2 * inset)
  }

  board('title', (w, h) => {
    c.fillStyle = blue
    c.fillRect(0, 0, w, h)
    // Rays, like on a circus poster.
    for (let i = 0; i < 40; i += 2) shape(c, '#35598a', [[w / 2, h / 2], ...[0, 1].map(k => [w / 2 + 700 * Math.cos((i + k) * Math.PI / 20), h / 2 + 700 * Math.sin((i + k) * Math.PI / 20)])])
    edge(yellow, 10, 14, w, h)
    bouncy(c, 'WIND-UP ICES', w / 2, h / 2 + 2, 128, { width: w - 90, tones: [cream, '#d9ab33'], edge: '#5d1512', random })
  })
  board('menu', (w, h) => {
    c.fillStyle = '#22303f'
    c.fillRect(0, 0, w, h)
    edge(red, 12, 6, w, h)
    edge(cream, 2, 18, w, h)
    const rows = [['balloon', 'LOST BALLOON', '.50'], ['nose', 'COLD NOSE', '.75'], ['tooth', 'LOOSE TOOTH', '.40'], ['scoop', 'LAST SCOOP', '1.00'], ['flower', 'FOR YOU', 'free']]
    c.font = `bold 34px ${hand}`
    c.textBaseline = 'middle'
    rows.forEach(([picture, name, price], i) => {
      const y = 48 + i * 62, last = i === rows.length - 1
      c.save()
      c.translate(62, y - 4)
      c.scale(0.62, 0.62)
      ices[picture](c)
      c.restore()
      c.textAlign = 'left'
      c.fillStyle = last ? '#9fdbe6' : cream
      c.fillText(name, 108, y, 290)
      c.textAlign = 'right'
      c.fillStyle = last ? '#9fdbe6' : '#e0b74a'
      c.fillText(price, w - 36, y, 90)
    })
  })
  const doors = {
    doorL: { words: ['MIND', 'LITTLE'], hands: [[188, 372, 21, 0.3], [150, 418, 16, -0.4], [200, 196, 17, 0.7]] },
    doorR: { words: ['THE', 'ONES'], hands: [[36, 340, 19, -0.35], [74, 404, 22, 0.2], [30, 214, 15, -0.8], [120, 438, 13, 0.5]] },
  }
  for (const [cell, { words, hands }] of Object.entries(doors)) board(cell, (w, h) => {
    c.fillStyle = cream
    c.fillRect(0, 0, w, h)
    // Stripes along the bottom, like his trousers.
    for (let i = -1; i < 9; i++) shape(c, i % 2 ? yellow : blue, [[i * 28, h], [i * 28 + 28, h], [i * 28 + 46, h - 92], [i * 28 + 18, h - 92]])
    c.fillStyle = red
    c.fillRect(0, h - 98, w, 9)
    words.forEach((word, i) => bouncy(c, word, w / 2, 224 + i * 74, 62, { width: w - 30, tones: [red, blue], edge: '#f1ead6', wobble: 0.04, random }))
    for (const [x, y, size, turn] of hands) palm(c, x, y, size, turn, random)
  })
  board('plate', (w, h) => {
    c.fillStyle = '#cfa32f'
    c.fillRect(0, 0, w, h)
    edge(dark, 6, 5, w, h)
    c.fillStyle = dark
    c.font = `900 68px ${fat}`
    c.textAlign = 'center'
    c.textBaseline = 'middle'
    c.fillText('4 YOU', w / 2, h / 2 + 4, w - 28)
  })
  const map = new CanvasTexture(canvas)
  map.anisotropy = 8
  return map
}
