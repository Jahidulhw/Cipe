import { yard } from '../../config.js'
import { createRandom } from '../../world/random.js'

const stone = 0xe5d8bf, cap = 0xf4ebda, joint = 0x796c61
const frame = 0x314336, gasket = 0x1a2425, sill = 0xcabca0

// One facade construction for the long classroom wing and the return at
// the plaza. u runs along the wall, and positive depth faces into the yard.
function facade(b, wall, rand) {
  const side = wall.x > yard.east
  const width = side ? wall.d : wall.w
  const yaw = side ? -Math.PI/2 : 0
  function panel(color, u, y, out, w, h, d, kind, roll) {
    const x = side ? yard.east-out : wall.x+u
    const z = side ? wall.z+u : yard.north+out
    b.box(color,x,y,z,w,h,d,yaw,kind,0,roll)
  }
  b.box(0xffffff,wall.x,wall.h/2,wall.z,wall.w,wall.h,wall.d,0,'masonry')
  b.box(0xc6bfb4,wall.x,wall.h+.09,wall.z,wall.w+.55,.18,wall.d+.55)
  // Plinth, lintel bands, shadow gaps and the stepped coping of the parapet.
  for (const [y,h,out,color] of [
    [.19,.38,.05,joint], [3.36,.38,.045,stone], [3.62,.07,.1,cap],
    [7.08,.09,.05,stone], [10.67,.1,.05,stone], [14.55,.1,.07,joint],
    [14.93,.66,.12,stone], [15.36,.19,.19,cap], [15.5,.09,.18,joint], [15.69,.28,.31,cap],
  ]) panel(color,0,y,out/2,width+.2,h,out)
  for (let u = -width/2; u < width/2; u += .52) panel(stone,u,15.29,.15,.22,.32,.17)
  for (const s of [-1,1]) panel(stone,s*(width/2-.43),8,.08,.73,15.88,.23)

  function windowBay(u, y, count, floor) {
    const bw = count*1.29, h = floor === 0 ? 1.27 : 1.8
    panel(gasket,u,y,.023,bw+.18,h+.2,.06)
    panel(sill,u,y+h/2+.14,.075,bw+.48,.17,.19)
    panel(stone,u,y-h/2-.1,.104,bw+.44,.17,.23)
    for (const sign of [-1,1]) {
      panel(sill,u+sign*(bw/2+.11),y,.052,.135,h+.18,.11)
      panel(cap,u+sign*(bw/2+.16),y+h/2+.15,.116,.26,.22,.17)
    }
    for (let i = 0; i < count; i++) {
      const a = u + (i-(count-1)/2)*1.29
      const color = rand.pick([0x30454b,0x3a4a46,0x51655e,0x203535,0x273533,0x657069])
      panel(color,a,y,.066,1.21,h,.05,'glass')
      for (const v of [-.617,0,.617]) panel(frame,a+v,y,.114,.054,h+.05,.083)
      for (const v of [-.5,-.08,.5]) panel(frame,a,y+h*v,.117,1.28,.063,.09)
      if (rand()<.46) {
        const drop = h*rand.range(.13,.42)
        panel(0x858777,a,y+h/2-drop/2,.096,1.17,drop,.01)
        panel(0x565f54,a,y+h/2-drop,.104,1.17,.035,.02)
      }
    }
    if (!floor) for (let i = -bw/2; i < bw/2; i += .16) panel(frame,u+i,y,.19,.02,h+.13,.026)
  }
  function exit(u) {
    panel(0x332827,u,1.43,.05,3.06,2.86,.14)
    for (const s of [-1,1]) {
      const a = u+s*.661
      panel(0x365a4e,a,1.29,.135,1.29,2.58,.08)
      panel(gasket,a,1.84,.19,.94,.96,.034)
      panel(0x4b5e61,a,1.84,.216,.85,.88,.023,'glass')
      panel(0xaba99f,a,.2,.18,1.25,.29,.03)
      panel(0xd9ccac,a-s*.47,1.05,.25,.045,.38,.1)
      panel(stone,u+s*1.51,1.43,.11,.18,2.86,.29)
    }
    panel(frame,u,2.95,.72,3.53,.2,1.58)
    panel(0x608179,u,3.05,.72,3.56,.07,1.62)
    panel(0xffedbe,u,2.79,.46,.7,.085,.21,'bulb')
    panel(0xe4dbc6,u+1.95,1.6,.09,.42,.56,.13)
    panel(0x892f28,u+1.95,1.72,.17,.36,.15,.04)
  }

  const bays = side ? 11 : 4
  const step = (width-1.6)/bays
  for (let bay = 0; bay < bays; bay++) {
    const u = (bay-(bays-1)/2)*step
    if (side && (bay === 4 || bay === 8)) {
      for (const y of [5.4,9,12.6]) for (const s of [-1,1]) {
        const a = u+s*1.2
        panel(stone,a,y,.06,.39,.39,.13)
        for (const k of [-1,1]) {
          panel(stone,a+k*.91,y,.035,.1,1.92,.09)
          panel(stone,a,y+k*.91,.035,1.77,.1,.09)
        }
      }
      panel(stone,u+step/2,9.1,.17,.17,10.9,.21)
    } else {
      for (let floor = 1; floor <= 3; floor++) {
        const y = 1.8+floor*3.6
        if (!side || bay >= 9) windowBay(u,y,3,floor)
        else for (const s of [-1,1]) windowBay(u+s*1.11,y,1,floor)
      }
    }
    if ((side && (bay === 2 || bay === 7)) || (!side && bay === 1)) exit(u)
    else windowBay(u,1.67,2,0)
    if (side && bay < 9) {
      // Diamond courses of pale headers just above the limestone band.
      for (const s of [-1,1]) for (let j = 0; j < 26; j++) {
        const t = (j+.5)/26
        const y = 4.08 + (1-Math.abs(t*2-1))*2.51
        const a = u+(t-.5)*step
        if (Math.abs(Math.abs(a-u)-1.11)<.91 && bay !== 4 && bay !== 8) continue
        panel(stone,a,5.34+s*(y-5.34),.024,.145,.074,.05)
      }
    }
    panel(gasket,u,3.99,.15,.34,.15,.31)
    panel(0xeacb96,u,3.93,.28,.26,.084,.13,'bulb')
  }
  for (let u = -width/2 + 6; u < width/2; u += 14) {
    panel(0xadaba1,u,16.48,-4,4.6,1.28,3.7)
    panel(0x6c6961,u,17.13,-4,4.83,.14,3.91)
    for (let j = 0; j < 6; j++) panel(0x5d6260,u,16.13+j*.12,-2.12,3.5,.074,.13)
  }
}

// Parked cars stay across the curb, beyond the playable school grounds.
function parked(b, x, z, color) {
  b.box(0x29292a,x,.12,z,4.06,.15,1.58)
  b.box(color,x,.55,z,4.39,.67,1.77)
  b.box(color,x-.15,1.36,z,1.92,.1,1.48)
  b.box(0x23323a,x-.15,1.1,z,2,.49,1.5,0,'glass')
  for (const s of [-1,1]) {
    b.box(0x25363e,x-.15+s*1.23,1.1,z,.083,.69,1.49,0,'glass',0,-s*.79)
    b.box(0x25252b,x+s*2.19,.36,z,.12,.16,1.71)
    b.box(color,x-.18,1.09,z+s*.755,.105,.48,.055)
    for (const k of [-1,1]) {
      b.box(k > 0 ? 0xe3e5dc : 0xb82a18,x+k*2.201,.7,z+s*.6,.044,.17,.42)
      const wheel = [x+k*1.41,.28,z+s*.84]
      b.rod(0x18191d,wheel,[wheel[0],.28,z+s*.94],.32)
      b.rod(0x82888a,wheel,[wheel[0],.28,z+s*.96],.198)
      b.rod(0x4f5559,wheel,[wheel[0],.28,z+s*.97],.11)
    }
  }
}

export function school(b, layout) {
  const rand = createRandom(yard.artSeed + 1)
  for (const wall of layout.boxes.filter(box => box.kind === 'school')) facade(b,wall,rand)

  // A strip of low shops and apartments across the street.
  const awnings = [0x934739,0x2d6c60,0x3a6377,0xc49047,0x635746]
  for (let i = -6; i <= 6; i++) {
    const x = i*8.7, h = rand.pick([7.45,7.6,10.7])
    const brick = rand.pick([0xc5b196,0x996f56,0xc18868,0xe0c8a4])
    b.box(brick,x,h/2,56,8.7,h,12,0,'masonry')
    b.box(0x564e43,x,h,56,8.8,.33,12.6)
    b.box(0x303c3c,x,1.6,49.96,8.15,2.94,.16,0,'glass')
    b.box(rand.pick(awnings),x,3.29,49.54,8.41,.73,1.07,0,'solid',-.26)
    for (let j = -3; j <= 3; j++) {
      b.box(frame,x+1.19*j,1.5,49.8,.083,3,.26)
      if (j%2) for (let y = 5.4; y < h; y += 3.1) {
        b.box(0x344648,x+j*1.12,y,49.94,1.34,1.65,.17,0,'glass')
        b.box(sill,x+j*1.12,y-.87,49.87,1.52,.16,.29)
        b.box(frame,x+j*1.12,y,49.8,1.3,.06,.16)
      }
    }
    b.box(0x6d645c,x+1,h+.48,52,2,.96,2.1)
    b.box(0xa08a7c,x,5,-59,8.7,10,12,0,'masonry')
    b.box(0x534942,x,10,-59,8.8,.33,12.4)
    // Neighbouring roofs close the gaps under the tall trees to the west.
    b.box(0x956d53,-50.5,4,x,14,8,8.7,0,'masonry')
    b.box(0x534942,-50.5,8,x,14.6,.4,8.7)
    // And the ones behind the school, past the corner.
    b.box(0x9c7a62,52,4.6,x,14,9.2,8.7,0,'masonry')
    b.box(0x534942,52,9.2,x,14.6,.4,8.7)
    for (let j = -3; j <= 3; j += 2) for (const y of [1.9, 5.6]) for (const s of [-1,1]) {
      b.box(0x344648,s > 0 ? 44.95 : -43.45,y,x+j*1.12,.17,1.55,1.34,0,'glass')
      b.box(sill,s > 0 ? 44.9 : -43.4,y-.85,x+j*1.12,.25,.14,1.5)
      if (s > 0 && x < 8) {
        b.box(0x344648,x+j*1.12,y+.4,-52.95,1.34,1.65,.17,0,'glass')
        b.box(sill,x+j*1.12,y-.5,-52.9,1.5,.14,.25)
      }
    }
  }
  // The street behind the trees and the school, and the pavements across it.
  const { north, wide } = yard.street
  b.box(0x5a5858,0,-.05,north,84,.1,wide)
  b.box(0x5a5858,0,-.05,(north+wide/2-42)/2,84,.1,-42-north-wide/2)
  b.box(0xb8b0a5,0,0,north-wide/2-1.35,110,.18,2.7)
  b.box(0xb8b0a5,-41.75,0,0,4,.18,90)
  b.box(0xb8b0a5,44.2,0,0,3.4,.18,90)
  b.box(0xb8b0a5,0,0,48,110,.18,4)
  b.box(0xbcb5ac,0,-.095,yard.south,110,.18,.25)
  b.box(0x565556,0,-.19,0,180,.08,180)
  for (const [x,z,color] of [[-18,38.2,0x484e54], [9,38.2,0x212d3e], [15,38.2,0xb3b5b0],
    [-19.5,44.4,0xa24337], [6,44.4,0x69797d], [24,44.4,0xb5afab]]) parked(b,x,z,color)
  // Wooden utility poles and sagging cable bundles visible above the fence.
  for (const x of [-30,-10,10,30]) {
    b.pole(0x5b4835,x,5,38,.17,10)
    b.box(0x584135,x,9.51,38,.17,.17,2.4)
    if (x === 30) continue
    for (let k = 0; k < 5; k++) {
      const line = t => [x+20*t, 9.91-k*.65-Math.sin(Math.PI*t)*(.62+k*.07),38+(k-2)*.36]
      for (let j = 0; j < 12; j++) b.rod(0x282729,line(j/12),line((j+1)/12),k === 4 ? .055 : .021)
    }
  }
}
