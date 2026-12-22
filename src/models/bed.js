import { DoubleSide } from 'three'
import { furniture } from '../config.js'
import { block, fabric, group, mat, oval, paint, printed, sheet, wire } from './kit.js'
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

function cover(bed, material, x, w, lift, drop, throwRug) {
  // Turn the covers towards the aisle and tip the far edges onto the mattress.
  const cloth = group(bed, 2*x, throwRug ? 0.023 : 0, throwRug ? -0.054 : -0.013)
  cloth.rotation.set(throwRug ? 0.035 : 0.02, Math.PI, 0)
  const start = x - w/2
  function surface(u,v) {
    const a = start+u*w
    const edge = Math.min(1,v/0.24)
    const t = Math.max(0,(v-0.24)/0.76)
    const wave = 0.55*Math.sin(19*a+t*7)+0.35*Math.sin(36*a-2*t)+0.1*Math.sin(63*a+8*t)
    const off = throwRug ? 0.017 : 0
    const crease = 0.013*Math.sin(a*15+v*7) + 0.021*Math.sin(11*t+3*a) +
      0.009*Math.cos(40*t+4*Math.cos(a*5)) + 0.005*Math.cos(9*a+72*t)
    const puff = 0.036*Math.sin(t*Math.PI) + 0.021*wave + crease
    const tuck = throwRug ? 0.035*Math.sin(v*9+3*u) : 0.009*Math.sin(13*v+u*5)
    const top = furniture.bed.h+lift
    let y, z
    if (v < 0.24) {
      const curl = Math.sin(edge*Math.PI/2)
      y = top + (edge-1)*drop + 0.04*Math.sin(a*9)*((1-edge)**2) +
        (0.021*wave+0.013*Math.sin(a*15)+0.009)*edge
      z = 0.54+off + 0.028*wave*(1-edge)-0.094*curl**12
    } else {
      y = top + puff + (throwRug?0.026*Math.sin(Math.PI*u*3+v):0)
      z = 0.446+off-t*(0.91+off)
    }
    return [a+tuck, y, z]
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
  contact(bed,0,0.002,0,w,d,0.72)
  for (const side of [-1,1]) {
    board(bed,frame,0,0.245,side*(d/2-0.045),w-0.06,0.234,0.046)
    for (const end of [-1,1]) board(bed,frame,end*0.943,0.11,side*0.414,0.064,0.22,0.064)
  }
  board(bed,wood.cherry,0,0.334,0,w-0.05,0.06,d-0.04)
  board(bed,frame,-0.975,0.245,0,0.046,0.41,0.956,0.012)
  board(bed,wood.cherry,-0.975,0.45,0,0.05,0.032,0.96,0.01)
  board(bed,frame,0.972,0.42,0,0.055,0.82,0.96,0.018)
  board(bed,wood.cherry,0.972,0.825,0,0.064,0.045,0.958,0.014)
  block(bed,'#e3d4c8',0,h-0.106,0,1.89,0.212,0.924,0.064)
  const pattern = printed(768,768,duvetPrint)
  pattern?.repeat.set(2.45,1.7)
  cover(bed,fabric('#ffffff',pattern),-0.078,1.705,0.053,0.39,false)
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
  cover(bed,fabric('#ffffff',knit),-0.64,0.48,0.125,0.475,true)
  const ivory = paint('#fff4df',{roughness:1,side:DoubleSide})
  pillow(bed,ivory,0.74,0.676,-0.028,0.473,0.216,0.812,-0.021).rotation.z=0.13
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
  pillow(bed,fabric('#fff',stripe),0.61,0.8,-0.19,0.428,0.18,0.457,-0.15).rotation.z=0.5
  pillow(bed,mat('#f5ddb4'),0.11,0.755,-0.289,0.467,0.182,0.39,-0.11).rotation.x=0.80
  plush(bed,-0.194,0.63,-0.159,0.263,2,0.32).rotation.x=-0.28
  whale(bed)
}
