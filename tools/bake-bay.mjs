// Generate the tileable cloud bank and water/grass detail maps for Aero Bay.
 // Run with node tools/bake-bay.mjs. All fields use the same fixed seed.
import { deflateSync, crc32 } from 'node:zlib'
import { writeFileSync, mkdirSync } from 'node:fs'
import { createRandom } from '../src/world/random.js'

const rand = createRandom(225)
const dir = new URL('../public/bay/', import.meta.url)
mkdirSync(dir, { recursive: true })
function uint(n) {
  const buf = Buffer.alloc(4)
  buf.writeUInt32BE(n)
  return buf
}
function chunk(type, bytes) {
  const data = Buffer.concat([Buffer.from(type), bytes])
  return Buffer.concat([uint(bytes.length), data, uint(crc32(data))])
}
function png(name, w, h, channels, sample) {
  const rows = Buffer.alloc((w * channels + 1) * h)
  for (let y = 0; y < h; y++) {
    let pos = (h - y - 1) * (w * channels + 1) + 1
    for (let x = 0; x < w; x++) {
      for (const v of sample(x, y)) rows[pos++] = Math.round(255 * clamp(v))
    }
  }
  const header = Buffer.concat([uint(w), uint(h), Buffer.from([8, channels === 3 ? 2 : 0, 0, 0, 0])])
  writeFileSync(new URL(name + '.png', dir), Buffer.concat([Buffer.from('89504e470d0a1a0a', 'hex'),
    chunk('IHDR', header), chunk('IDAT', deflateSync(rows)), chunk('IEND', Buffer.alloc(0))]))
}
const clamp = x => Math.max(0, Math.min(1, x))
const smooth = x => x * x * (3 - 2 * x)
const lerp = (a, b, f) => a + (b - a) * f
const table = Float32Array.from({ length: 1024 ** 2 }, () => rand() - 0.5)
function noise(x, y, mask = 1023) {
  const a = Math.floor(x), b = Math.floor(y)
  const u = smooth(x - a), v = smooth(y - b)
  const i = a & mask, j = (a + 1) & mask
  const r = (b & mask) << 10, s = ((b + 1) & mask) << 10
  return lerp(lerp(table[r+i], table[r+j], u), lerp(table[s+i], table[s+j], u), v)
}
function fbm(x, y, mask) {
  let n = 0, amp = 1
  for (let i = 0; i < 6; i++) {
    n += amp * noise(x, y, mask)
    mask = mask ? Math.min(1023, 2 * mask + 1) : undefined
    x *= 2
    y *= 2
    amp *= 0.56
  }
  return n
}

// A bank of soft overlapping sunlit lobes. Warp the contour at six scales
// after lighting so wisps at the edge retain their silver lining.
const W = 4096, H = 768
const density = new Float32Array(W * H)
function puff(x, y, r, h) {
  for (let j = Math.max(0, Math.floor(y-h)); j < Math.min(H, y+h); j++) {
    for (let i = Math.floor(x-r); i < x+r; i++) {
      const u = (i-x)/r, v = (j-y)/h, d = 1-u*u-v*v
      if (d <= 0) continue
      const idx = j * W + ((i + W) % W)
      const lit = 0.72 + 0.28 * v + 0.18 * u + 0.24 * Math.sqrt(d)
      density[idx] = lerp(density[idx], Math.max(lit, density[idx] * 0.86), smooth(clamp(d * 5)))
    }
  }
}
for (let row = 0; row < 3; row++) {
  for (let k = 0; k < [36, 14, 6][row]; k++) {
    const x = rand() * W, y = [12, 85, 260][row] + rand() * [68, 95, 210][row]
    const scale = rand.range(0.55, 1.25) * [0.65, 1.15, 1.7][row]
    puff(x, y, 190*scale, 30*scale)
    for (let n = 0; n < 26; n++) {
      const dx = rand.range(-150, 150)
      const r = rand.range(19, 60) * (1 - 0.003 * Math.abs(dx))
      puff(x + dx * scale, y + scale * (r * (1 - Math.abs(dx) / 130) * rand.range(0.3, 2)), r * scale, r * scale * 0.92)
    }
  }
}
png('clouds', W, H, 1, (x, y) => {
  const a = fbm(x/64, y/64, 63), b = fbm(x/64, y/64+31, 63)
  const i = (Math.round(x + 32*a) + W) % W, j = Math.round(y + 30*b)
  const d = density[j*W+i] || 0
  return [(d * (0.94 + 0.16*a) + Math.max(0, fbm(x/128, y/24, 31)-0.23) * 0.29) * clamp((H-y)/130)]
})
// R = turbulent noise, G = refracted caustics, B = softened ripples.
png('detail', 512, 512, 3, (x, y) => {
  const u = x/32, v = y/32
  const a = fbm(u, v, 15), b = fbm(u+7, v+3, 15)
  const px = u + 0.29*a, py = v + 0.29*b
  let first = 10, second = 10
  for (let i = Math.floor(px)-1; i <= Math.floor(px)+1; i++) {
    for (let j = Math.floor(py)-1; j <= Math.floor(py)+1; j++) {
      const d = (px-i-0.5-noise(i,j,15)*0.83)**2 + (py-j-0.5-noise(i+6,j+8,15)*0.83)**2
      if (d < first) { second = first; first = d }
      else if (d < second) second = d
    }
  }
  return [0.5 + 0.8*a, Math.exp(-9 * (Math.sqrt(second) - Math.sqrt(first))), 0.5 + 0.7*b]
})
