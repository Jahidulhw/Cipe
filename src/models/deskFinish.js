import { DoubleSide, Float32BufferAttribute, Mesh, TorusGeometry } from 'three'
import { noise, paint, place, printed, sheet } from './kit.js'
import { bakedVisibility, staticParts } from './staticLight.js'

// Store colour and ambient visibility together so parts sharing a finish
// fit in one draw, including the differently dyed fleece.
export function shadeDesk(base, bake) {
  const data = staticParts(base)
  const light = bakedVisibility(data, bake)
  if (!light) {
    console.warn('Desk geometry changed. Regenerate public/light/desk.bin with tools/bake-shelf.py -- desk.')
    return
  }
  const finishes = new Map()
  let offset = 0
  for (const { mesh } of data.parts) {
    const { material, geometry } = mesh
    const { count } = geometry.attributes.position
    if (material.isMeshStandardMaterial) {
      const key = [material.map?.uuid, material.bumpMap?.uuid, material.side,
        material.metalness, material.roughness, material.bumpScale,
        material.emissive.getHex(), material.alphaTest].join('/')
      if (!finishes.has(key)) {
        const finish = material.clone()
        finish.color.setScalar(1)
        finish.vertexColors = true
        finishes.set(key, finish)
      }
      mesh.material = finishes.get(key)
      const rgb = new Float32Array(3 * count)
      for (let i = 0; i < count; i++) {
        const open = light[offset + i] / 255
        const shade = material.name === 'worn laminate'
          ? 0.028 + 1.33 * open ** 2.45
          : 0.102 + 1.11 * open ** 1.4
        rgb[i*3] = material.color.r * shade
        rgb[i*3+1] = material.color.g * shade
        rgb[i*3+2] = material.color.b * shade
      }
      geometry.setAttribute('color', new Float32BufferAttribute(rgb, 3))
    }
    offset += count
  }
}

// A rolled rim or gasket, lying flat by default.
export function rim(parent, material, x, y, z, radius, tube, segments = 32) {
  const ring = new Mesh(new TorusGeometry(radius, tube, 7, segments), material)
  place(parent, ring, x, y, z)
  ring.rotation.x = Math.PI / 2
  return ring
}

export const lacquer = paint('#202127', { roughness: 0.29 })
export const nickel = paint('#e6e7e8', { metalness: 0.72, roughness: 0.24 })
export const plastic = paint('#ede9dd', { roughness: 0.39 })

const nap = printed(256, 256, (ctx, w, h) => {
  const rand = noise(895)
  const data = ctx.createImageData(w, h)
  for (let i = 0; i < data.data.length; i += 4) {
    const shade = 191 + rand() * 64
    data.data.set([shade, shade, shade, 255], i)
  }
  ctx.putImageData(data, 0, 0)
})
export function fleece(color) {
  return paint(color, { map: nap, bumpMap: nap, bumpScale: 0.00035, side: DoubleSide, roughness: 0.96 })
}

// Worn blue paint over sand-coloured board. Abrasion follows the front edge,
// the paths of the wrists and a handful of isolated gouges through the paint.
function scuffs(ctx, w, h, tray) {
  const rand = noise(tray ? 1378 : 721)
  const image = ctx.createImageData(w, h)
  const data = image.data
  const scales = [4, 12, 31, 74, 197, 459]
  const fields = scales.map(size => {
    const columns = Math.ceil(w / size) + 2
    const grid = Float32Array.from({ length: columns * (Math.ceil(h / size) + 2) }, () => rand() - 0.5)
    return (x, y) => {
      x /= size
      y /= size
      const u = x % 1, v = y % 1, k = Math.floor(x) + columns * Math.floor(y)
      return (1 - v) * ((1 - u) * grid[k] + u * grid[k + 1]) +
        v * ((1 - u) * grid[k + columns] + u * grid[k + columns + 1])
    }
  })
  for (let y = 0; y < h; y++) {
    let scrape = 0
    for (let x = 0; x < w; x++) {
      const i = (y * w + x) * 4
      const edge = Math.min(x, w - x, h - y, y)
      const front = Math.max(0, (y / h - 0.59) * 2.44)
      const fade = front * (tray ? 0.24 : 0.64) + 0.64 * Math.exp(-edge * 0.18)
      const cloud = fields[0](x,y) * 0.35 + fields[1](x,y) * 0.43 + fields[2](x,y) * 0.34 +
        fields[3](x,y) * 0.29 + fields[4](x,y) * 0.26 + fields[5](x,y) * 0.16
      scrape = scrape * 0.93 + (rand() - 0.5) * 0.064
      const wear = fade * 0.84 + cloud + scrape + (rand() - 0.5) * 0.17
      const worn = Math.min(1, Math.max(0, (wear - 0.49) * 2.3))
      const chip = wear > 0.835 || edge < 1.8 + rand() * 3
      const grain = (rand() - 0.5) * 27 + cloud * 27 + scrape * 40
      data[i] = grain + (chip ? 189 : 47 + 103 * worn)
      data[i+1] = grain + (chip ? 159 : 57 + 95 * worn)
      data[i+2] = grain + (chip ? 120 : 77 + 78 * worn)
      data[i+3] = 255
    }
  }
  ctx.putImageData(image, 0, 0)
  for (let i = 0; i < w * 1.9; i++) {
    const x = rand() * w, y = (1 - rand() ** 2) * h
    const length = 3 + rand() ** 4 * 119, angle = (rand() - 0.5) * (i % 5 ? 0.35 : 3)
    ctx.strokeStyle = ['#e9c89577','#ecebdb66','#171a273b','#ffefcf54'][i % 4]
    ctx.lineWidth = 0.6 + rand() ** 6 * 2.5
    ctx.beginPath()
    ctx.moveTo(x, y)
    ctx.lineTo(x + length * Math.cos(angle), y + length * Math.sin(angle))
    ctx.stroke()
  }
  if (tray) return
  for (const [u,v,r] of [[0.394,0.86,52],[0.436,0.81,51],[0.165,0.78,61],[0.58,0.76,76]]) {
    ctx.lineWidth = 3
    ctx.strokeStyle = '#2716084d'
    ctx.beginPath()
    ctx.arc(w*u,h*v,r,rand(),4.8+rand())
    ctx.stroke()
  }
}

export function paintedTop(parent, w, d, tray = false) {
  const map = printed(tray ? 1024 : 2048, tray ? 384 : 768, (ctx, x, y) => scuffs(ctx, x, y, tray))
  const material = paint('#fff', { map, bumpMap: map, bumpScale: 0.00065, roughness: 0.74 })
  material.name = 'worn laminate'
  // Enough samples for the baked shadows of the scattered small pieces.
  sheet(parent, material, Math.ceil(w * 174), Math.ceil(d * 174),
    (u, v) => [(u - 0.5) * w, 0, (0.5 - v) * d])
}
