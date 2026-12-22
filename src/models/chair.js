import { furniture } from '../config.js'
import { black, block, cylinder, fabric, group, metal, oval, paint, printed, rubber, sheet, wire } from './kit.js'
import { contact } from './finishes.js'

function swivel(root) {
  cylinder(root,black,0,0.201,0,0.048,0.222,0.04)
  cylinder(root,metal,0,0.341,0,0.024,0.107)
  cylinder(root,'#55545a',0,0.309,0,0.041,0.015)
  for(let i=0;i<5;i++) {
    const leg=group(root)
    leg.rotation.y=2*Math.PI*i/5
    wire(leg,black,0.026,[[0,0.146,0],[0,0.135,0.11],[0,0.1,0.25],[0,0.092,0.284]],12,12)
    cylinder(leg,black,0,0.078,0.283,0.022,0.045)
    cylinder(leg,'#55505e',0,0.047,0.294,0.019,0.051).rotation.z=Math.PI/2
    for (const s of [-1,1]) {
      cylinder(leg,rubber,s*0.016,0.038,0.296,0.032,0.016).rotation.z=Math.PI/2
      cylinder(leg,'#383842',s*0.024,0.038,0.296,0.019,0.002).rotation.z=Math.PI/2
    }
    contact(leg,0,0.0093,0.296,0.065,0.055,0.44)
  }
  block(root,black,0,0.396,0,0.24,0.071,0.25,0.028)
  wire(root,metal,0.008,[[0,0.392,0.056],[-0.16,0.374,0.056],[-0.239,0.341,0.056]])
  block(root,rubber,-0.257,0.338,0.056,0.079,0.021,0.041,0.01).rotation.z=0.22
}

// Bent mesh stretched across a rounded frame, with a lumbar curve.
function sling(root, net, y, h, width, z, recline, lumbar, radius) {
  function surface(u,v) {
    const a=u*2-1, b=v*2-1
    const x=a*(width/2-0.047*(b**8))
    return [x,y+b*(h/2-0.041*(a**8)),z + 0.051*a*a - recline*b+lumbar*Math.cos(4*b+1.8)]
  }
  sheet(root,net,36,32,surface)
  const path=[]
  for(const [u,v,du,dv] of [[0,0,1,0],[1,0,0,1],[1,1,-1,0],[0,1,0,-1]]) {
    for(let i=0;i<24;i++) path.push(surface(u+i/24*du,v+i/24*dv))
  }
  path.push(path[0])
  wire(root,black,radius,path,116,12)
}

export function addChair(scene) {
  const {x,z,yaw}=furniture.chair
  const base=group(scene,x,-0.006,z) // Wheels now rest on the floor, off the rug.
  base.rotation.y=yaw
  swivel(base)
  const seat=group(base)
  block(seat,black,0,0.434,0.012,0.513,0.064,0.458,0.036)
  const cushion=block(seat,'#2e2c36',0,0.484,0.017,0.529,0.098,0.501,0.052)
  cushion.rotation.x=0.035
  for(const s of [-1,1]) {
    wire(seat,black,0.027,[[s*0.195,0.425,-0.097],[s*0.286,0.464,-0.097],
      [s*0.295,0.53,-0.094],[s*0.295,0.654,-0.058]],12,10)
    block(seat,'#424049',s*0.295,0.659,-0.051,0.047,0.086,0.064,0.012)
    block(seat,black,s*0.295,0.712,0.005,0.085,0.052,0.26,0.025)
  }
  const mesh=printed(512,512,(ctx,w,h)=>{
    ctx.strokeStyle='#aca0b5'
    ctx.lineWidth=2
    for(let i=-2;i<70;i++) {
      ctx.beginPath()
      for(let j=0;j<=64;j++) ctx.lineTo(8*i+(j%2)*3,8*j)
      ctx.stroke()
    }
    ctx.fillStyle='#665b6e'
    for(let j=0;j<64;j++) ctx.fillRect(0,8*j,w,1.5)
  })
  const net=fabric('#544e62',mesh)
  net.transparent=true
  net.depthWrite=false
  sling(seat,net,0.802,0.483,0.47,-0.231,0.041,0.027,0.023)
  const head=mesh?.clone()
  head?.repeat.set(0.69,0.38)
  const inset=net.clone()
  inset.map=head
  sling(seat,inset,1.187,0.189,0.341,-0.258,-0.014,0,0.021)
  const support=paint('#25242f',{roughness:0.47})
  wire(seat,support,0.038,[[0,0.418,-0.12],[0,0.439,-0.247],[0,0.519,-0.31],[0,0.76,-0.307]])
  for(const s of [-1,1]) {
    wire(seat,support,0.023,[[0,0.68,-0.301],[s*0.152,0.707,-0.259],[s*0.215,0.802,-0.186]])
    wire(seat,black,0.014,[[s*0.103,1.041,-0.278],[s*0.109,1.08,-0.275],[s*0.109,1.098,-0.251]])
    cylinder(seat,'#424049',s*0.215,0.802,-0.202,0.028,0.052).rotation.x=Math.PI/2
  }
  block(seat,black,0,0.696,-0.219,0.367,0.113,0.044,0.033)
  oval(seat,'#555362',0,0.686,-0.343,0.05,0.05,0.009)
}
