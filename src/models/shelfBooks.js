import { block, paint, printed, sheet } from './kit.js'
import { contact } from './finishes.js'

// From left to right, in millimetres. Both rows share one print atlas.
const death = (number, color, width, height) => ({ title: 'Death Note', number, color, width, height })
const saw = (number, color, width, height) => ({ title: 'Chainsaw Man', number, color, width, height })
const bottom = [
  ...Array.from({ length: 8 }, (_, i) => saw(i + 1, ['#fffef8', '#fef8ed', '#fffcf1'][i % 3], 22.8, 190)),
  death(1, '#15151b', 44, 191),
  death(2, '#151519', 44, 191),
  death(3, '#15151b', 44, 191),
  saw(18, '#fffced', 16, 194),
]
const upper = [
  death(4, '#462832', 24, 188),
  death(5, '#63403e', 24, 182),
  death(6, '#402631', 24, 185),
  death(7, '#4a3036', 24, 188),
  saw(9, '#f6ebd9', 21, 169),
  saw(10, '#1a181e', 25, 171),
  saw(11, '#1c1b20', 25, 171),
  saw(12, '#1a191e', 25, 171),
  saw(13, '#392725', 25, 183),
  saw(14, '#201e22', 23, 193),
  saw(15, '#902739', 36, 195),
  saw(16, '#fff3dd', 28, 190),
  saw(17, '#fff9ed', 28, 191),
]
const library = [...bottom, ...upper]

function ellipse(ctx, color, x, y, w, h, angle = 0) {
  ctx.fillStyle = color
  ctx.beginPath()
  ctx.ellipse(x, y, w, h, angle, 0, 2 * Math.PI)
  ctx.fill()
}

function skull(ctx, paper, ink) {
  const bone = ctx.createLinearGradient(23, 0, 105, 0)
  bone.addColorStop(0, '#a49887')
  bone.addColorStop(0.47, ink)
  bone.addColorStop(0.78, '#ede6d8')
  bone.addColorStop(1, '#8f847a')
  ellipse(ctx, bone, 64, 623, 37, 55)
  ellipse(ctx, bone, 64, 656, 29, 39)
  for (const s of [-1, 1]) {
    ellipse(ctx, bone, 64 + s * 25, 644, 10, 13)
    ellipse(ctx, paper, 64 + s * 17, 631, 12, 15, s * 0.41)
    ellipse(ctx, paper, 64 + s * 4, 651, 3, 9, s * 0.31)
    ellipse(ctx, '#968677', 64 + s * 26, 661, 5, 9, -s * 0.36)
    ctx.fillStyle = paper
    for (let k = 0; k < 3; k++) ctx.fillRect(63 + s * (3 + 6 * k), 669 + k, 2, 16 - k)
  }
  ctx.fillRect(44, 677, 40, 2)
}

function vertical(ctx, text, font, x, y, length) {
  ctx.save()
  ctx.translate(x, y)
  ctx.rotate(Math.PI / 2)
  ctx.font = font
  ctx.fillText(text, 0, 0, length)
  ctx.restore()
}

function deathSpine(ctx, { color, number }) {
  const ink = '#fff9ec'
  ctx.fillStyle = ink
  ctx.font = 'bold 26px Georgia, serif'
  ctx.fillText('✧', 64, 34)
  // Independently inked letters on a slightly uneven baseline.
  ctx.save()
  ctx.translate(64, 64)
  ctx.rotate(Math.PI / 2)
  ctx.scale(0.71, 1)
  ctx.font = 'bold 56px "Times New Roman", serif'
  for (const [i, letter] of [...'DEATH NOTE'].entries()) {
    ctx.save()
    ctx.translate(i * 41 + 21, 18 + Math.sin(i * 2) * 3)
    ctx.rotate(0.065 * Math.cos(i * 13))
    ctx.fillText(letter, 0, 0, 43)
    if (letter === 'T') ctx.fillRect(-2, -53, 3, 86)
    ctx.restore()
  }
  ctx.restore()
  ctx.fillStyle = '#c6b9a7'
  ctx.fillRect(38, 372, 52, 2)
  ctx.font = 'bold 36px serif'
  ctx.fillText(String(number).padStart(2, '0'), 64, 415)
  ctx.fillStyle = ink
  vertical(ctx, 'TSUGUMI OHBA', 'bold 17px serif', 72, 491, 126)
  vertical(ctx, 'TAKESHI OBATA', 'bold 17px serif', 49, 491, 126)
  skull(ctx, color, ink)
  ctx.fillStyle = '#dbcebc'
  ctx.font = '14px serif'
  ctx.fillText('D E A T H   N O T E', 64, 740, 88)
}

// Hand-drawn ink and halftone panels at the foot of the lighter volumes.
function cameo(ctx, number) {
  const hair = ['#df9a3f', '#b43a34', '#262344', '#dc7274', '#182e40', '#b3b1b4', '#43225c', '#c4905e'][number % 8]
  const tone = ['#af4838', '#397769', '#dda539', '#bc365b', '#9372ad', '#4996ab', '#ac4649', '#597ba6'][number % 8]
  const ink = '#201c26'
  ctx.save()
  ctx.beginPath()
  ctx.rect(3, 579, 122, 157)
  ctx.clip()
  ctx.fillStyle = tone
  ctx.fillRect(0, 570, 128, 180)
  ctx.fillStyle = '#fcf0dc75'
  for (let x = 0; x < 128; x += 7) for (let y = 573; y < 739; y += 7) ctx.fillRect(x, y, 3, 3)
  ctx.translate(64, 649 + 10 * Math.sin(number))
  const zoom = 0.98 + 0.17 * ((number + 1) % 3)
  ctx.scale(zoom, zoom)
  ctx.rotate(0.28 * Math.cos(number * 4))
  if (number % 2) ctx.scale(-1, 1)
  const fill = (color, path) => {
    ctx.fillStyle = color
    ctx.strokeStyle = ink
    ctx.lineWidth = 2
    const part = new Path2D(path)
    ctx.fill(part)
    ctx.stroke(part)
  }
  const style = number % 5
  const dye = ctx.createLinearGradient(0, -51, -12, 31)
  dye.addColorStop(0, hair)
  dye.addColorStop(1, ink)
  ellipse(ctx, dye, 5, -5, 55, style === 3 ? 107 : 64)
  fill('#ffcfad', 'M-42 -34 L39 -40 L43 18 L18 36 L18 74 L-24 74 L-13 41 L-38 28 L-51 -3 Z')
  fill('#c47d63', 'M-17 39 L18 26 L13 42 L-12 53 Z')
  fill('#fff6e2', 'M-78 105 L-68 66 L-20 43 L-9 64 L25 38 L73 64 L90 115Z')
  fill(ink, 'M-25 61 L0 61 L-6 74 L1 114 L-29 111 L-16 74 Z')
  if (number % 3 !== 0) fill(ink, 'M-68 64 L-24 43 L-9 103 L33 40 L82 68 L84 112 L-72 112 Z')
  const fringe = [
    'M-58 -69 L-8 -80 L51 -67 L68 27 L43 11 L41 57 L17 -21 L4 -7 L-8 -38 L-21 -12 L-43 -25 L-57 20 Z',
    'M-63 -61 L-11 -85 L53 -70 L69 -9 L46 -18 L58 28 L36 13 L18 -25 L11 -3 L-14 -36 L-22 -12 L-30 -27 L-60 -6 Z',
    'M-70 -70 L41 -91 Q79 -30 41 34 L35 12 L11 7 L24 4 Q-5 -8 -21 -39 Q-29 -18 -65 -5 L-46 -31 L-64 -26Z',
    'M-59 -75 L48 -80 Q57 -24 47 68 L27 -17 L-4 -23 L-2 -37 L-11 -21 L-38 -19 L-40 -34 L-45 -23 L-51 58 Q-67 10 -59 -75Z',
    'M-67 -69 L-8 -78 L69 -49 L54 37 L22 0 L38 3 L-6 -28 L-28 -3 L-25 -15 L-57 4 L-48 -22 L-71 -16 Z',
  ]
  fill(dye, fringe[style])
  for (let i = 0; i < 8; i++) {
    const x = -51 + i * 14
    ctx.fillStyle = '#fff4d628'
    ctx.fillRect(x, -47 + Math.cos(i * 0.85) * 4, 10, 5 + (i % 3) * 2)
  }
  for (const x of [-33, 3]) {
    ellipse(ctx, '#fffbee', x, -4, 11, 6)
    ellipse(ctx, ink, x - 2, -3, 5, 6)
    ctx.fillStyle = ink
    ctx.fillRect(x - 11, -11, 23, 3)
    ctx.fillStyle = '#fff'
    ctx.fillRect(x - 4, -6, 3, 3)
  }
  fill('#d58368', 'M-18 4 L-22 9 L-17 10 Z')
  if (style === 4) fill(ink, 'M-17 -11 L30 -16 L26 2 L3 9 L-10 1 Z')
  fill('#963937', number % 2 ? 'M-29 21 L-8 18 L-18 25 Z' : 'M-27 20 L-18 18 L-10 20 Z')
  ctx.restore()
}

function chainsawSpine(ctx, { number }) {
  const dark = number >= 10 && number <= 15
  const ink = dark ? '#fffdf0' : number >= 16 ? '#a41b27' : '#161620'
  ctx.fillStyle = ink
  ctx.font = 'bold 26px sans-serif'
  ctx.fillText('◆', 64, 41)
  ctx.save()
  ctx.translate(64, 247)
  ctx.rotate(Math.PI / 2)
  ctx.font = 'italic 900 83px Impact, "Arial Black", sans-serif'
  ctx.letterSpacing = '3px'
  ctx.fillText('CHAINSAW MAN', 0, 30, 378)
  ctx.restore()
  if (dark) {
    ctx.fillStyle = '#fff9eb'
    ctx.fillRect(0, 486, 128, 282)
  }
  ctx.fillStyle = dark ? '#366d42' : '#b62826'
  ctx.fillRect(24, 454, 80, 59)
  ctx.fillStyle = '#fff8df'
  ctx.font = 'italic bold 53px sans-serif'
  ctx.fillText(number, 63, 503, 70)
  ctx.fillStyle = '#241a1c'
  ctx.font = 'bold 23px sans-serif'
  ctx.fillText('TATSUKI', 64, 540, 108)
  ctx.fillText('FUJIMOTO', 64, 565, 108)
  cameo(ctx, number)
}

const spines = paint('#fff', {
  map: printed(library.length * 128, 768, (ctx) => {
    for (const [i, book] of library.entries()) {
      ctx.save()
      ctx.translate(128 * i, 0)
      ctx.fillStyle = book.color
      ctx.fillRect(0, 0, 128, 768)
      ctx.textAlign = 'center'
      if (book.title === 'Death Note') deathSpine(ctx, book)
      else chainsawSpine(ctx, book)
      const shadow = ctx.createLinearGradient(0, 0, 128, 0)
      shadow.addColorStop(0, '#140d1d7a')
      shadow.addColorStop(0.16, '#fff2e012')
      shadow.addColorStop(0.79, '#fff2e000')
      shadow.addColorStop(1, '#140d1d85')
      ctx.fillStyle = shadow
      ctx.fillRect(0, 0, 128, 768)
      ctx.restore()
    }
  }),
  roughness: 0.46,
})

function books(row, volumes) {
  let edge = -0.168
  for (const book of volumes) {
    const i = library.indexOf(book)
    const w = book.width / 1000,
      h = book.height / 1000
    const z = 0.105 + 0.006 * Math.sin(i * 5)
    const x = edge + w / 2
    block(row, book.color, x, h / 2, z - 0.069, w - 0.0007, h, 0.138, 0.0015)
    block(row, '#ede0c8', x, h - 0.001, z - 0.075, w - 0.004, 0.003, 0.125)
    // Bow the binding slightly, with a shallow crease on each edge.
    const spine = sheet(row, spines, 10, 5, (u, v) => [
      x + (u - 0.5) * (w - 0.001),
      0.0005 + (h - 0.001) * v,
      z + 0.00025 + 0.00145 * Math.sin(u * Math.PI),
    ])
    spine.name = book.title + ' ' + book.number
    const uv = spine.geometry.attributes.uv
    for (let j = 0; j < uv.count; j++) uv.setX(j, (i + 0.01 + 0.98 * uv.getX(j)) / library.length)
    edge += w
  }
  contact(row, 0, 0.0005, 0.024, 0.336, 0.15, 0.45)
}

export function addBooks(lowerRow, upperRow) {
  books(lowerRow, bottom)
  books(upperRow, upper)
}
