import { MeshBasicMaterial, PointLight } from 'three'
import { furniture } from '../config.js'
import { black, block, brass, cylinder, group, metal, noise, oval, paint, place, plane, printed, rubber, turned, wire } from './kit.js'
import { board, contact } from './finishes.js'
import { monitors } from './screens.js'
import { plush } from './collectibles.js'

function keyboard(desk) {
  const kb=group(desk,-0.071,0.01,0.252)
  kb.rotation.x=0.06
  kb.rotation.y=-0.043
  block(kb,black,0,0.009,0,0.441,0.018,0.15,0.006)
  const key = paint('#393642',{roughness:0.58})
  const colors = ['#fa6da2','#e790ff','#b98cff','#7ab8f9','#59dcce','#6ef29a','#dece5d']
  const leds=colors.map(color=>new MeshBasicMaterial({color}))
  const width=0.0199
  for(let j=0;j<6;j++) {
    const z=(j-2.5)*0.0219-(j?0:0.004)
    for(let i=0;i<21;i++) {
      const span=(j===5 && i===4)?6:(i===0&&j>=2 || i===12&&j>1)?2:1
      const x=(i-10+(span-1)/2)*width
      const m=leds[Math.floor(i/3)]
      block(kb,m,x,0.018,z,span*width-0.001,0.005,0.021)
      block(kb,i===0&&!j?'#993864':key,x,0.024,z,span*width-0.002,0.011,0.018,0.002)
      block(kb,m,x,0.0297,z-0.001,0.004,0.0006,0.0016)
      i+=span-1
    }
  }
  wire(desk,rubber,0.0028,[[-0.24,0.034,0.19],[-0.208,0.017,0.064],[-0.089,0.017,-0.017],[-0.06,0.011,-0.26]])
  const pad=printed(1024,384,(ctx,w,h)=>{
    ctx.fillStyle='#242031'
    ctx.fillRect(0,0,w,h)
    for (let i=0;i<29;i++) {
      ctx.strokeStyle=i%4?'#575076':'#9b6193'
      ctx.beginPath()
      ctx.moveTo(0,i*14)
      ctx.bezierCurveTo(380,i*9,696,620-i*11,1024,i*13)
      ctx.stroke()
    }
  })
  block(desk,'#24212a',0,0.003,0.171,0.846,0.005,0.328,0.003)
  plane(desk,paint('#ffffff',{map:pad}),0.842,0.323,0,0.006,0.171).rotation.x=-Math.PI/2
  const mouse=group(desk,0.283,0.007,0.224)
  mouse.rotation.y=0.12
  oval(mouse,black,0,0.017,0,0.074,0.039,0.123)
  for (const s of [-1,1]) oval(mouse,'#38343d',s*0.016,0.024,-0.014,0.031,0.022,0.083)
  cylinder(mouse,leds[1],0,0.032,-0.031,0.009,0.009).rotation.z=Math.PI/2
  wire(desk,black,0.002,[[0.276,0.023,0.176],[0.229,0.016,0.082],[0.081,0.014,0.043],[0.063,0.014,-0.261]])
}

function can(desk) {
  const label = printed(512,320,(ctx,w,h)=>{
    ctx.fillStyle='#5cc6af'
    ctx.fillRect(0,0,w,h)
    ctx.fillStyle='#153036'
    for(let i=0;i<70;i++) {
      ctx.save()
      ctx.translate(i*37%w,i*83%h)
      ctx.rotate(i*2)
      ctx.fillRect(0,0,4,23)
      ctx.restore()
    }
    ctx.fillStyle='#ff8375'
    ctx.beginPath()
    ctx.arc(256,158,116,0,Math.PI*2)
    ctx.fill()
    ctx.fillStyle='#1f2834'
    ctx.textAlign='center'
    ctx.font='italic 900 88px Georgia'
    ctx.fillText('Drift',256,163)
    ctx.font='bold 21px Segoe UI'
    ctx.fillText('PEACH    /    TEA',256,205)
  })
  const root=group(desk,-0.394,0.007,0.19)
  cylinder(root,paint('#fff',{map:label,roughness:0.4}),0,0.08,0,0.035,0.143,0.035,40)
  turned(root,metal,[[0,0],[0.029,0],[0.0345,0.009],[0.0345,0.15],[0.03,0.159],[0.031,0.162],[0,0.162]],0,0,0,36)
  oval(root,black,0,0.163,0.009,0.014,0.002,0.019)
  oval(root,metal,0,0.165,-0.005,0.011,0.002,0.022)
}

function accessories(desk) {
  can(desk)
  const bowl=group(desk,0.527,0.003,0.181)
  const ceramic=paint('#ffefd7',{roughness:0.35})
  turned(bowl,ceramic,[[0,0],[0.042,0],[0.046,0.006],[0.045,0.011],[0.073,0.032],
    [0.088,0.063],[0.092,0.091],[0.088,0.094],[0.084,0.091],[0.079,0.066],[0.065,0.036],[0.038,0.019],[0,0.017]],0,0,0,40)
  cylinder(bowl,'#c78044',0,0.042,0,0.068,0.009,0.071)
  for(let i=0;i<9;i++) oval(bowl,['#e6af54','#91a35b','#dd873c'][i%3],Math.cos(i*2.4)*0.04,0.046,Math.sin(i*2.4)*0.049,0.022,0.009,0.019)
  oval(bowl,metal,0.025,0.048,0,0.057,0.008,0.036)
  block(bowl,metal,0.09,0.102,0,0.168,0.006,0.013,0.002).rotation.z=0.674
  contact(desk,0.528,0.001,0.18,0.115,0.102)
  const rand=noise(848)
  const cup=group(desk,-0.635,0,-0.205)
  cylinder(cup,'#2e3742',0,0.065,0,0.049,0.127,0.056)
  cylinder(cup,brass,0,0.128,0,0.058,0.006)
  cylinder(cup,black,0,0.131,0,0.053,0.002)
  for(let i=0;i<12;i++) {
    const pen=group(cup,rand()*0.041-0.021,0.066,rand()*0.04-0.018)
    pen.rotation.x=rand()*0.58-0.29
    pen.rotation.z=rand()*0.58-0.29
    const length=0.104+rand()*0.072
    cylinder(pen,['#b94449','#eaa049','#27353e','#328192'][i%4],0,length/2,0,0.005,length,0.005,8)
    cylinder(pen,metal,0,length,0,0.005,0.016)
  }
  const headset=group(desk,-0.571,0.047,0.104)
  headset.rotation.z=0.074
  headset.rotation.y=-0.47
  const band=Array.from({length:17},(_,i)=>[0.096*Math.cos(i*Math.PI/16),0,-0.124*Math.sin(i*Math.PI/16)])
  wire(headset,black,0.016,band,30)
  wire(headset,'#4e435b',0.004,band.map(([x,y,z])=>[x,y+0.015,z]),30)
  for (const s of [-1,1]) {
    oval(headset,rubber,0.077*s,0,0.017,0.047,0.085,0.108)
    oval(headset,black,0.105*s,0,0.017,0.027,0.09,0.1)
  }
  wire(headset,rubber,0.0025,[[0.1,0,0.015],[0.13,-0.03,0.152],[-0.069,-0.034,0.182],[-0.21,-0.03,0.126]])
  plush(desk,0.63,0,-0.215,0.165,3,-0.23)
  block(desk,'#e4e3da',0.467,0.024,-0.035,0.192,0.044,0.11,0.014)
  block(desk,'#494652',0.467,0.03,0.021,0.128,0.007,0.001)
  for(let i=0;i<4;i++) {
    const note=block(desk,['#fff3b6','#79bfe0','#f8afbd','#f9edac'][i],0.634+i*0.009,0.002+i*0.001,0.029+i*0.01,0.083,0.001,0.074)
    note.rotation.y=i*0.23
  }
}

function tower(base) {
  block(base,black,0,0.236,0,0.204,0.434,0.406,0.009)
  block(base,'#222434',0,0.237,0.203,0.194,0.423,0.017,0.013)
  for(let i=0;i<3;i++) {
    const y=0.117+i*0.125
    cylinder(base,rubber,0,y,0.213,0.061,0.006).rotation.x=Math.PI/2
    const ring=new MeshBasicMaterial({color:['#6a70fc','#a47bec','#ec71ad'][i]})
    turned(base,ring,[[0.05,0],[0.052,0.005],[0.056,0.005],[0.058,0]],0,y,0.219,40).rotation.x=Math.PI/2
    for (let j=0;j<7;j++) {
      const blade=group(base,0,y,0.218)
      blade.rotation.z=j*Math.PI*2/7
      oval(blade,'#414157',0,0.027,0,0.021,0.047,0.006,10).rotation.z=0.45
    }
    cylinder(base,black,0,y,0.221,0.017,0.009).rotation.x=Math.PI/2
  }
  for(const x of [-0.074,0.074]) block(base,black,x,0.012,0,0.021,0.024,0.366)
}

export function addDesk(root,wood) {
  const { x,z,w,h,d }=furniture.desk
  const base=group(root,x,0,z)
  base.rotation.y=Math.PI
  board(base,wood.cherry,0,h-0.021,0,w,0.042,d,0.009)
  board(base,wood.espresso,0,h-0.079,-0.192,w-0.034,0.128,0.026)
  for (const s of [-1,1]) {
    board(base,wood.cherry,s*(w/2-0.047),0.354,-0.03,0.05,0.708,d-0.13)
    board(base,wood.espresso,s*(w/2-0.047),0.02,-0.03,0.065,0.04,d-0.09)
  }
  for(let j=0;j<3;j++) {
    const y=0.252+0.175*j
    board(base,wood.cherry,-0.519,y,-0.035,0.32,0.17,0.56)
    board(base,wood.honey,-0.519,y,0.251,0.317,0.166,0.024)
    block(base,metal,-0.519,y+0.015,0.281,0.131,0.017,0.029,0.005)
  }
  board(base,wood.espresso,-0.519,0.144,-0.023,0.326,0.044,0.522)
  tower(group(base,0.536,0,-0.024))
  for (let i=0;i<5;i++) {
    const x=0.178+0.062*i
    wire(base,black,0.0035,[[0.065*i,h,-0.348],[x,0.631,-0.36],[x+0.08,0.21,-0.295],
      [x-0.09,0.091+i*0.034,-0.189],[0.456,0.353,-0.204]])
  }
  contact(base,0,0.002,0,w*0.97,d,0.52)
  const top=group(base,0,h,0)
  monitors(top)
  keyboard(top)
  accessories(top)
  const basket=group(root,-1.28,0,1.59)
  const bin=paint('#e4ae4b')
  turned(basket,bin,[[0,0],[0.095,0],[0.139,0.29],[0.142,0.306],[0.133,0.306],[0.09,0.012],[0,0.012]],0,0,0,28)
  for(let i=0;i<9;i++) oval(basket,'#eee8dc',Math.sin(i*2)*0.066,0.101+i*0.021,Math.cos(i*2)*0.056,0.103,0.095,0.092,8)
  contact(basket,0,0.002,0,0.22,0.22)
}

export function screenLight(scene) {
  const {x,z,h}=furniture.desk
  place(scene,new PointLight(0xb79cfe,0.16,1.35,1.7),x,h+0.3,z-0.34)
}
