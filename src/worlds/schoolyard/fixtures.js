import { TorusGeometry } from 'three'
import { yard } from '../../config.js'

const iron = 0x23272a, steel = 0x424848, concrete = 0xd6cdba

function railings(b, box) {
  const { x, z, w, d, h, kind } = box
  const side = d > w, span = Math.max(w,d), gate = kind === 'gate'
  const at = (u,y) => [x+(side ? 0 : u), y, z+(side ? u : 0)]
  if (!gate) b.box(0x938b7c,x,.078,z,side ? .29 : span,.15,side ? span : .29)
  const bars = Math.round(span/.137)
  for (let i = 0; i <= bars; i++) {
    const end = i === 0 || i === bars || i%18 === 0
    const u = (i/bars-.5)*span, width = end ? .075 : .023
    b.box(iron,...at(u,h/2+.03),width,h-.04,width)
    if (end) b.pole(iron,...at(u,h+.05),.056,.082)
  }
  for (const y of [.21,1.83,1.96]) b.box(iron,x,y,z,side ? .054 : span,.038,side ? span : .054)
  if (gate) {
    for (const s of [-1,1]) b.rod(iron,at(-span/2,1+s*.81),at(span/2,1-s*.81),.019)
  }
}

// A tall backstop beside the track and a shorter one on the handball wall.
function backstop(b, x, z, span, bottom, height, side) {
  function at(u,y) { return [x+(side ? 0 : u),bottom+y,z+(side ? u : 0)] }
  for (let u = -span/2; u <= span/2; u += 2) b.pole(steel,...at(u,height/2),.046,height)
  for (const y of [0,height*.5,height]) b.box(steel,...at(0,y),side ? .055 : span,.055,side ? span : .055)
  for (const slope of [-1,1]) {
    for (let u = -span/2-height; u < span/2; u += .18) {
      const a = Math.max(0,-span/2-u), end = Math.min(height,span/2-u)
      if (end-a < .01) continue
      const middle = (a+end)/2
      const p = at(u+middle,slope > 0 ? middle : height-middle)
      const length = Math.SQRT2*(end-a)
      b.box(steel,...p,.009,length,.009,side ? 0 : Math.PI/2,'solid',slope*Math.PI/4)
    }
  }
}

function hoop(b, rim, z, sign) {
  const x = yard.court.x
  const at = (dx,y,out) => [x+dx,y,z+sign*out]
  b.box(iron,...at(0,1.89,0),.19,3.78,.19)
  b.box(steel,...at(0,.09,0),.35,.18,.35)
  b.box(iron,...at(0,3.27,1),.13,.13,2)
  for (const side of [-1,1]) {
    b.rod(iron,at(0,2.57,0),at(.75*side,3.8,1.95),.041)
    b.rod(iron,at(0,3.27,.6),at(.75*side,3.06,1.96),.031)
  }
  b.box(0xd3d6ce,...at(0,3.44,2),1.83,1.14,.078)
  for (const i of [-1,1]) {
    b.box(steel,...at(i*.9,3.44,2),.054,1.18,.115)
    b.box(steel,...at(0,3.44+i*.56,2),1.86,.054,.115)
    b.box(0x88342b,...at(i*.295,3.29,2.043),.044,.46,.012)
    b.box(0x88342b,...at(0,3.29+i*.209,2.043),.62,.044,.012)
  }
  b.box(0xbb3a22,...at(0,3.04,2.129),.16,.093,.164)
  b.add(rim,'solid',0xd4481b,...at(0,3.05,2.408),1,1,1,0,Math.PI/2)
  // Two sets of crossing cords form a tapered chain net.
  for (let i = 0; i < 12; i++) {
    const angle = i*Math.PI/6
    const node = (a,r,y) => at(Math.sin(a)*r,y,2.408+Math.cos(a)*r)
    for (const s of [-1,1]) b.rod(0xeee7d6,node(angle,.224,3.04),node(angle+s*1.45,.129,2.64),.005)
  }
}

function bench(b, x, z) {
  for (const s of [-1,1]) {
    for (const offset of [-.23,.23]) b.box(steel,x+offset,.23,z+s*1.19,.08,.46,.12)
    b.box(steel,x,.39,z+s*1.19,.65,.08,.12)
    b.box(steel,x+.29,.6,z+s*1.19,.064,.57,.084)
  }
  for (let i = 0; i < 5; i++) b.box(0x8d4931,x-.25+i*.113,.46,z,.1,.067,3.2)
  for (let i = 0; i < 3; i++) b.box(0x924c34,x+.233,.6+i*.106,z,.063,.092,3.2)
}

export function fixtures(b, layout) {
  const rim = new TorusGeometry(.228,.016,8,36)
  for (const [z, sign] of layout.hoops) hoop(b,rim,z,sign)
  for (const box of layout.boxes) {
    const { kind, x, z, w, d, h } = box
    if (kind === 'fence' || kind === 'gate') railings(b,box)
    if (kind === 'net') {
      backstop(b,x,z,d,0,h,true)
      b.box(0x808478,x-.08,.74,z,.12,1.49,d)
    }
    if (kind === 'handball') {
      b.box(0xddd9d3,x,h/2,z,w,h,d)
      b.box(0xbeb9b1,x,1.18,z,w+.02,2.36,d+.028)
      b.box(0xaaa698,x,h,z,w+.08,.12,d+.07)
      for (let i = -3; i <= 3; i++) b.box(0xa8a096,x+i*2,h/2,z,.018,h,d+.031)
      backstop(b,x,z,w,h,1.26,false)
    }
    if (kind === 'bench') bench(b,x,z)
    if (kind === 'bollard') {
      b.pole(iron,x,h/2,z,.12,h)
      for (const [y,r] of [[.07,.19],[.16,.148],[.67,.15],[.78,.14]]) b.pole(iron,x,y,z,r,.061)
    }
    if (kind === 'lamp') {
      b.pole(0x66635d,x,h/2,z,.079,h)
      b.pole(0x4f4d49,x,.35,z,.157,.69)
      const sign = x > 0 ? -1 : 1
      b.box(steel,x+sign*.28,h,z,.77,.13,.39)
      b.box(0xe9e7da,x+sign*.374,h-.08,z,.51,.06,.32,0,'bulb')
    }
  }
  for (const [x,z,angle] of layout.seats) {
    b.box(concrete,x,.21,z,1.08,.42,1.45,angle)
    b.box(0xefe4d1,x,.445,z,1.11,.06,1.49,angle)
    b.box(concrete,x-.35*Math.sin(angle),.62,z-.35*Math.cos(angle),1.15,.4,.76,angle)
    b.box(0xefe4d1,x-.35*Math.sin(angle),.84,z-.35*Math.cos(angle),1.16,.07,.78,angle)
  }
  for (const sign of [-1,1]) {
    const x = yard.entrance.x + yard.gateWidth/2 + 1
    b.add(b.pane,'sign',0xffffff,x,1.28,yard.fence+sign*.067,.71,.95,1,sign > 0 ? 0 : Math.PI)
  }
}
