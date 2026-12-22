import { MeshBasicMaterial } from 'three'
import { furniture } from '../config.js'
import { block, group, paint, plane, printed, noise } from './kit.js'

// The walnut source is a neutral scan. Keep its grain at a consistent scale
// across a drawer bank, including the return around each bevel.
export function woodFinishes(map) {
  const stain = (r, g, b) => {
    const material = paint('#ffffff', { map, roughness: 0.49 })
    material.color.setRGB(r, g, b)
    return material
  }
  return {
    cherry: stain(1.12, 0.45, 0.27),
    honey: stain(2.65, 1.27, 0.56),
    espresso: stain(0.54, 0.28, 0.24),
  }
}

export function board(parent, wood, x, y, z, w, h, d, bevel = 0.005) {
  const obj = block(parent, wood, x, y, z, w, h, d, bevel)
  const { position, normal, uv } = obj.geometry.attributes
  for (let i = 0; i < position.count; i++) {
    const px = position.getX(i) + x
    const py = position.getY(i) + y
    const pz = position.getZ(i) + z
    const top = Math.abs(normal.getY(i)) > 0.7
    const side = Math.abs(normal.getX(i)) > 0.7
    const u = side ? pz : px
    const v = top ? pz : py
    if (h > w && h > d) uv.setXY(i, v * 0.8, u * 0.9)
    else uv.setXY(i, u * 0.8, v * 0.9)
  }
  return obj
}

const shades = new Map()
// Broad contact shadows supplement the direct light beneath solid objects.
export function contact(parent, x, y, z, w, d, opacity = 0.5, vertical = false) {
  if (!shades.has(opacity)) {
    const map = printed(128, 128, ctx => {
      ctx.filter = 'blur(8px)'
      ctx.fillRect(18, 18, 92, 92)
    })
    shades.set(opacity, new MeshBasicMaterial({
      map, color: '#201328', opacity, transparent: true, depthWrite: false,
    }))
  }
  const shadow = plane(parent, shades.get(opacity), w * 1.36, d * 1.36, x, y, z)
  if (!vertical) shadow.rotation.x = -Math.PI / 2
  return shadow
}

export function woven(ctx, w, h, seed) {
  const rand = noise(seed)
  const image = ctx.getImageData(0, 0, w, h)
  const pixels = image.data
  for (let y = 0; y < h; y++) {
    const row = (rand() - 0.5) * 12
    for (let x = 0; x < w; x++) {
      const idx = (x + y * w) * 4
      const grain = (rand() - 0.5) * 26 + row + ((x + y) % 2 ? 5 : -5)
      for (let c = 0; c < 3; c++) pixels[idx + c] += grain
    }
  }
  ctx.putImageData(image, 0, 0)
}

function carpetPattern(ctx, w, h) {
  const ink = '#273245', wine = '#872e39', clay = '#b05246'
  const cream = '#e4c497', gold = '#d59a55', sage = '#6e908b'
  function diamond(x, y, a, b, fill, line = ink, width = 2) {
    ctx.beginPath()
    ctx.moveTo(x - a, y)
    ctx.lineTo(x, y - b)
    ctx.lineTo(x + a, y)
    ctx.lineTo(x, y + b)
    ctx.closePath()
    ctx.fillStyle = fill
    ctx.fill()
    ctx.strokeStyle = line
    ctx.lineWidth = width
    ctx.stroke()
  }
  function bloom(x, y, size, color) {
    ctx.save()
    ctx.translate(x, y)
    ctx.scale(size, size)
    for (let i = 0; i < 8; i++) {
      ctx.rotate(Math.PI / 4)
      diamond(0, 16, 7, 13, i % 2 ? color : gold)
    }
    diamond(0, 0, 11, 11, wine, cream)
    diamond(0, 0, 5, 5, cream)
    ctx.restore()
  }

  for (const [m, color] of [[0,ink],[9,clay],[14,cream],[18,wine],[43,gold],[49,ink],
    [106,cream],[111,ink],[118,clay],[134,cream],[138,ink],[146,wine]]) {
    ctx.fillStyle = color
    ctx.fillRect(m, m, w-2*m, h-2*m)
  }
  for (const side of [0,1,2,3]) {
    ctx.save()
    ctx.translate(w/2, h/2)
    ctx.rotate(side * Math.PI / 2)
    const length = side % 2 ? h : w
    ctx.translate(-length/2, -(side % 2 ? w : h)/2)
    for (let u = 30; u < length-25; u += 20) diamond(u,30,9,7,u%40===10?cream:sage)
    for (let u = 76; u < length-64; u += 58) {
      bloom(u,77,0.94, u%116===76?cream:clay)
      diamond(u+29,77,8,13,sage)
    }
    for (let u = 130; u < length-120; u += 16) diamond(u,126,6,6,gold)
    ctx.restore()
  }
  for (let i = -10; i <= 10; i++) {
    for (let j = -5; j <= 5; j++) {
      const x = w/2+i*60, y = h/2+j*52
      if ((i+j)%2) bloom(x,y,0.59, (i+j)%4===1?sage:cream)
      else {
        diamond(x,y,29,27,clay,ink,3)
        diamond(x,y,21,19,ink,gold)
        bloom(x,y,0.55,cream)
      }
    }
  }
  for (const x of [w/2-430, w/2, w/2+430]) {
    const y = h/2, k = x===w/2 ? 1 : 0.77
    ctx.save()
    ctx.translate(x,y)
    ctx.scale(k,k)
    for (const [s, color] of [[238,ink],[228,cream],[218,wine],[192,gold],[182,ink],[120,sage],[111,wine]]) {
      diamond(0,0,s,s*1.18,color)
    }
    for (const side of [-1,1]) {
      for (let j=-2;j<=2;j++) bloom(j*48, side*(170-55*Math.abs(j)),0.76,cream)
    }
    bloom(0,0,2.5,cream)
    ctx.restore()
  }
  woven(ctx,w,h,145)
}

export function addRug(scene) {
  const { w, d } = furniture.rug
  const rug = group(scene, furniture.rug.x, 0, furniture.rug.z)
  // The pattern keeps its borders a fixed size at 600 pixels per metre.
  const pile = paint('#fff8f4', { map: printed(Math.round(600*w),Math.round(600*d),carpetPattern), roughness: 1 })
  block(rug,'#53222d',0,0.004,0,w,0.008,d,0.003)
  plane(rug,pile,w,d,0,0.0085,0).rotation.x = -Math.PI / 2
  const rand = noise(41)
  const thread = paint('#e7ceb1')
  for (const side of [-1,1]) {
    const tassels = Math.round(105*d)
    for (let i=0; i<tassels; i++) {
      const dz = d * ((i + 0.5)/tassels - 0.5)
      const fringe = block(rug,thread,side*(w/2+0.015),0.003,dz,
        0.038+rand()*0.016,0.003,0.007)
      fringe.rotation.y = (rand()-0.5)*0.22
    }
  }
}
