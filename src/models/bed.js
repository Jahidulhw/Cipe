import { SRGBColorSpace, TextureLoader } from 'three'
import { GLTFLoader } from 'three/addons/loaders/GLTFLoader.js'
import { furniture } from '../config.js'
import { contact, woven } from './finishes.js'
import { group, noise, printed } from './kit.js'

// The Blender export contains the UVs, grain direction, wear and contact
// shading. Reuse the room's existing walnut and linen maps for fine detail.
export async function loadBed(walnut, linen) {
  const [{ scene }, print] = await Promise.all([
    new GLTFLoader().loadAsync('/models/bed.glb'),
    // The optional pillow artwork is local-only and absent on fresh checkouts.
    new TextureLoader().loadAsync('/materials/printed-cotton.webp').catch(() => null),
  ])
  if (print) {
    print.colorSpace = SRGBColorSpace
    print.anisotropy = 8
  }
  const cloth = (size, design, seed) => {
    const map = printed(1024, 1024, (ctx, w, h) => {
      design(ctx, w)
      woven(ctx, w, h, seed)
    })
    map.repeat.setScalar(1 / size)
    return map
  }
  const stars = cloth(0.74, starPrint, 387)
  const maps = {
    Walnut: walnut,
    Patchwork: cloth(0.77, patchwork, 122),
    Rockets: cloth(0.71, skyPrint, 245),
    Stars: stars,
    PrintedCotton: print ?? stars,
  }
  const materials = new Set()
  scene.traverse(obj => {
    if (obj.isMesh) materials.add(obj.material)
  })
  for (const mat of materials) {
    mat.map = maps[mat.name] ?? null
    if (mat.roughness > 0.8) {
      mat.normalMap = linen
      mat.normalScale.setScalar(0.26)
    }
  }
  return scene
}

export function addBed(root, { bed }) {
  const { x, z, w, d, yaw } = furniture.bed
  const frame = group(root, x, 0, z)
  frame.rotation.y = yaw
  contact(frame, 0, 0.002, 0, w, d, 0.72)
  frame.add(bed)
}

function polygon(ctx, color, points, outline, width) {
  ctx.beginPath()
  for (const [x, y] of points) ctx.lineTo(x, y)
  ctx.closePath()
  ctx.fillStyle = color
  ctx.fill()
  if (outline) {
    ctx.lineWidth = width
    ctx.strokeStyle = outline
    ctx.stroke()
  }
}

// Offset, pieced rectangles of faded indigo and chambray with pale borders.
// All motifs are geometric, including the flying geese and diamond blocks.
function patchwork(ctx, size) {
  const rand = noise(61)
  const colors = ['#203f62', '#467592', '#5f97b3', '#254d75', '#81adc4', '#98c0cd', '#365a79']
  const cuts = [[0, 238, 395, 713, 841, size], [0, 124, 415, 598, 842, size],
    [0, 335, 512, 676, 855, size], [0, 157, 382, 617, 784, size]]
  const rows = [0, 234, 536, 748, size]
  ctx.fillStyle = '#a1c0cc'
  ctx.fillRect(0, 0, size, size)
  for (let j = 0; j < 4; j++) {
    for (let i = 0; i < 5; i++) {
      const w = cuts[j][i + 1] - cuts[j][i] - 9, h = rows[j + 1] - rows[j] - 9
      const k = i * 3 + j * 5
      ctx.save()
      ctx.translate(cuts[j][i] + 4, rows[j] + 4)
      ctx.fillStyle = colors[k % 7]
      ctx.fillRect(0, 0, w, h)
      ctx.beginPath()
      ctx.rect(0, 0, w, h)
      ctx.clip()
      ctx.lineJoin = 'round'
      const alt = colors[(k + 2) % 7]
      if (k % 4 === 0) {
        polygon(ctx, alt, [[0, h], [w, 0], [w, h]], '#c2d6d9', 5)
        polygon(ctx, '#274967', [[0, 0], [w, 0], [w / 2, h / 2]])
      } else if (k % 4 === 1) {
        for (const p of [0.4, 0.24]) {
          polygon(ctx, p > 0.3 ? alt : '#86b7c8',
            [[0.5, 0.5-p], [0.5+p, 0.5], [0.5, 0.5+p], [0.5-p, 0.5]].map(([x,y]) => [x*w, y*h]),
            '#c3d6dd', 4)
        }
      } else if (k % 4 === 2) {
        ctx.fillStyle = '#bdd8e155'
        for (let x = 6; x < w; x += 33) ctx.fillRect(x, 0, 6, h)
        for (let y = 6; y < h; y += 33) ctx.fillRect(0, y, w, 4)
      } else {
        polygon(ctx, alt, [[0, 0], [w, h/2], [0, h]], '#9ec4d6', 7)
      }
      // Mottled, washed dye with a fine stitched line just inside the seam.
      for (let n = 0; n < 35; n++) {
        const x = rand()*w, y = rand()*h, radius = 9 + 50*rand()
        const wash = ctx.createRadialGradient(x, y, 0, x, y, radius)
        wash.addColorStop(0, n%2 ? '#d4e4f226' : '#0a23402a')
        wash.addColorStop(1, '#0000')
        ctx.fillStyle = wash
        ctx.fillRect(x-radius, y-radius, radius*2, radius*2)
      }
      ctx.strokeStyle = '#133c59'
      ctx.lineWidth = 3
      ctx.strokeRect(1, 1, w-2, h-2)
      ctx.strokeStyle = '#d4e5edad'
      ctx.lineWidth = 1.6
      ctx.setLineDash([5, 4])
      ctx.strokeRect(7, 7, w-14, h-14)
      ctx.restore()
    }
  }
}

function star(ctx, x, y, radius, color, angle) {
  const points = []
  for (let i = 0; i < 10; i++) {
    const t = angle + i * Math.PI / 5, r = i % 2 ? radius * 0.46 : radius
    points.push([x + r * Math.cos(t), y + r * Math.sin(t)])
  }
  polygon(ctx, color, points)
}

function starPrint(ctx, size) {
  ctx.fillStyle = '#e2e8ec'
  ctx.fillRect(0, 0, size, size)
  const rand = noise(115)
  const dyes = ['#4576a0', '#8ab4ca', '#e0ad68', '#253f64']
  for (let j = 0; j < 6; j++) {
    for (let i = 0; i < 6; i++) {
      const x = (i + 0.5) * size/6, y = (j + 0.5) * size/6
      star(ctx, x, y, (i+j)%2 ? 24 : 57, dyes[Math.floor(rand()*4)], rand()*6)
      star(ctx, x+61, y-59, 10, '#89abc3', rand()*6)
    }
  }
}

function skyPrint(ctx, size) {
  ctx.fillStyle = '#88c9f1'
  ctx.fillRect(0, 0, size, size)
  const rand = noise(76)
  ctx.strokeStyle = '#3c92c352'
  for (const step of [7, 17, 45, size/2+5, size/2+32]) {
    ctx.lineWidth = step === 17 ? 6 : 3
    ctx.beginPath()
    ctx.moveTo(0, step)
    ctx.lineTo(size, step)
    ctx.moveTo(step, 0)
    ctx.lineTo(step, size)
    ctx.stroke()
  }
  for (let i = 0; i < 6; i++) {
    for (let j = 0; j < 6; j++) {
      const x = (i + 0.5)*size/6, y = (j + 0.5)*size/6
      star(ctx, x+67, y+64, 14, '#d5f0f7', rand()*6)
      if (i%2 || j%2) {
        star(ctx, x, y, 26+rand()*28, (i+j)%2 ? '#ffdc85' : '#f2fcff', rand()*6)
        continue
      }
      ctx.save()
      ctx.translate(x, y)
      ctx.rotate(rand()*4-2)
      ctx.lineJoin = 'round'
      const ink = '#366695', accent = (i+j)%4 ? '#e97454' : '#efb34c'
      polygon(ctx, '#fff0b4', [[-16, 44], [0, 92], [16, 44]], ink, 4)
      polygon(ctx, accent, [[0, -8], [-46, 18], [-54, 65], [0, 37], [54, 65], [46, 18]], ink, 5)
      ctx.beginPath()
      ctx.moveTo(0, -79)
      ctx.bezierCurveTo(-37, -50, -34, 13, -20, 46)
      ctx.lineTo(20, 46)
      ctx.bezierCurveTo(34, 13, 37, -50, 0, -79)
      ctx.fillStyle = '#fff8e4'
      ctx.fill()
      ctx.stroke()
      polygon(ctx, accent, [[0,-79], [-22,-42], [22,-42]], ink, 4)
      ctx.beginPath()
      ctx.arc(0, -9, 16, 0, 2*Math.PI)
      ctx.fillStyle = '#5aa9cc'
      ctx.fill()
      ctx.stroke()
      ctx.fillStyle = 'white'
      ctx.fillRect(-8, -17, 6, 6)
      ctx.restore()
    }
  }
}
