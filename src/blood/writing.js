import { CanvasTexture, LinearFilter } from 'three'
import { createRandom } from '../world/random.js'

const { cos, floor, hypot, PI, sin } = Math

// Letters as a finger would draw them: strokes through points, on a grid that
// is one wide and one high.
const letters = {
  H: [[[0.12, 1], [0.1, 0.5], [0.13, 0]], [[0.12, 0.52], [0.5, 0.56], [0.86, 0.5]], [[0.88, 1.02], [0.86, 0.5], [0.9, -0.02]]],
  E: [[[0.84, 0.98], [0.4, 1], [0.14, 0.95], [0.12, 0.5], [0.13, 0.04], [0.45, 0], [0.88, 0.05]], [[0.14, 0.52], [0.45, 0.55], [0.72, 0.5]]],
  S: [[[0.84, 0.86], [0.6, 1.02], [0.3, 0.98], [0.14, 0.78], [0.3, 0.58], [0.64, 0.46], [0.84, 0.26], [0.68, 0.04], [0.36, -0.02], [0.1, 0.16]]],
  Y: [[[0.08, 1.02], [0.28, 0.74], [0.5, 0.5]], [[0.92, 1], [0.7, 0.72], [0.5, 0.5], [0.44, 0.2], [0.46, -0.04]]],
  O: [[[0.56, 1], [0.26, 0.94], [0.1, 0.62], [0.12, 0.26], [0.38, 0], [0.7, 0.04], [0.9, 0.34], [0.86, 0.74], [0.6, 0.99], [0.44, 0.97]]],
  U: [[[0.12, 1], [0.1, 0.5], [0.18, 0.12], [0.46, -0.02], [0.76, 0.1], [0.88, 0.46], [0.88, 1.02]]],
}

// Words smeared on a wall by hand. Red is how much there is, green when it is
// written, from 0 to 1, times red, and blue how thick it lies.
export function writingTexture(text, { width = 1536, height = 332, low = false } = {}) {
  const scale = low ? 0.5 : 1, canvas = document.createElement('canvas'), random = createRandom(66)
  canvas.width = width * scale
  canvas.height = height * scale
  const ctx = canvas.getContext('2d')
  ctx.scale(scale, scale)
  ctx.fillStyle = '#000'
  ctx.fillRect(0, 0, width, height)
  ctx.globalCompositeOperation = 'lighten'
  ctx.lineCap = ctx.lineJoin = 'round'
  const tall = height * 0.5, wide = tall * 0.72, gap = tall * 0.24, space = tall * 0.52
  const long = [...text].reduce((sum, c) => sum + (c === ' ' ? space : wide + gap), -gap)
  let x = (width - long) / 2, order = 0
  const count = [...text].filter(c => c !== ' ').length
  const paint = (amount, thick) => {
    const at = (order + 0.02) / count
    return `rgb(${floor(255 * amount)},${floor(255 * amount * at)},${floor(255 * thick)})`
  }
  const dot = (px, py, r, thick) => {
    ctx.fillStyle = paint(1, thick)
    ctx.beginPath()
    ctx.arc(px, py, r, 0, 2 * PI)
    ctx.fill()
  }
  // It runs down from where there is too much of it.
  const drip = (px, py, long) => {
    const wide = 2 + 3.4 * random()
    ctx.strokeStyle = paint(1, 0.6)
    let y = py, at = px
    while (y < py + long) {
      ctx.lineWidth = wide * (1 - 0.5 * (y - py) / long)
      ctx.beginPath()
      ctx.moveTo(at, y)
      at += (random() - 0.5) * 1.6
      y += 7
      ctx.lineTo(at, y)
      ctx.stroke()
    }
    dot(at, y, wide * 0.78, 0.9)
  }
  for (const c of text) {
    if (c === ' ') {
      x += space
      continue
    }
    const tilt = (random() - 0.5) * 0.12, up = (random() - 0.5) * tall * 0.12, size = 0.92 + 0.2 * random()
    const place = ([u, v]) => {
      const a = (u - 0.5) * wide * size, b = (0.5 - v) * tall * size
      return [x + wide / 2 + a * cos(tilt) - b * sin(tilt), height * 0.44 + up + a * sin(tilt) + b * cos(tilt)]
    }
    for (const stroke of letters[c]) {
      const points = stroke.map(place), path = []
      // Fill in between, on a curve.
      for (let i = 0; i < points.length - 1; i++) {
        const [a, b, d, e] = [points[Math.max(0, i - 1)], points[i], points[i + 1], points[Math.min(points.length - 1, i + 2)]]
        for (let k = 0; k < 12; k++) {
          const t = k / 12, s = t * t, q = s * t
          path.push([0, 1].map(n => 0.5 * (2 * b[n] + (d[n] - a[n]) * t + (2 * a[n] - 5 * b[n] + 4 * d[n] - e[n]) * s + (3 * b[n] - a[n] - 3 * d[n] + e[n]) * q)))
        }
      }
      path.push(points.at(-1))
      // Three fingers, side by side, each running dry at its own time.
      const broad = 8.5 + 3 * random()
      for (let f = -2; f <= 2; f++) {
        const dry = 0.72 + 0.5 * random(), skew = 0.75 + 0.5 * random()
        for (let i = 1; i < path.length; i++) {
          const u = i / path.length, [ax, ay] = path[i - 1], [bx, by] = path[i], d = hypot(bx - ax, by - ay) || 1
          const nx = -(by - ay) / d, ny = (bx - ax) / d, off = f * broad * 0.62 * skew
          const left = u < dry ? 1 : Math.max(0.05, 1 - (u - dry) * 2.6 - 0.35 * random())
          ctx.strokeStyle = paint(left * (0.86 + 0.14 * random()), 0.3 + 0.35 * (1 - u) + 0.2 * random())
          ctx.lineWidth = broad * (0.72 + 0.3 * sin(i * 0.9 + f * 2))
          ctx.beginPath()
          ctx.moveTo(ax + nx * off, ay + ny * off)
          ctx.lineTo(bx + nx * off, by + ny * off)
          ctx.stroke()
        }
      }
      const [sx, sy] = path[0]
      dot(sx, sy, broad * 1.35, 0.8)
      for (let i = 0; i < 3; i++) {
        const [px, py] = path[floor(random() ** 1.4 * path.length)]
        drip(px + (random() - 0.5) * broad * 2, py + broad, tall * (0.12 + 0.62 * random() ** 2))
      }
    }
    for (let i = 0; i < 7; i++) dot(x + wide * (random() * 1.5 - 0.25), height * (0.1 + 0.8 * random()), 1 + 3.4 * random() ** 3, 0.5)
    // The last hand slides off the wall.
    order++
    x += wide + gap
  }
  const texture = new CanvasTexture(canvas)
  texture.magFilter = texture.minFilter = LinearFilter
  texture.generateMipmaps = false
  return texture
}
