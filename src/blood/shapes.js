import { DataTexture, LinearFilter, RedFormat } from 'three'
import { createRandom } from '../world/random.js'

const { abs, cos, exp, floor, hypot, max, min, PI, sin } = Math

// The shapes blood takes, each in a square from -1 to 1. A shape is a height:
// blood lies wherever it is over about a third.
const kinds = { splat: 8, drop: 4, pool: 4, boot: 2, shoe: 2, smear: 4 }
const across = 8, side = 128
let n = 0
export const cells = Object.fromEntries(Object.entries(kinds).map(([kind, count]) => [kind, Array.from({ length: count }, () => n++)]))
export const rows = Math.ceil(n / across), columns = across

// Soft round blobs, added up: [x, y, radius, weight].
const heap = blobs => Object.assign((x, y) => {
  let sum = 0
  for (const [bx, by, r, w = 1] of blobs) {
    const d = ((x - bx) ** 2 + (y - by) ** 2) / (r * r)
    if (d < 1) sum += w * (1 - d) ** 2
  }
  return sum
}, { blobs })
const between = (random, a, b) => a + random() * (b - a)

const make = {
  // Thrown down hard: an uneven wet middle, a few streaks, and many small
  // drops stretched out the way they flew, more of them to one side.
  splat(random) {
    const main = random() * 2 * PI, spread = () => (random() + random() - 1) * (random() < 0.6 ? 0.9 : PI)
    const blobs = Array.from({ length: 8 }, () => {
      const a = main + spread(), r = 0.26 * random()
      return [r * cos(a), r * sin(a), between(random, 0.09, 0.27), 0.8]
    })
    const streaks = 4 + floor(random() * 4)
    for (let i = 0; i < streaks; i++) {
      const a = main + spread(), from = between(random, 0.1, 0.24), far = between(random, 0.3, 0.72), thin = between(random, 0.014, 0.04), bend = between(random, -0.16, 0.16)
      for (let r = from; r < far; r += 0.022) {
        const u = (r - from) / (far - from), turn = a + bend * u * u
        blobs.push([r * cos(turn), r * sin(turn), 0.09 * (1 - u) ** 2 + thin * (0.8 + 0.6 * sin(r * 40 + i) ** 2), 0.62])
      }
      blobs.push([far * cos(a + bend), far * sin(a + bend), thin * 1.9, 1])
    }
    for (let i = 0; i < 90; i++) {
      const a = main + spread(), r = 0.24 + 0.72 * random() ** 0.8, size = 0.011 + 0.043 * random() ** 3 * (1.2 - 0.6 * r), long = size * between(random, 0.4, 2.6) * r
      for (const [back, share] of [[0, 1], [0.5, 0.82], [1, 0.6]]) blobs.push([(r - long * back) * cos(a), (r - long * back) * sin(a), size * share * 1.5, 1.05])
    }
    return heap(blobs.filter(([x, y, r]) => max(abs(x), abs(y)) + r < 0.99))
  },
  // One drop, with a small crown, some of them running a little.
  drop(random, i) {
    const blobs = [[0, 0, 0.62, 1.1]], run = i % 2 ? between(random, 0.2, 0.45) : 0
    for (let k = 1; k <= 5; k++) blobs.push([0.02 * k, run * k / 5, 0.5 - 0.06 * k, 0.6 * min(1, run * 4)])
    for (let k = 0; k < 9; k++) {
      const a = random() * 2 * PI, r = between(random, 0.5, 0.82)
      blobs.push([r * cos(a), r * sin(a), between(random, 0.07, 0.17), 0.9])
    }
    return heap(blobs)
  },
  // A pool, full to its edge.
  pool(random) {
    const blobs = [[0, 0, 0.74, 1.2]]
    for (let k = 0; k < 9; k++) {
      const a = k / 9 * 2 * PI + random() * 0.5, r = between(random, 0.26, 0.52)
      blobs.push([r * cos(a), r * sin(a), between(random, 0.26, 0.46), 0.9])
    }
    return heap(blobs)
  },
  // The sole of his boot, treads and all.
  boot(random, i) {
    const s = i ? 1 : -1
    const pad = (x, y, cx, cy, rx, ry) => 1 - hypot((x - cx) / rx, (y - cy) / ry) ** 3
    const wear = heap(Array.from({ length: 12 }, () => [between(random, -0.4, 0.4), between(random, -0.9, 0.9), between(random, 0.12, 0.3), -0.55]))
    return (x, y) => {
      const u = x - s * 0.05 * cos(y * 1.6)
      const sole = max(pad(u, y, s * 0.02, 0.36, 0.38, 0.6), pad(u, y, 0, -0.64, 0.31, 0.33))
      if (sole <= 0) return 0
      const tread = 0.5 + 0.5 * cos((y + 0.18 * abs(u) * (y > 0 ? 1 : -1)) * 2 * PI * 5.5)
      return max(0, min(0.8, sole * 3) * (0.18 + 0.82 * min(1, tread * 1.7)) + wear(x, y))
    }
  },
  // The clown's: long, narrow in the middle, with a round toe.
  shoe(random, i) {
    const s = i ? 1 : -1
    const pad = (x, y, cx, cy, rx, ry) => 1 - hypot((x - cx) / rx, (y - cy) / ry) ** 3
    const wear = heap(Array.from({ length: 14 }, () => [between(random, -0.5, 0.5), between(random, -0.9, 0.9), between(random, 0.1, 0.32), -0.6]))
    return (x, y) => {
      const sole = max(pad(x, y, s * 0.03, 0.44, 0.46, 0.5), pad(x, y, 0, 0, 0.2, 0.6), pad(x, y, 0, -0.68, 0.27, 0.28))
      return sole <= 0 ? 0 : max(0, min(0.9, sole * 3) + wear(x, y))
    }
  },
  // Dragged along.
  smear(random) {
    const blobs = []
    for (let k = 0; k < 9; k++) {
      const x = between(random, -0.5, 0.5), from = between(random, -0.85, -0.3), to = between(random, 0.1, 0.9), wide = between(random, 0.07, 0.2)
      for (let t = 0; t <= 14; t++) {
        const u = t / 14
        blobs.push([x + 0.05 * sin(u * 5 + k), from + (to - from) * u, wide * (1 - 0.6 * u), 0.62 * exp(-1.1 * u)])
      }
    }
    return heap(blobs.filter(([x, y, r]) => max(abs(x), abs(y)) + r < 0.99))
  },
}

let texture = null, making = null
export const shapeSize = [across * side, rows * side]
// All of them in one picture, drawn once, a few at a time.
export async function drawShapes(pause = async () => {}) {
  const [width] = shapeSize, data = new Uint8Array(width * shapeSize[1]), random = createRandom(7741)
  for (const [kind, all] of Object.entries(cells)) for (const [i, cell] of all.entries()) {
    const shape = make[kind](random, i), left = cell % across * side, top = floor(cell / across) * side
    const sum = new Float32Array(side * side), at = v => (v + 1) / 2 * side - 0.5
    const put = (from, to, add) => { for (let k = from; k <= to; k++) add(k, (k + 0.5) / side * 2 - 1) }
    const inside = (v, r) => [max(1, Math.ceil(at(v - r))), min(side - 2, floor(at(v + r)))]
    // Blob by blob where it can be, which is much quicker.
    if (shape.blobs) for (const [bx, by, r, w = 1] of shape.blobs) put(...inside(by, r), (j, y) => put(...inside(bx, r), (k, x) => {
      const d = ((x - bx) ** 2 + (y - by) ** 2) / (r * r)
      if (d < 1) sum[j * side + k] += w * (1 - d) ** 2
    }))
    else put(1, side - 2, (j, y) => put(1, side - 2, (k, x) => { sum[j * side + k] = shape(x, y) }))
    for (let j = 0; j < side; j++) for (let k = 0; k < side; k++) data[(top + j) * width + left + k] = 255 * min(1, max(0, sum[j * side + k]))
    await pause()
  }
  return data
}
export async function shapesTexture(pause) {
  making ??= drawShapes(pause).then(data => {
    texture = new DataTexture(data, ...shapeSize, RedFormat)
    texture.magFilter = texture.minFilter = LinearFilter
    texture.needsUpdate = true
    return texture
  })
  return making
}
