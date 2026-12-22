import { DoubleSide } from 'three'
import { furniture } from '../config.js'
import { black, block, cylinder, group, metal, noise, oval, paint, printed, turned, wire } from './kit.js'
import { nickel, rim } from './deskFinish.js'

function teaPrint(ctx,w,h) {
  const rand = noise(234)
  const ink = '#1d2a30', cream = '#ffefcd', green = '#17453e'
  function circle(x,y,r,c) {
    ctx.fillStyle=c
    ctx.beginPath()
    ctx.arc(x,y,r,0,Math.PI*2)
    ctx.fill()
  }
  function caption(text,y,font,color) {
    ctx.textAlign='center'
    ctx.fillStyle=color
    ctx.font=font
    ctx.fillText(text,w/2,y)
  }
  ctx.fillStyle='#b2202b'
  ctx.fillRect(0,0,w,h)
  for (let i=0;i<260;i++) {
    ctx.fillStyle=i%2 ? '#77192477' : '#f8583155'
    ctx.beginPath()
    ctx.ellipse(rand()*w,rand()*h,5,17,rand()*6,0,Math.PI*2)
    ctx.fill()
  }
  for (const [start,count] of [[0,5],[704,2]]) {
    for (let j=0;j<count;j++) {
      for (let i=0;i<44;i++) {
        ctx.fillStyle=(i+j)%2 ? ink : cream
        ctx.fillRect(i*w/44,start+j*20,w/44+0.6,20)
      }
    }
  }
  for (const y of [102,111,691,700]) {
    ctx.fillStyle='#ebbd73'
    ctx.fillRect(0,y,w,4)
  }
  const x=w/2
  for (const s of [-1,1]) {
    for (let i=0;i<9;i++) {
      ctx.fillStyle=i%2 ? '#438764' : green
      ctx.beginPath()
      ctx.ellipse(x+s*(104+rand()*61),448+i*14,19,73,s*(i%2+0.49),0,Math.PI*2)
      ctx.fill()
    }
  }
  circle(x,457,125,green)
  circle(x,457,116,cream)
  circle(x,457,101,'#ef9840')
  circle(x,457,89,'#ffcc72')
  for (let i=0;i<9;i++) {
    ctx.fillStyle='#e55539'
    ctx.beginPath()
    ctx.moveTo(x,457)
    ctx.arc(x,457,81,i*0.698+0.044,(i+1)*0.698-0.044)
    ctx.fill()
  }
  circle(x,457,11,cream)
  caption('S U N  B R E W E D',158,'bold 23px Georgia',cream)
  caption('Canyon',295,'italic bold 128px Georgia',ink)
  caption('Canyon',286,'italic bold 128px Georgia',cream)
  caption('ICED  TEA',341,'bold 46px Georgia',cream)
  caption('Blood Orange',616,'italic bold 50px Georgia',cream)
  caption('BLACK TEA     •     680 mL',663,'bold 21px Arial',cream)
  ctx.fillStyle=cream
  ctx.fillRect(51,141,184,381)
  ctx.fillRect(826,445,144,188)
  ctx.fillStyle=ink
  ctx.textAlign='left'
  ctx.font='bold 17px Arial'
  ctx.fillText('Nutrition Facts',58,169)
  for (let j=0;j<23;j++) {
    const y=180+j*14
    if (j%3===0) ctx.fillRect(60,y,163,3)
    else {
      ctx.fillRect(60,y,55+rand()*65,4)
      ctx.fillRect(196,y,25,4)
    }
  }
  for(let i=833;i<961;i+=4) ctx.fillRect(i,454,rand()*3+0.5,153)
}

function tea(top) {
  const { x,z } = furniture.desk.tea
  const can = group(top,x,0,z)
  can.name = 'iced tea'
  can.rotation.y = -0.27
  const red = paint('#ae2025',{metalness:0.29,roughness:0.3})
  const label = paint('#fff',{map:printed(1024,768,teaPrint),roughness:0.33,metalness:0.23})
  // Rolled seams, shoulder, recessed lid, score line and a lifted tab.
  turned(can,red,[[0.026,0.002],[0.029,0.002],[0.032,0.004],[0.036,0.008],[0.0364,0.011],
    [0.0364,0.181],[0.036,0.184],[0.032,0.189],[0.029,0.192],[0.029,0.194]],0,0,0,48)
  turned(can,label,[[0.03655,0.009],[0.03655,0.183]],0,0,0,64).rotation.y=Math.PI
  rim(can,metal,0,0.0015,0,0.028,0.0015,48)
  turned(can,nickel,[[0.03,0.192],[0.031,0.193],[0.031,0.195],[0.03,0.196],[0.028,0.196],
    [0.027,0.195],[0.026,0.192],[0.024,0.191],[0.022,0.192],[0,0.192]],0,0,0,56)
  rim(can,metal,0,0.192,0,0.022,0.00062)
  oval(can,black,0,0.1921,0.011,0.021,0.00065,0.016,28)
  const tab = group(can,0,0.193,0)
  tab.rotation.x=0.19
  const loop = rim(tab,nickel,0,0,-0.009,0.0058,0.00185)
  loop.scale.y=1.42
  block(tab,nickel,0,0,0.001,0.013,0.0024,0.01,0.0011)
  cylinder(tab,metal,0,0.001,0,0.0022,0.0016)
  const bead = paint('#d58069',{roughness:0.14,metalness:0.38})
  const rand=noise(168)
  for(let i=0;i<49;i++) {
    const a=rand()*6.28, r=0.00052+rand()**3*0.0016
    oval(can,bead,0.0364*Math.cos(a),0.012+rand()*0.16,0.0364*Math.sin(a),r,r*1.4,r,7)
  }
}

function noodles(top) {
  const bowl=group(top,0.024,0,0.188)
  bowl.name='noodle bowl'
  const porcelain=paint('#fff7df',{roughness:0.27})
  turned(bowl,porcelain,[[0,0.004],[0.033,0.004],[0.034,0.0004],[0.039,0],[0.041,0.002],
    [0.041,0.007],[0.044,0.009],[0.051,0.011],[0.061,0.017],[0.071,0.025],[0.08,0.037],
    [0.087,0.052],[0.091,0.068],[0.092,0.073],[0.091,0.075],[0.088,0.076],[0.086,0.074],
    [0.083,0.06],[0.078,0.046],[0.071,0.035],[0.06,0.024],[0.05,0.019],[0.038,0.016],[0,0.015]],0,0,0,64)
  const broth=paint('#ffe1a1',{roughness:0.26,emissive:'#986632'})
  cylinder(bowl,broth,0,0.04,0,0.068,0.006,0.0768,52)
  const rand=noise(425)
  const noodle=paint('#f7cf82',{roughness:0.31,emissive:'#7a522e'})
  for(let i=0;i<23;i++) {
    const a=rand()*6.28, r=0.015+rand()*0.034, path=[]
    const dx=(rand()-0.5)*0.034,dz=(rand()-0.5)*0.03
    for(let j=0;j<=16;j++) {
      const theta=a+j*0.19, radius=r+Math.sin(j*1.4+a)*0.005
      path.push([dx+radius*Math.cos(theta),0.043+0.0025*Math.sin(j*0.9+i)+0.002*(1-r/0.05),dz+radius*Math.sin(theta)])
    }
    wire(bowl,noodle,0.0013,path,29,6)
  }
  for(let i=0;i<62;i++) {
    const a=rand()*6.28, r=0.066*Math.sqrt(rand())
    const color=['#8b903d','#e7ac49','#b96d3a','#f6d47c'][i%4]
    oval(bowl,color,r*Math.cos(a),0.0434+rand()*0.001,r*Math.sin(a),0.002+rand()*0.005,0.0016,0.003,7).rotation.y=a
  }
  rim(bowl,paint('#ecc786'),0,0.044,0,0.076,0.0011,52)
  const oil=paint('#daa557',{roughness:0.09})
  for(let i=0;i<40;i++) {
    const a=rand()*6.28, r=0.048+0.026*rand(), width=0.001+0.005*rand()**2
    oval(bowl,oil,r*Math.cos(a),0.043,r*Math.sin(a),width,0.0005,width,8)
  }
}

function shaker(top) {
  const bottle=group(top,-0.478,0,0.23)
  bottle.name='green bottle'
  const clear=paint('#8ed719',{roughness:0.09,metalness:0.21,transparent:true,opacity:0.52,side:DoubleSide,depthWrite:false})
  const lid=paint('#75be0b',{roughness:0.28})
  const olive=paint('#487e05',{roughness:0.41})
  turned(bottle,clear,[[0,0],[0.039,0],[0.044,0.003],[0.045,0.01],[0.0475,0.139],
    [0.0475,0.162],[0.045,0.17],[0.039,0.175],[0.039,0.193]],0,0,0,44)
  turned(bottle,paint('#40840a',{roughness:0.12,metalness:0.25}),[[0,0.006],[0.039,0.006],[0.041,0.008],
    [0.044,0.095],[0.043,0.098],[0,0.096]],0,0,0,40)
  for(const y of [0.008,0.017,0.158,0.172,0.177]) rim(bottle,clear,0,y,0,y<0.17?0.045:0.041,0.0015)
  for(let i=0;i<12;i++) block(bottle,olive,0,0.035+i*0.009,0.046, i%3 ? 0.005 : 0.011,0.001,0.0016)
  turned(bottle,lid,[[0.04,0.18],[0.044,0.18],[0.045,0.182],[0.045,0.199],[0.043,0.203],
    [0.039,0.205],[0.036,0.201],[0,0.2]],0,0,0,44)
  for(let i=0;i<52;i++) {
    const a=i*6.283/52
    cylinder(bottle,olive,0.0448*Math.cos(a),0.192,0.0448*Math.sin(a),0.00063,0.011,0.00063,6)
  }
  cylinder(bottle,olive,0,0.203,-0.024,0.014,0.009)
  cylinder(bottle,lid,0,0.209,-0.024,0.013,0.006)
  wire(bottle,lid,0.005,[[-0.036,0.197,0],[-0.031,0.219,0.005],[0,0.225,0.011],
    [0.031,0.219,0.005],[0.036,0.197,0]],26,10)
}

export function refreshments(top) {
  tea(top)
  noodles(top)
  shaker(top)
}
