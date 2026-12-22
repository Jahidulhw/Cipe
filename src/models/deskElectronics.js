import { CatmullRomCurve3, DoubleSide, Vector3 } from 'three'
import { furniture } from '../config.js'
import { black, block, cylinder, group, metal, oval, paint, rubber, sheet, turned, wire } from './kit.js'
import { lacquer, nickel, plastic, rim } from './deskFinish.js'

function headphones(top,connect) {
  const headset=group(top,0.197,0.045,0.025)
  headset.name='headphones'
  headset.rotation.y=-0.196
  const leather=paint('#202024',{roughness:0.44})
  const path=(r,y) => Array.from({length:25},(_,i)=>{
    const a=i*Math.PI/24
    return [r*Math.cos(a),y,-(r+0.023)*Math.sin(a)]
  })
  // Padded headband, two seams and metal sliders on both sides.
  wire(headset,leather,0.015,path(0.098,0),40,12)
  for(const s of [-1,1]) {
    wire(headset,black,0.005,path(0.105,s*0.014),46)
    wire(headset,'#39383b',0.001,path(0.11,s*0.015),40,5)
    const ear=group(headset,s*0.087,0,0.055)
    ear.rotation.y=s*0.08
    ear.rotation.z=-s*Math.PI/2
    const cushion=rim(ear,leather,0,-0.017,0,0.032,0.0126,38)
    cushion.scale.y=1.18
    for(const y of [-0.026,-0.009]) rim(ear,rubber,0,y,0,0.039,0.001).scale.y=1.18
    cylinder(ear,rubber,0,-0.009,0,0.035,0.007,0.036,34).scale.z=1.2
    const shell=turned(ear,lacquer,[[0,-0.007],[0.039,-0.007],[0.042,-0.004],[0.042,0.002],
      [0.039,0.005],[0.038,0.018],[0.035,0.02],[0.033,0.024],[0.026,0.027],[0,0.028]],0,0,0,36)
    shell.scale.z=1.15
    rim(ear,black,0,0.024,0,0.029,0.002,30).scale.y=1.1
    cylinder(ear,black,0,0.0275,0,0.022,0.002)
    block(headset,metal,s*0.098,0,-0.008,0.009,0.025,0.042,0.003)
    block(headset,black,s*0.099,0,0.008,0.016,0.031,0.028,0.005)
    wire(headset,black,0.005,[[s*0.1,0.039,0.058],[s*0.101,0.037,0.029],
      [s*0.101,0,0.014],[s*0.101,-0.037,0.029],[s*0.1,-0.039,0.058]],22)
  }
  connect(headset,[0.097,-0.005,0.094],0,[[0.307,0.029,0.145],[0.342,0.005,0.101],
    [0.359,0.004,0.048],[0.338,0.004,-0.072],[0.272,0.004,-0.166],[0.234,0.004,-0.235]])
}

function controller(top) {
  const { x,z } = furniture.desk.controller
  const pad=group(top,x,-0.0018,z)
  pad.name='red controller'
  pad.rotation.y=-0.21
  const red=paint('#cf1e30',{roughness:0.31,side:DoubleSide})
  // Interpolate around the twin grips and build the rolled rim in sections.
  const half=[[0,-0.045],[0.031,-0.046],[0.057,-0.041],[0.069,-0.026],
    [0.076,0.007],[0.077,0.041],[0.068,0.055],[0.057,0.052],[0.04,0.027],[0.028,0.016],[0,0.011]]
  const outline=[...half,...half.slice(1,-1).reverse().map(([x,z])=>[-x,z])]
  const curve=new CatmullRomCurve3(outline.map(([x,z])=>new Vector3(x,0,z)),true)
  for (const [material,profile] of [[rubber,[[0,0.005],[0.81,0.005],[0.95,0.009],[1,0.017]]],
    [red,[[1,0.017],[1,0.022],[0.981,0.029],[0.913,0.034],[0.81,0.036],[0.5,0.037],[0,0.037]]]]) {
    sheet(pad,material,76,profile.length-1,(u,v)=>{
      const [r,y]=profile[Math.round(v*(profile.length-1))]
      const p=curve.getPoint(1-u)
      return [r*p.x,y-0.004*Math.max(0,p.z/0.055)*r,r*p.z]
    })
  }
  for(const s of [-1,1]) {
    block(pad,black,s*0.044,0.019,-0.044,0.033,0.022,0.014,0.005)
    cylinder(pad,rubber,s*0.025,0.037,0.005,0.013,0.004)
    cylinder(pad,black,s*0.025,0.041,0.005,0.006,0.008)
    cylinder(pad,rubber,s*0.025,0.047,0.005,0.01,0.005,0.01,24)
    rim(pad,black,s*0.025,0.05,0.005,0.0086,0.001,20)
    block(pad,black,s*0.022,0.038,-0.03,0.005,0.002,0.008,0.001)
  }
  block(pad,'#4a1b23',0,0.038,-0.026,0.034,0.003,0.024,0.001)
  cylinder(pad,black,0,0.039,-0.005,0.004,0.003)
  for(let i=0;i<4;i++) {
    const dx=Math.cos(i*Math.PI/2)*0.011,dz=Math.sin(i*Math.PI/2)*0.011
    cylinder(pad,black,0.047+dx,0.037,-0.017+dz,0.0046,0.005)
    cylinder(pad,['#ec5251','#6bbde2','#f79cbd','#71c893'][i],0.047+dx,0.0396,-0.017+dz,0.002,0.0007)
    block(pad,'#251c21',-0.048+dx*0.73,0.037,-0.017+dz*0.73,0.008,0.005,0.008,0.0015)
  }
}

function handheld(top) {
  const unit=group(top,0.419,0.0004,0.191)
  unit.name='white handheld'
  unit.rotation.y=-0.245
  block(unit,black,0,0.009,0,0.163,0.018,0.153,0.007)
  const screen=paint('#bbc0ba',{roughness:0.22,metalness:0.18})
  for(const s of [-1,1]) {
    block(unit,plastic,0,0.024,s*0.04,0.157,0.013,0.076,0.006)
    cylinder(unit,metal,s*0.051,0.026,0,0.0046,0.043).rotation.z=Math.PI/2
    block(unit,'#908f8a',0,0.0306,s*0.04,0.099,0.001,0.058,0.00045)
    block(unit,screen,0,0.0315,s*0.04,0.095,0.001,0.054)
    block(unit,'#686664',s*0.042,0.023,0.078,0.012,0.0015,0.001)
    block(unit,metal,0.061+s*0.005,0.031,0.061,0.007,0.002,0.003,0.0009)
    for(let j=0;j<6;j++) cylinder(unit,'#777779',s*0.066,0.0306,-0.055+j*0.006,0.0009,0.001,0.0009,8)
  }
  for(let i=0;i<4;i++) {
    const dx=0.008*Math.cos(i*Math.PI/2), dz=0.008*Math.sin(i*Math.PI/2)
    cylinder(unit,'#c2bfba',0.063+dx,0.031,0.037+dz,0.0033,0.002)
  }
  block(unit,'#c0b9af',-0.064,0.031,0.04,0.018,0.002,0.006)
  block(unit,'#c0b9af',-0.064,0.031,0.04,0.006,0.002,0.018)
  block(unit,'#3d3c41',0,0.023,0.078,0.041,0.0035,0.001)
  cylinder(unit,black,-0.063,0.025,0.078,0.0024,0.001).rotation.x=Math.PI/2
  const stick=group(top,0.335,0.002,0.266)
  stick.rotation.y=0.035
  block(stick,'#dcb189',0,0,0,0.103,0.003,0.009,0.0015)
  for(const s of [-1,1]) cylinder(stick,'#dcb189',s*0.05,0,0,0.0045,0.003)
}

function faceMask(top) {
  const mask=group(top,0.698,0.0045,0.225)
  mask.name='folded blue mask'
  const cloth=paint('#94cee3',{side:DoubleSide,roughness:0.95})
  const hem=paint('#e3ece7')
  function fold(u,v) {
    const bend=Math.max(0,u-0.82)
    const x=0.174*(u-0.5)-0.142*bend
    const pleat=0.0018*Math.sin(v*Math.PI*7)
    const rise=0.001* Math.cos(4*u+v)+0.0025*(1-u)**4
    return [x,pleat-0.157*bend+rise,0.09*(0.5-v)+0.013*u]
  }
  sheet(mask,cloth,22,27,fold)
  for (const v of [0,1]) sheet(mask,hem,24,1,(u,t)=>{
    const [x,y,z]=fold(u,v+(t-0.5)*0.041)
    return [x,y+0.0007,z]
  })
  wire(mask,hem,0.0012,[fold(1,0),[0.075,-0.068,0.046],[0.081,-0.091,0.005],[0.074,-0.067,-0.025],fold(1,1)],20)
  wire(mask,hem,0.0012,[fold(0,0),[-0.111,0.001,0.021],[-0.115,0.002,-0.021],fold(0,1)],18)
}

function leads(top) {
  // A loose white charging cable, its adapter, and a long coil down the side.
  const jack=group(top,0.642,0.012,0.027)
  block(jack,plastic,0,0,0,0.056,0.024,0.034,0.008)
  for(const s of [-1,1]) block(jack,nickel,-0.035,0,s*0.006,0.017,0.004,0.002)
  block(top,plastic,0.501,0.024,0.211,0.018,0.006,0.01,0.002).rotation.y=-0.245
  wire(top,plastic,0.0017,[[0.507,0.024,0.213],[0.519,0.021,0.22],[0.525,0.009,0.257],
    [0.561,0.006,0.261],[0.606,0.014,0.237],[0.607,0.014,0.156],[0.581,0.009,0.104],
    [0.621,0.009,0.081],[0.668,0.008,0.072],[0.683,0.01,0.04],[0.668,0.012,0.027]],52)
  // Begin below the desk and follow the cords back up to the devices.
  for(let i=0;i<2;i++) {
    const z=0.087+i*0.071
    wire(top,rubber,0.0024,[[0.673,-0.422,-0.123],[0.767,-0.468,-0.127],
      [0.79,-0.583+i*0.21,0.026],[0.777,-0.47+i*0.18,z],[0.766,-0.15,z+0.023],
      [0.761,-0.007,z],[0.748,0.004,z],[0.711,0.005,z-0.003],[0.678,0.007,z-0.018],
      [0.629,0.006,z-0.072],i ? [0.469,0.008,0.124] : [0.524,0.008,0.041]],65)
    block(top,black,0.767,-0.198-i*0.12,z+0.021,0.018,0.043,0.014,0.005)
  }
}

export function electronics(top,connect) {
  headphones(top,connect)
  controller(top)
  handheld(top)
  faceMask(top)
  leads(top)
}
