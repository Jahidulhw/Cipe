import { DoubleSide, MeshBasicMaterial } from 'three'
import { furniture } from '../config.js'
import { black, block, brass, cylinder, group, metal, noise, oval, paint, plane, printed, rubber, sheet, turned, wire } from './kit.js'
import { board } from './finishes.js'
import { fleece, lacquer, nickel, plastic, rim } from './deskFinish.js'
import { chick, softThings } from './deskSoft.js'

function book(parent,x,y,z,w,h,d,color,angle) {
  const cover=group(parent,x,y,z)
  cover.rotation.y=angle
  block(cover,'#ccc5ad',0,h/2,0,w-0.003,h-0.003,d-0.004)
  for(const side of [0.001,h-0.001]) block(cover,color,0,side,0,w,0.002,d)
  block(cover,color,0,h/2,d/2-0.002,w,h,0.004,0.0015)
  for (let j=0;j<3;j++) block(cover,'#bea579',-w/2+0.008+j*0.005,h/2,d/2,0.0018,h*0.84,0.0007)
  return cover
}

function label(parent,x,y,z,w,h,ink,bg,title,sub) {
  const map=printed(384,208,(ctx,a,b)=>{
    ctx.fillStyle=bg
    ctx.fillRect(0,0,a,b)
    ctx.strokeStyle=ink
    ctx.lineWidth=4
    ctx.strokeRect(11,11,a-22,b-22)
    ctx.fillStyle=ink
    ctx.textAlign='center'
    ctx.font='bold 53px Georgia'
    ctx.fillText(title,a/2,102)
    ctx.font='bold 21px Segoe UI'
    ctx.fillText(sub,a/2,153)
  })
  return plane(parent,paint('#fff',{map}),w,h,x,y,z)
}

export function sideShelf(top,oak) {
  const {x,z,w,d,height} = furniture.desk.side
  const shelf=group(top,x,height,z)
  shelf.name='side shelf'
  board(shelf,oak,0,-0.015,0,w,0.02,d,0.004)
  block(shelf,'#393539',0,-0.003,0,w+0.004,0.006,d+0.004,0.002)
  for(const s of [-1,1]) {
    const end=s*(w/2-0.01)
    block(shelf,'#27252b',end,-height/2,-0.087,0.019,height,0.024,0.003)
    block(shelf,'#393942',end,-height/2,0.099,0.015,height,0.017,0.002)
  }
  // The dark strap folds over the far edge and hangs down the outside.
  const strap=paint('#24232b',{side:DoubleSide})
  sheet(shelf,strap,5,40,(u,v)=>[-0.094-0.05*Math.sin(Math.min(1,v*13)*1.57),
    0.006-0.524*v**1.42,0.035+u*0.046+0.014*Math.sin(v*7)])
  block(shelf,black,-0.145,-0.426,0.056,0.028,0.071,0.057,0.009)
  book(shelf,0,0,0,0.234,0.022,0.168,'#353839',-0.027)
  book(shelf,0.005,0.022,0.006,0.22,0.015,0.143,'#6a6a6b',0.05)
  const clock=group(shelf,-0.023,0.037,0.014)
  block(clock,'#4b4644',0,0.024,0,0.155,0.047,0.086,0.009)
  block(clock,black,0,0.025,0.043,0.126,0.032,0.002,0.001)
  const time=printed(256,60,(ctx,w,h)=>{
    ctx.fillStyle='#211a20'
    ctx.fillRect(0,0,w,h)
    ctx.fillStyle='#fd4532'
    ctx.font='bold 54px Consolas'
    ctx.fillText('12:48',47,48)
  })
  plane(clock,new MeshBasicMaterial({map:time}),0.119,0.027,0,0.025,0.0442)
  chick(shelf,-0.031,0.085,0.015,1.19)
  const hub=group(shelf,0.085,0.039,0.023)
  hub.rotation.y=0.23
  block(hub,plastic,0,0.014,0,0.053,0.027,0.087,0.005)
  for(let i=-1;i<=1;i++) block(hub,black,i*0.014,0.014,0.044,0.009,0.005,0.001)
  wire(shelf,plastic,0.0022,[[0.088,0.055,0.004],[0.132,0.054,0.019],[0.151,0.051,0.008],
    [0.14,0.06,-0.037],[0.13,0.113,-0.074],[0.125,0.176,-0.092],[0.125,0.22,-0.095]],36)

  const upper=top.getObjectByName('overhead shelf')
  const atlas=book(upper,0.272,0,0.002,0.278,0.029,0.163,'#242934',0.02)
  const notes=book(upper,0.256,0.029,0.011,0.252,0.021,0.158,'#786454',-0.059)
  const spines=printed(768,128,(ctx,w,h)=>{
    ctx.textAlign='center'
    ctx.fillStyle='#e4c28a'
    ctx.font='bold 39px Georgia'
    ctx.fillText('T H E   S T A R   A T L A S',w/2,78)
  })
  plane(atlas,paint('#ffffff',{map:spines,alphaTest:0.4}),0.198,0.027,0,0.014,0.0817)
  for (const x of [0.089,0.092]) block(notes,'#d1ab7c',x,0.01,0.079,0.001,0.019,0.0005)
}

function supplies(top) {
  const pump=group(top,-0.628,0,-0.118)
  pump.rotation.y=0.26
  block(pump,plastic,0,0.09,0,0.105,0.18,0.071,0.023)
  const blue=paint('#1d549f',{roughness:0.32})
  cylinder(pump,plastic,0,0.177,0,0.035,0.021,0.022)
  cylinder(pump,blue,0,0.195,0,0.017,0.024)
  cylinder(pump,plastic,0,0.215,0,0.006,0.021)
  block(pump,blue,0,0.227,0.013,0.028,0.013,0.062,0.005)
  block(pump,blue,0,0.224,0.041,0.015,0.014,0.012,0.005)
  block(pump,'#94bb53',0,0.104,0.0358,0.085,0.055,0.001)
  label(pump,0,0.107,0.0365,0.079,0.039,'#f7f1df','#1c5685','SOFT','DAILY LOTION')
  const jar=group(top,-0.649,0,0.035)
  turned(jar,paint('#894a32'),[[0,0],[0.039,0],[0.043,0.004],[0.046,0.105],[0.044,0.11],
    [0.041,0.11],[0.041,0.097],[0,0.091]],0,0,0)
  rim(jar,nickel,0,0.109,0,0.044,0.002)
  const rand=noise(778)
  for(let j=0;j<17;j++) {
    const a=j*2.4, r=0.032*Math.sqrt((j+1)/17)
    const pen=group(jar,Math.cos(a)*r,0.088,Math.sin(a)*r)
    pen.rotation.x=0.34*Math.sin(a)
    pen.rotation.z=-0.32*Math.cos(a)
    const h=0.058+rand()*0.075
    cylinder(pen,['#3b4556','#aa4241','#edb33b','#22202d','#305580'][j%5],0,h/2,0,0.0044,h,0.0044,9)
    if(j%3===2) {
      cylinder(pen,'#efc88f',0,h+0.007,0,0.0044,0.014,0.001,9)
      cylinder(pen,black,0,h+0.015,0,0.0012,0.003,0.00015,8)
    } else {
      cylinder(pen,metal,0,h-0.012,0,0.0047,0.004,0.0047,10)
      block(pen,metal,0.0054,h-0.014,0,0.0012,0.023,0.002)
    }
  }
  const flask=group(top,-0.558,0,0.075)
  turned(flask,lacquer,[[0,0],[0.032,0],[0.036,0.006],[0.036,0.166],[0.033,0.174],
    [0.026,0.18],[0.024,0.185],[0,0.185]],0,0,0,36)
  cylinder(flask,black,0,0.193,0,0.028,0.021)
  rim(flask,metal,0,0.182,0,0.026,0.0016)
  wire(flask,lacquer,0.0045,[[0,0.193,-0.024],[0,0.223,-0.026],[0,0.227,0.003],[0,0.2,0.012]])
  wire(flask,brass,0.0017,[[-0.015,0.096,0.033],[0,0.127,0.036],[0.014,0.098,0.034],
    [0,0.084,0.036],[-0.006,0.094,0.036],[0,0.108,0.036]])
  const tape=group(top,-0.556,0,-0.041)
  for(let j=0;j<2;j++) {
    const y=j*0.034
    turned(tape,j?black:metal,[[0.027,y],[0.042,y],[0.042,y+0.034],[0.027,y+0.034],[0.027,y]],0,0,0)
  }
}

function stationery(top) {
  const paper=printed(256,360,(ctx,w,h)=>{
    ctx.fillStyle='#fff5d9'
    ctx.fillRect(0,0,w,h)
    ctx.fillStyle='#64839d'
    for(let i=1;i<19;i++) ctx.fillRect(0,i*19,w,1)
    ctx.fillStyle='#e09797'
    ctx.fillRect(25,0,1,h)
    ctx.fillStyle='#4e5358'
    ctx.font='italic 14px Segoe Print'
    for (const [j,name] of ['mic levels','- check scene 2','- music','- water!'].entries()) ctx.fillText(name,34,53+j*19)
  })
  for(const [x,z,angle] of [[-0.29,0.024,0.53],[-0.238,0.051,-0.11],[0.547,0.123,0.42],[0.591,0.162,-0.22]]) {
    const stack=group(top,x,0,z)
    stack.rotation.y=angle
    for(let i=0;i<4;i++) block(stack,['#acd7d8','#f2eee5','#cdc7aa','#fff8df'][i],0,i*0.001+0.0005,0,0.124,0.001,0.166).rotation.y=0.06*(3-i)
    plane(stack,paint('#fff',{map:paper}),0.123,0.165,0,0.0042,0).rotation.x=-Math.PI/2
  }
  book(top,-0.363,0,0.049,0.211,0.027,0.153,'#344451',-0.11)
  book(top,-0.346,0.027,0.06,0.203,0.02,0.132,'#6d412a',0.22)
  book(top,-0.091,0,0.026,0.221,0.014,0.114,'#233930',0.136)
  book(top,-0.079,0.014,0.02,0.204,0.011,0.118,'#2a2e44',-0.145)
  cylinder(top,'#a02c3f',-0.364,0.073,0.056,0.061,0.052)
  const tin=group(top,-0.57,0,0.226)
  tin.rotation.y=0.19
  block(tin,black,0,0.029,0,0.085,0.058,0.087,0.007)
  block(tin,metal,0,0.059,0,0.086,0.008,0.088,0.003)
  label(tin,0,0.0634,0,0.081,0.081,'#f1d797','#994727','EMBER','CARD DECK').rotation.x=-Math.PI/2
  const box=group(top,-0.208,0.004,0.119)
  box.rotation.y=-0.281
  block(box,'#d59554',0,0.023,0,0.077,0.046,0.042,0.003)
  label(box,0,0.023,0.0212,0.067,0.036,'#844539','#f4d6a1','OAT','HONEY')
  for(let j=0;j<2;j++) {
    const marker=group(top,-0.23,0.006,0.234+j*0.018)
    marker.rotation.y=0.164+j*0.16
    cylinder(marker,j?metal:plastic,0,0,0,0.0056,0.066).rotation.z=Math.PI/2
    cylinder(marker,black,-0.03,0,0,0.0063,0.022).rotation.z=Math.PI/2
    cylinder(marker,j?brass:black,0.027,0,0,0.006,0.007).rotation.z=Math.PI/2
  }
  rim(top,metal,-0.32,0.002,0.191,0.018,0.0016)
  block(top,nickel,-0.29,0.003,0.191,0.044,0.003,0.011,0.001)
  wire(top,black,0.0035,[[-0.318,0.011,0.181],[-0.37,0.012,0.158],[-0.427,0.007,0.18],
    [-0.426,0.006,0.219],[-0.424,0.005,0.196],[-0.374,0.013,0.178],[-0.316,0.007,0.201]],32)
}

// Creased fabric and receipts tucked behind the objects, especially visible
// at seated eye level in the gaps under the screens.
function looseEnds(top) {
  const linen=fleece('#f3e6ca')
  const rand=noise(824)
  for (const [x,z] of [[-0.185,0.044],[0.37,-0.009]]) {
    const cloth=group(top,x,0.015,z)
    cloth.rotation.y=0.56
    sheet(cloth,linen,32,24,(u,v)=>{
      const a=2*u-1,b=2*v-1
      const crease=0.007*Math.sin(16*u+v*3)+0.008*Math.cos(13*v+u*4)
      return [a*0.058+0.009*Math.sin(8*v),0.034*(1-a*a)*(1-b*b)+crease+0.009*u,
        -b*0.047+0.008*Math.sin(u*9)]
    })
  }
  for (const [x,z,a] of [[-0.29,0.146,-0.19],[-0.352,0.163,0.37],[0.547,0.205,0.219]]) {
    const receipt=group(top,x,0.006,z)
    receipt.rotation.y=a
    sheet(receipt,plastic,9,12,(u,v)=>[(u-0.5)*0.064,0.003*(2*v-1)**4+rand()*0.0006,(0.5-v)*0.084])
    for(let j=0;j<6;j++) block(receipt,'#756f67',0,0.0009,-0.019+j*0.006,0.026+rand()*0.016,0.0004,0.0016)
  }
  const glass=paint('#c7e0de',{transparent:true,opacity:0.48,roughness:0.15,side:DoubleSide})
  for (const [x,z,y] of [[0.706,0.034,0],[0.638,0.133,0.004]]) {
    const vial=group(top,x,y,z)
    turned(vial,glass,[[0,0],[0.018,0],[0.021,0.003],[0.021,0.041],[0.017,0.045],
      [0.009,0.049],[0.009,0.054]],0,0,0)
    cylinder(vial,nickel,0,0.059,0,0.012,0.012)
    cylinder(vial,plastic,0,0.067,0,0.007,0.005)
    cylinder(vial,'#808c9e',0,0.015,0,0.018,0.023)
  }
  const buds=group(top,0.664,-0.008,0.256)
  buds.rotation.y=0.2
  block(buds,plastic,0,0.027,0,0.059,0.025,0.037,0.012)
  block(buds,'#858584',0,0.026,0.018,0.044,0.0008,0.001)
  block(buds,'#57906a',0,0.023,0.0186,0.002,0.002,0.001)
}

function figures(top) {
  // A tiny amber sprout, a spiny forest snail and a bronze knight.
  const sprout=group(top,-0.394,0.025,0.213)
  oval(sprout,'#ffb624',0,0.024,0,0.049,0.051,0.042,22)
  oval(sprout,'#ffde8d',0,0.012,0.013,0.032,0.021,0.019)
  for(const s of [-1,1]) {
    oval(sprout,'#597e38',s*0.01,0.052,0,0.015,0.026,0.012).rotation.z=-s*0.86
    oval(sprout,lacquer,s*0.009,0.029,0.019,0.005,0.007,0.003)
    oval(sprout,'#c66f25',s*0.009,0.002,0.006,0.016,0.008,0.026)
  }
  cylinder(top,black,-0.394,0.012,0.213,0.026,0.024)
  const snail=group(top,-0.348,0,0.245)
  snail.rotation.y=-0.87
  oval(snail,'#daa136',0,0.009,0,0.037,0.018,0.078,20)
  oval(snail,'#327056',0,0.026,-0.008,0.05,0.046,0.05,22)
  for(let i=0;i<11;i++) {
    const a=i*2.4,r=Math.sqrt(i/11)
    const spine=group(snail,0,0.026,-0.008)
    spine.rotation.y=a
    spine.rotation.z=r*1.4
    cylinder(spine,'#f9e2b5',0,0.026,0,0.0053,0.012,0.0004,9)
  }
  for(const s of [-1,1]) {
    cylinder(snail,'#ffc544',s*0.009,0.018,0.028,0.003,0.022)
    oval(snail,black,s*0.009,0.029,0.028,0.007,0.008,0.008)
  }
  const knight=group(top,-0.235,0,0.18)
  knight.rotation.y=-0.31
  cylinder(knight,black,0,0.003,0,0.022,0.006)
  cylinder(knight,'#793521',0,0.024,0,0.014,0.033,0.012)
  oval(knight,brass,0,0.049,0,0.036,0.035,0.032)
  block(knight,black,0,0.049,0.015,0.024,0.006,0.004,0.001)
  oval(knight,'#d46b24',0,0.067,-0.006,0.008,0.015,0.033)
  for (const s of [-1,1]) {
    oval(knight,brass,s*0.014,0.032,0,0.011,0.022,0.015).rotation.z=s*0.47
    oval(knight,metal,s*0.006,0.009,0.006,0.011,0.01,0.018)
  }
}

export function deskClutter(top) {
  supplies(top)
  stationery(top)
  looseEnds(top)
  figures(top)
  softThings(top)
}
