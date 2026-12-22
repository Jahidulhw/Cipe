import { DoubleSide, ExtrudeGeometry, MathUtils, Mesh, Shape } from 'three'
import { furniture } from '../config.js'
import { block, fabric, group, mat, oval, paint, place, printed, sheet, wire } from './kit.js'
import { board, contact, woven } from './finishes.js'
import { plush } from './collectibles.js'

const tau = Math.PI * 2

// A repeating two-colour print of sleeping cats, paw prints and stars.
function duvetPrint(ctx, w, h) {
  ctx.fillStyle = '#fff7e9'
  ctx.fillRect(0,0,w,h)
  const ink = '#4a4453'
  function ellipse(x, y, a, b, color) {
    ctx.fillStyle = color
    ctx.beginPath()
    ctx.ellipse(x,y,a,b,0,0,tau)
    ctx.fill()
  }
  for (let j=0; j<4; j++) {
    for (let i=0; i<4; i++) {
      ctx.save()
      ctx.translate((i+0.5)*w/4,(j+0.5)*h/4)
      ctx.rotate(Math.sin(i*7+j*3)*0.52)
      if ((i+j)%2) {
        const c = i%2 ? ink : '#958590'
        ellipse(0,2,31,24,c)
        ctx.fillStyle = c
        ctx.beginPath()
        ctx.moveTo(-28,-6)
        ctx.lineTo(-23,-32)
        ctx.lineTo(-6,-18)
        ctx.lineTo(9,-19)
        ctx.lineTo(26,-31)
        ctx.lineTo(29,0)
        ctx.fill()
        for (const side of [-1,1]) {
          ellipse(side*12,1,7,3,'#fff9e4')
          ellipse(side*12,-1,7,2,c)
          ellipse(side*18,8,4,2,'#ffb3a0')
        }
        ellipse(0,6,3,2,'#ffbda8')
      } else {
        ellipse(0,4,10,8,ink)
        for (let a=0; a<4; a++) ellipse(a*9-14,Math.abs(a-1.5)*6-14,3.5,5,ink)
      }
      ctx.restore()
      const x = i*w/4+18, y = j*h/4+15
      ctx.fillStyle = '#c99053'
      ctx.beginPath()
      for (let a=0; a<10; a++) {
        const r = a%2 ? 4 : 10
        ctx.lineTo(x+r*Math.cos(a*tau/10),y+r*Math.sin(a*tau/10))
      }
      ctx.fill()
    }
  }
  woven(ctx,w,h,99)
}

// Sew two padded faces around a single pinched seam.
function pillow(root, m, x, y, z, w, h, d, angle) {
  const p = group(root,x,y,z)
  p.rotation.y = angle
  for (const face of [-1,1]) {
    sheet(p,m,34,24,(u,v) => {
      const a = face*(u*2-1), b = v*2-1
      const fill = ((1-a*a)*(1-b*b)) ** 0.4
      const fold = 0.085*Math.sin(a*28+b*3)*b**4 + 0.08*Math.sin(16*b-2*a)*a**6
      return [w/2*a*(1-0.07*b*b),face*h*fill*(0.5+fold), -b*d/2*(1-0.09*a*a)]
    })
  }
  const seam = []
  for (const [a,b,c,dz] of [[-1,-1,1,0],[1,-1,0,1],[1,1,-1,0],[-1,1,0,-1]]) {
    for (let i=0;i<10;i++) {
      const s = a+c*i/5, t = b+dz*i/5
      seam.push([w/2*s*(1-0.07*t*t),0,-t*d/2*(1-0.09*s*s)])
    }
  }
  wire(p,m,0.003,[...seam,seam[0]],64)
  return p
}

// A shaped end panel in walnut with a projecting cherry cap. t runs across
// the bed from the open side (0) to the wall side (1). At the foot (end -1)
// the panel faces the room; at the head (end 1) it stands against the wall.
function endboard(bed, wood, end, crest) {
  const { w, d } = furniture.bed
  const bevel = 0.006
  const span = d - 0.04 - 2*bevel
  const top = t => crest(t) - bevel
  function piece(material, thickness, upper, lower) {
    const outline = new Shape()
    outline.moveTo(-span/2, upper(0))
    for (let i=1; i<=40; i++) outline.lineTo(span*(i/40-0.5), upper(i/40))
    for (let i=40; i>=0; i--) outline.lineTo(span*(i/40-0.5), lower(i/40))
    outline.closePath()
    const geometry = new ExtrudeGeometry(outline, {
      depth: thickness, bevelSize: bevel, bevelThickness: bevel, bevelSegments: 3,
    })
    const panel = new Mesh(geometry, material)
    place(bed, panel, end*(w/2-0.033)+thickness/2, 0, 0)
    panel.rotation.y = -Math.PI/2
  }
  piece(wood.espresso, 0.042, t => top(t)-0.039, () => 0.046)
  piece(wood.cherry, 0.054, top, t => top(t)-0.034)
}

function drawers(bed, wood, lift) {
  // Two drawers under the side rail on the open side of the bed.
  const { w, d } = furniture.bed
  const face = -(d/2 - 0.03)
  const low = 0.045, high = 0.128 + lift - 0.01
  const height = high - low
  const width = (w - 0.2) / 2
  block(bed,'#24150f',0,(low+high)/2,face+0.03,w-0.16,height,0.02)
  for (const s of [-1,1]) {
    const x = s*(width/2 + 0.005)
    board(bed,wood.espresso,x,(low+high)/2,face,width-0.01,height,0.024,0.006)
    board(bed,wood.cherry,x,(low+high)/2,face-0.013,width-0.07,height-0.05,0.006,0.003)
    for (const k of [-1,1]) oval(bed,'#3b2419',x+k*width/4,(low+high)/2,face-0.024,0.03,0.03,0.022,12)
  }
}

const mattressInset = 0.067
const mattressRadius = 0.064

function cover(bed, material, throwRug) {
  const { w, d, h } = furniture.bed
  const foot = -w/2 + mattressInset
  const start = foot + (throwRug ? 0.048 : -0.006)
  const end = throwRug ? start+0.53 : w/2-0.24
  const cloth = group(bed)
  cloth.name = throwRug ? 'throw' : 'duvet'
  // Both layers follow the same folds. At the foot, ease out the loft
  // and wrap the hem over the mattress radius behind the footboard.
  function surface(u,v) {
    const a = end - (end-start)*u
    const edge = Math.min(1,v/0.24)
    const t = Math.max(0,(v-0.24)/0.76)
    const wave = 0.55*Math.sin(19*a+t*7)+0.35*Math.sin(36*a-2*t)+0.1*Math.sin(63*a+8*t)
    const crease = 0.011*Math.sin(a*15+v*7) + 0.014*Math.sin(11*t+3*a) +
      0.008*Math.cos(40*t+4*Math.cos(a*5)) + 0.004*Math.cos(9*a+72*t)
    const loft = MathUtils.smoothstep(a-foot,0.04,0.21) * (1-MathUtils.smoothstep(t,0.87,1))
    const offset = MathUtils.clamp(mattressRadius-(a-foot),0,mattressRadius)
    const roll = mattressRadius - Math.sqrt(mattressRadius**2 - offset**2)
    const puff = 0.054 + 0.026*Math.sin(t*Math.PI) + 0.021*wave + crease
    const layer = throwRug ? 0.014+0.012*Math.sin(Math.PI*u)**2*(1+Math.cos(16*t+3*u)) : 0
    const hang = 1-edge
    // Tucked short enough to show the drawers under the open side.
    const drop = (throwRug ? 0.27 : 0.2) + 0.02*Math.sin(a*9)
    const y = h + 0.004 - roll + loft*puff + layer - drop*hang**1.5
    const z = -d/2 + 0.09 + t*(d-0.19) - (0.112+layer)*(1-edge**6) + 0.015*wave*hang
    return [a,y,z]
  }
  sheet(cloth,material,throwRug?52:110,80,surface)
  for (const side of [0,1]) {
    wire(cloth,material,0.0045,Array.from({length:81},(_,i) => surface(side,i/80)),88)
  }
  wire(cloth,material,0.005,Array.from({length:91},(_,i) => surface(i/90,0)),98)
}

function whale(parent) {
  const toy = group(parent,0.40,0.757,0.194)
  toy.rotation.y = 0.3
  toy.rotation.z = -0.09
  const blue = fabric('#497b91')
  oval(toy,blue,0,0,0,0.57,0.29,0.265,28)
  oval(toy,'#f3ead7',-0.02,-0.056,0,0.532,0.193,0.267,24)
  oval(toy,blue,0.244,0.024,0,0.25,0.148,0.165).rotation.z = 0.28
  oval(toy,blue,0.059,0.124,0,0.106,0.188,0.039).rotation.z = -0.47
  for (const s of [-1,1]) {
    oval(toy,blue,0.39,0.088,s*0.074,0.12,0.043,0.2).rotation.y = 0.58*s
    oval(toy,blue,0.034,-0.033,s*0.135,0.174,0.049,0.122).rotation.y = -0.45*s
    oval(toy,'#21182b',-0.176,0.016,s*0.105,0.025,0.03,0.019)
    oval(toy,'#fff',-0.18,0.021,s*0.115,0.006,0.006,0.006)
    for (let i=0;i<4;i++) oval(toy,'#a3cccf',0.03*i+0.06,0.07,s*(0.109-i*0.007),0.017,0.013,0.014)
  }
  wire(toy,'#524157',0.003,[[-0.25,-0.024,0.072],[-0.284,-0.04,0],[-0.25,-0.024,-0.072]],14)
}

export function addBed(root, wood) {
  const { x,z,w,h,d } = furniture.bed
  const bed = group(root,x,0,z)
  bed.rotation.y = furniture.bed.yaw
  const frame = wood.espresso
  // The model was drawn for a 0.55 m mattress. Lengthen the legs and
  // headboard and lift everything that rests on the frame.
  const lift = h - 0.55
  const top = group(bed,0,lift,0)
  contact(bed,0,0.002,0,w,d,0.72)
  for (const side of [-1,1]) {
    board(bed,frame,0,0.245+lift,side*(d/2-0.045),w-0.06,0.234,0.046)
    for (const end of [-1,1]) board(bed,frame,end*(w/2-0.057),(0.22+lift)/2,side*(d/2-0.086),0.064,0.22+lift,0.064)
  }
  board(bed,wood.cherry,0,0.334+lift,0,w-0.05,0.06,d-0.04)
  const { footLow, footHigh, headHeight } = furniture.bed
  endboard(bed, wood, -1, t => footLow + (footHigh-footLow)*t**1.7)
  endboard(bed, wood, 1, t => headHeight - 0.1*(2*t-1)**2)
  drawers(bed, wood, lift)
  block(bed,'#e3d4c8',0,h-0.106,0,w-2*mattressInset,0.212,d-0.076,mattressRadius)
  const pattern = printed(768,768,duvetPrint)
  pattern?.repeat.set(2.45*w/2,1.7*d)
  cover(bed,fabric('#ffffff',pattern),false)
  const knit = printed(512,512,(ctx,w,h)=>{
    ctx.fillStyle = '#645474'
    ctx.fillRect(0,0,w,h)
    for(const p of [16,46,w-18,w-49]) {
      ctx.fillStyle = '#bc9b9f'
      ctx.fillRect(p,0,5,h)
      ctx.fillStyle = '#e4d4bb'
      ctx.fillRect(p+9,0,2,h)
    }
    woven(ctx,w,h,322)
  })
  cover(bed,fabric('#ffffff',knit),true)
  const ivory = paint('#fff4df',{roughness:1,side:DoubleSide})
  pillow(top,ivory,0.74,0.676,-0.028,0.473,0.216,0.812,-0.021).rotation.z=0.13
  const stripe = printed(512,512,(ctx,w,h)=>{
    ctx.fillStyle='#e9c1ab'
    ctx.fillRect(0,0,w,h)
    for (let i=-w;i<w;i+=74) {
      ctx.beginPath()
      ctx.strokeStyle = '#a64e5a'
      ctx.lineWidth=20
      ctx.moveTo(i,0)
      ctx.lineTo(i+h,h)
      ctx.stroke()
    }
    woven(ctx,w,h,17)
  })
  pillow(top,fabric('#fff',stripe),0.61,0.8,-0.19,0.428,0.18,0.457,-0.15).rotation.z=0.5
  pillow(top,mat('#f5ddb4'),0.11,0.755,-0.289,0.467,0.182,0.39,-0.11).rotation.x=0.80
  plush(top,-0.194,0.63,-0.159,0.263,2,0.32).rotation.x=-0.28
  whale(top)
}
