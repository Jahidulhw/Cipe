import { block, brass, cylinder, group, oval, paint, sheet, wire } from './kit.js'
import { fleece, rim } from './deskFinish.js'

const tau=Math.PI*2
const cream=fleece('#fff1cb')
const gold=fleece('#ffca3b')
const stitch=paint('#f2debd')
const dark=paint('#412c32',{roughness:0.46})

function wizardHat(top) {
  const hat=group(top,-0.364,0.086,0.056)
  hat.name='wizard hat'
  hat.rotation.y=0.24
  const cotton=fleece('#fffdf4')
  function brim(u,v) {
    const a=u*tau,r=0.074+0.084*v
    return [r*Math.sin(a),0.021*(1-v)+v*(0.012*Math.sin(3*a+1.4)+0.017*Math.sin(a+0.55)),
      r*0.87*Math.cos(a)]
  }
  sheet(hat,cotton,76,12,(u,v)=>brim(1-u,v))
  wire(hat,cotton,0.0022,Array.from({length:81},(_,i)=>brim(i/80,1)),94)
  // A soft folded cone tilted towards the left, pinched around the hatband.
  function crown(u,v) {
    const a=u*tau
    const bend=-0.047*v**2+0.032*Math.sin(6.9*v)*v**2
    const crease=0.006*Math.cos(a*4+v*6)+0.003*Math.sin(a*7-v*3)
    const r=(0.076+crease)*(1-v**1.35)+0.007*Math.sin(v*13)*(1-v)
    return [Math.sin(a)*r+bend,0.018+0.158*v+crease*0.6+0.012*v*Math.sin(a)*(1-v),
      Math.cos(a)*r*0.88-0.023*Math.sin(v*3)]
  }
  sheet(hat,cotton,64,32,crown)
  const lace=fleece('#f4ead9')
  sheet(hat,lace,76,5,(u,v)=>{
    const p=crown(u,0.02+v*0.119)
    return [p[0]*1.035,p[1],p[2]*1.035]
  })
  for (const row of [0,1,2]) {
    const points=[]
    for(let i=0;i<=216;i++) {
      const u=i/216
      const p=crown(u,0.02+0.058*row+0.018*Math.sin(24*tau*u+row*Math.PI))
      points.push([p[0]*1.054,p[1],p[2]*1.054])
    }
    wire(hat,stitch,0.00165,points,216,5)
  }
  for(let j=0;j<24;j++) {
    const [x,y,z]=crown(j/24,0.073)
    oval(hat,cream,x*1.064,y,z*1.064,0.005,0.006,0.005,8)
  }
}

function cap(shelf) {
  const hat=group(shelf,-0.327,0,0.02)
  hat.name='black cap'
  hat.rotation.y=-0.45
  const wool=fleece('#25232a')
  const piping=paint('#3d393d')
  const dome=(u,v)=>{
    const a=u*tau,r=0.09*Math.cos(v*1.57)*(1+0.018*Math.sin(6*a))
    return [r*Math.sin(a),0.009+0.091*Math.sin(1.57*v),r*Math.cos(a)*1.1]
  }
  sheet(hat,wool,48,20,dome)
  for (let i=0;i<6;i++) wire(hat,piping,0.0009,Array.from({length:12},(_,j)=>dome(i/6,j/11)),14,5)
  const bill=(u,v)=>{
    const t=2*u-1
    return [t*(0.086-0.019*v**5),0.016-0.022*t*t-0.012*v,0.033+v*(0.137-0.029*t*t)]
  }
  sheet(hat,wool,24,12,(u,v)=>bill(1-u,v))
  wire(hat,piping,0.002,Array.from({length:31},(_,i)=>bill(i/30,1)),32)
  rim(hat,wool,0,0.008,0,0.089,0.005).scale.y=1.09
  cylinder(hat,wool,0,0.101,0,0.007,0.004)
  for(const s of [-1,1]) {
    rim(hat,brass,s*0.046,0.056,0.067,0.003,0.001,12).rotation.x=0.58
  }
  sheet(hat,wool,5,22,(u,v)=>[-0.055+0.011*u+0.009*Math.sin(v*6),0.008-v*0.133,0.129+v*0.015])
}

function cheeks(root,x,y,z,r) {
  for(const s of [-1,1]) {
    oval(root,dark,s*x,y,z,r,r*1.28,r*0.54,12)
    oval(root,'#fff9ec',s*x-r*0.14,y+r*0.27,z+r*0.223,r*0.26,r*0.26,r*0.21,8)
    oval(root,'#ef9082',s*x*1.45,y-r*1.1,z-r*0.42,r*1.45,r*0.58,r*0.4,10)
  }
}

export function chick(parent,x,y,z,scale=1) {
  const bird=group(parent,x,y,z)
  bird.scale.setScalar(scale)
  bird.rotation.y=-0.43
  oval(bird,gold,0,0.034,0,0.077,0.069,0.07,24)
  oval(bird,cream,0,0.022,0.023,0.056,0.039,0.027)
  cheeks(bird,0.014,0.039,0.032,0.006)
  oval(bird,'#ef8738',0,0.032,0.036,0.014,0.008,0.009)
  for(const s of [-1,1]) {
    oval(bird,'#efa64b',s*0.016,0.005,0.022,0.018,0.01,0.019)
    oval(bird,gold,s*0.036,0.03,0,0.016,0.027,0.031).rotation.z=s*0.25
    oval(bird,gold,s*0.004,0.067,0,0.009,0.017,0.013).rotation.z=-s*0.4
  }
}

// Reclining navy plush with leaf-green ears, a white bib and stitched eyes.
function sleeper(top) {
  const plush=group(top,-0.084,0.024,0.024)
  plush.name='sleeping plush'
  plush.rotation.y=0.41
  const denim=fleece('#253c73'), sage=fleece('#4a977a')
  oval(plush,denim,-0.034,0.043,0,0.149,0.087,0.115,28)
  oval(plush,cream,-0.024,0.076,0.009,0.101,0.033,0.082,24)
  for(const s of [-1,1]) {
    oval(plush,denim,-0.098,0.033,0.029*s,0.052,0.049,0.055)
    oval(plush,sage,0.025,0.049,s*0.053,0.045,0.042,0.052).rotation.y=s*0.33
    oval(plush,cream,0.006,0.05,s*0.06,0.036,0.035,0.04)
  }
  const head=group(plush,0.065,0.054,0)
  head.rotation.z=-0.28
  head.rotation.x=0.66
  oval(head,sage,0,0,0,0.101,0.1,0.103,26)
  oval(head,cream,0,0.03,0.006,0.081,0.049,0.089,24)
  for (const s of [-1,1]) {
    oval(head,sage,0.045,0.004,s*0.037,0.052,0.038,0.031).rotation.y=-s*0.37
    oval(head,cream,0.056,0.013,s*0.042,0.028,0.025,0.026)
    wire(head,dark,0.0016,[[0.004,0.054,s*0.009],[-0.001,0.052,s*0.017],[0.003,0.049,s*0.024]],9)
  }
  oval(head,dark,-0.011,0.054,0,0.008,0.005,0.01)
  wire(plush,stitch,0.001,[[-0.095,0.067,0.02],[-0.075,0.078,0.021],[-0.062,0.079,0.033]])
}

function bowToy(top) {
  const toy=group(top,-0.673,0,0.164)
  toy.name='bow plush'
  toy.rotation.y=0.47
  const tan=fleece('#e6c193'), red=fleece('#d62232')
  oval(toy,tan,0,0.053,0,0.119,0.106,0.103,26)
  oval(toy,cream,0,0.12,0,0.132,0.109,0.119,28)
  cheeks(toy,0.022,0.122,0.055,0.009)
  oval(toy,dark,0,0.111,0.059,0.012,0.009,0.008)
  const satin=paint('#dc1b2e',{roughness:0.36})
  for(const s of [-1,1]) {
    oval(toy,tan,s*0.048,0.174,-0.007,0.047,0.099,0.039,22).rotation.z=-s*0.57
    oval(toy,cream,s*0.054,0.051,0.029,0.043,0.064,0.038,20).rotation.z=s*0.49
    oval(toy,cream,s*0.032,0.024,0.049,0.052,0.045,0.06,20)
    oval(toy,satin,s*0.039,0.173,0.038,0.076,0.052,0.036,20).rotation.z=s*0.27
    oval(toy,red,s*0.026,0.153,0.05,0.056,0.02,0.018).rotation.z=-s*0.67
  }
  block(toy,satin,0,0.167,0.057,0.029,0.03,0.025,0.01)
}

export function softThings(top) {
  cap(top.getObjectByName('overhead shelf'))
  wizardHat(top)
  bowToy(top)
  sleeper(top)
  chick(top,0.562,0.007,0.205)
}
