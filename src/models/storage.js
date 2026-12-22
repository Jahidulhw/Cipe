import { furniture } from '../config.js'
import { black, block, brass, cylinder, group, mat, metal, oval, rubber, wire } from './kit.js'
import { board, contact } from './finishes.js'
import { books, figure, plush } from './collectibles.js'

function cabinet(root, finish, size, rows) {
  const { w,h,d } = size
  const bodyHeight = h - 0.151
  const row = bodyHeight/rows
  const front = d/2 - 0.025
  contact(root,0,0.002,0,w,d,0.65)
  block(root,'#3d2420',0,(h+0.05)/2,0,w-0.05,h-0.121,d-0.061,0.006)
  for (const side of [-1,1]) {
    for (const z of [-1,1]) board(root,finish,side*(w/2-0.084),0.042,z*(d/2-0.084),0.094,0.084,0.094)
    board(root,finish,side*(w/2-0.035),h/2+0.018,-0.008,0.036,h-0.096,d-0.055)
    board(root,finish,side*(w/2-0.035),h/2+0.018,front,0.046,h-0.09,0.035)
  }
  board(root,finish,0,0.089,0,w-0.015,0.051,d-0.015,0.009)
  board(root,finish,0,h-0.018,0,w,0.036,d,0.009)
  board(root,finish,0,h-0.042,0,w-0.026,0.014,d-0.026)
  for (let i=0; i<rows; i++) {
    const split = i===rows-1
    const width = (w-0.124)/(split?2:1)
    const y = 0.111+(i+0.5)*row
    for (const x of (split?[-width/2,width/2]:[0])) {
      board(root,finish,x,y,front,width-0.006,row-0.008,0.033,0.006)
      board(root,finish,x,y,front+0.016,width-0.04,row-0.04,0.009,0.004)
      for (const dx of (split?[0]:[-width/4,width/4])) {
        const handle = group(root,x+dx,y+0.006,front+0.018)
        for (const s of [-1,1]) {
          cylinder(handle,brass,s*0.05,0,0.004,0.013,0.01).rotation.x = Math.PI/2
        }
        wire(handle,brass,0.005,[[-0.05,0,0.006],[-0.045,-0.008,0.026],[0,-0.015,0.031],[0.045,-0.008,0.026],[0.05,0,0.006]],12)
      }
    }
  }
}

function racer(parent, x,y,z, yaw) {
  const toy = group(parent,x,y,z)
  toy.rotation.y=yaw
  const red = mat('#d4352c')
  const gold = mat('#f0aa32')
  block(toy,black,0,0.035,0,0.282,0.026,0.116,0.007)
  block(toy,red,0.023,0.061,0,0.188,0.054,0.098,0.012)
  block(toy,black,0.026,0.094,0,0.104,0.034,0.084,0.015)
  block(toy,red,-0.082,0.065,0,0.107,0.028,0.055,0.005).rotation.z=0.21
  for (const s of [-1,1]) {
    block(toy,red,0.119,0.101,s*0.028,0.009,0.053,0.008)
    block(toy,gold,0.014,0.067,s*0.05,0.085,0.009,0.002).rotation.z=0.16
    block(toy,'#ffffd6',-0.132,0.042,s*0.034,0.013,0.01,0.02)
    for (const dx of [-0.09,0.09]) {
      cylinder(toy,rubber,dx,0.041,s*0.069,0.041,0.037).rotation.x = Math.PI/2
      cylinder(toy,gold,dx,0.041,s*0.088,0.022,0.005).rotation.x = Math.PI/2
      cylinder(toy,black,dx,0.041,s*0.092,0.011,0.005,0.011,6).rotation.x = Math.PI/2
    }
  }
  block(toy,red,0.122,0.129,0,0.046,0.008,0.16).rotation.z=0.18
  contact(toy,0,0.001,0,0.28,0.155)
}

function shelf(root) {
  const layout = furniture.shelves
  const unit = group(root,layout.x,layout.bottom+0.027/2,layout.z)
  unit.rotation.y = layout.yaw
  const enamel = mat('#f7f1e4')
  const w = 1.956, d = 0.282
  const slab = 0.027
  unit.scale.x = layout.w / w
  // The case rises from the shelf bottom to just under the picture rail.
  const top = layout.top - layout.bottom - slab
  const edge = (x, y, width) => {
    block(unit,enamel,x,y,0,width,slab,d,0.003)
    block(unit,'#d3bbb0',x,y-0.005,d/2,width,0.006,0.002)
  }
  contact(unit,0,top/2,-0.15,w,top+0.13,0.32,true)
  edge(0,0,w)
  edge(0,top,w)
  // Small cubbies at the door end, two wide open shelves beside them.
  const split = -0.485, door = -0.953
  const cubby = (split+door)/2
  const wide = (0.953+split)/2
  edge(wide,0.335,0.953-split)
  for (const y of [top/3, 2*top/3]) edge(cubby,y,split-door)
  for (const x of [door,split,0.05,0.56,0.953]) {
    block(unit,enamel,x,top/2,-0.015,0.023,top,d-0.034,0.003)
  }
  block(unit,enamel,cubby,top/2,-0.015,0.019,top,d-0.034,0.003)
  for (const y of [0.014,0.349]) {
    for (const x of [-0.21,0.30,0.76]) contact(unit,x,y+0.001,-0.02,0.387,0.16,0.28)
  }
  for (const y of [0, top/3, 2*top/3]) {
    for (const x of [(door+cubby)/2,(cubby+split)/2]) contact(unit,x,y+slab/2+0.001,-0.02,0.19,0.16,0.28)
  }
  books(unit,-0.929,0.014,0.011,8,0.215)
  for(let i=0;i<7;i++) {
    figure(unit,-0.403+i*0.139,0.014,0.021,0.18+0.029*(i%3),i,0.27*Math.sin(i*2))
  }
  books(unit,0.607,0.014,0,12,0.228,0.025)
  figure(unit,-0.617,top/3+0.014,0.018,0.224,4)
  books(unit,-0.69,0.014,0.006,4,0.17,0.03)
  books(unit,-0.927,2*top/3+0.014,0.011,6,0.2,0.026)
  books(unit,-0.684,2*top/3+0.014,0.006,5,0.186,0.03)
  for (let i=0;i<3;i++) {
    block(unit,['#213653','#e0ad89','#7b3849'][i],-0.30,0.366+i*0.035,0.018,0.224,0.033,0.16,0.006).rotation.y = i*0.07
    block(unit,'#f9edd9',-0.30,0.367+i*0.035,0.023,0.218,0.023,0.16).rotation.y=i*0.07
  }
  books(unit,-0.121,0.349,-0.012,5,0.246,0.028)
  // The three plushies sit on the top of the case.
  const roof = top + slab/2
  plush(unit,-0.78,roof,0.02,0.21,1,0.38)
  plush(unit,-0.22,roof,0.024,0.209,3,-0.23)
  plush(unit,0.42,roof,0.03,0.156,0,0.12)
  for (const x of [-0.78,-0.22,0.42]) contact(unit,x,roof+0.001,0.02,0.3,0.2,0.3)
  racer(unit,0.305,0.349,0.018,-0.14)
  for(let i=0;i<2;i++) figure(unit,0.686+i*0.15,0.349,0.02,0.234,5+i,-0.18)
}

function plant(root,x,y,z) {
  const pot = group(root,x,y,z)
  cylinder(pot,'#d68d68',0,0.062,0,0.057,0.124,0.084)
  cylinder(pot,'#f5c69c',0,0.115,0,0.088,0.026)
  cylinder(pot,'#3d2f29',0,0.129,0,0.078,0.007)
  for(let i=0;i<19;i++) {
    const s=group(pot)
    s.rotation.y=i*2.4
    const len=0.11+(i%5)*0.027
    const span=0.052+(i%4)*0.03
    wire(s,'#344f2f',0.002,[[0,0.124,0],[span*0.5,0.12+len*0.84,0],[span,0.12+len,0]],5)
    const leaf=oval(s,['#486441','#769252','#356245'][i%3],span,0.12+len,0,0.129,0.015,0.06,12)
    leaf.rotation.z=0.35*Math.sin(i)
    leaf.rotation.x=0.53*Math.cos(i*2)
  }
}

export function addStorage(scene,wood) {
  const big = furniture.dresser
  const main = group(scene,big.x,0,big.z)
  main.rotation.y=big.yaw
  main.scale.setScalar(big.scale ?? 1)
  cabinet(main,wood.honey,big,5)
  const top=big.h
  plush(main,-0.365,top,-0.066,0.28,3,0.32)
  plush(main,-0.086,top,-0.101,0.251,4,0.15)
  racer(main,-0.213,top,0.115,0.20)
  for (let i=0;i<4;i++) {
    figure(main,0.087+i*0.123,top,-0.076+i%2*0.131,0.193+0.026*(i%2),3+i,0.37)
  }
  books(main,0.252,top,-0.16,9,0.158)
  shelf(scene)
  const small=furniture.vanity
  const side=group(scene,small.x,0,small.z)
  side.rotation.y=small.yaw
  side.scale.setScalar(small.scale ?? 1)
  cabinet(side,wood.cherry,small,4)
  const y=small.h
  plant(side,-0.274,y,-0.039)
  block(side,wood.espresso,0.088,y+0.013,0.035,0.328,0.026,0.222,0.012)
  for (const [i,color] of ['#958cbe','#f5e2cb','#f79567','#81aab1','#f6cabc'].entries()) {
    const a = (i%3)*0.086+0.003
    const b = i<3?-0.009:0.084
    const height = [0.17,0.216,0.106,0.087,0.068][i]
    cylinder(side,color,a,y+0.026+height/2,b,0.035,height,0.029)
    cylinder(side,metal,a,y+0.045+height,b,0.021,0.038)
    cylinder(side,'#f6f1ea',a,y+0.026+height/2,b,0.034,0.044)
  }
  plush(side,0.339,y,0.096,0.164,5,-0.3)
  books(side,0.28,y,-0.1,5,0.17)
}
