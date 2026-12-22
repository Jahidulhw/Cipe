import { DoubleSide, MeshBasicMaterial, Vector3 } from 'three'
import { furniture } from '../config.js'
import { black, block, cylinder, group, metal, oval, paint, plane, printed, rubber, sheet, wire } from './kit.js'
import { lacquer, paintedTop } from './deskFinish.js'
import { woven } from './finishes.js'

const rows = [
  'Esc _ F1 F2 F3 F4 _:0.5 F5 F6 F7 F8 _:0.5 F9 F10 F11 F12 | Prt Scr Brk',
  '~ 1 2 3 4 5 6 7 8 9 0 - = Back:2 | Ins Home Pg↑ | Num / * -',
  'Tab:1.5 Q W E R T Y U I O P [ ] \\:1.5 | Del End Pg↓ | 7 8 9 +',
  'Caps:1.75 A S D F G H J K L ; ’ Enter:2.25 | _:3 | 4 5 6',
  'Shift:2.25 Z X C V B N M , . ? Shift:2.75 | _ ↑ _ | 1 2 3 ↵',
  'Ctrl:1.25 ◇:1.25 Alt:1.25 ━:6.25 Alt:1.25 Fn:1.25 ☰:1.25 Ctrl:1.25 | ← ↓ → | 0:2 .',
]

function keyboard(tray) {
  const base = group(tray,-0.103,0,0.022)
  base.name = 'keyboard'
  base.rotation.y = -0.027
  const w = 0.45, d = 0.142, pitch = 0.01905
  block(base,black,0,0.009,0,w,0.018,d,0.006)
  block(base,rubber,0,0.011,0.094,w,0.022,0.051,0.009)
  block(base,'#2c2b32',0,0.021,0.094,w-0.011,0.005,0.047,0.002)
  const keys = []
  rows.forEach((line,j) => {
    let edge = -11.25
    for (const item of line.split(' ')) {
      const [label,units] = item.split(':')
      const span = label === '|' ? 0.25 : Number(units || 1)
      const x = (edge+span/2)*pitch
      edge += span
      if (label === '|' || label === '_') continue
      const tall = label === '+' || label === '↵'
      const z = (j-2.5+(tall ? 0.5 : 0))*pitch + (j ? 0.004 : -0.004)
      const width = span*pitch-0.0019, depth = pitch*(tall ? 2 : 1)-0.0019
      keys.push({ label,x,z,width,depth })
    }
  })
  const glow = printed(1024,256,(ctx,w,h) => {
    const gradient = ctx.createLinearGradient(0,0,w,h*0.25)
    for (const [t,c] of [[0,'#0be5ae'],[0.49,'#30ff76'],[0.68,'#a6eb70'],[0.79,'#fcac65'],[1,'#ff2868']]) gradient.addColorStop(t,c)
    ctx.fillStyle = gradient
    ctx.fillRect(0,0,w,h)
  })
  const legends = printed(2048,640,(ctx,a,b) => {
    ctx.textAlign = 'center'
    ctx.textBaseline = 'middle'
    for (const {label,x,z} of keys) {
      ctx.font = 'bold '+(label.length > 1 ? 16 : 24)+'px Segoe UI, sans-serif'
      ctx.fillText(label,(x/w+0.5)*a,(z/d+0.5)*b)
    }
    ctx.globalCompositeOperation = 'source-in'
    ctx.drawImage(glow.image,0,0,a,b)
  })
  const light = new MeshBasicMaterial({ map:glow, color:0x99c399, toneMapped:false })
  const letters = new MeshBasicMaterial({ map:legends, alphaTest:0.27, toneMapped:false })
  const key = paint('#232327',{roughness:0.56})
  for (const { x,z,width,depth } of keys) {
    const edge = block(base,light,x,0.019,z,width+0.0014,0.003,depth+0.0014)
    const cap = block(base,key,x,0.026,z,width,0.012,depth,0.0019)
    const pos = cap.geometry.attributes.position
    for (let i=0;i<pos.count;i++) {
      const inset = (pos.getY(i)+0.006)*0.25
      pos.setX(i,pos.getX(i)*(1-inset/width))
      pos.setZ(i,pos.getZ(i)*(1-inset/depth))
    }
    const face = plane(base,letters,width,depth,x,0.0321,z)
    face.rotation.x = -Math.PI/2
    for (const obj of [edge,face]) {
      const { uv } = obj.geometry.attributes
      for (let i=0;i<uv.count;i++) uv.setXY(i,0.5+(x+(uv.getX(i)-0.5)*width)/w,0.5-(z-(uv.getY(i)-0.5)*depth)/d)
    }
  }
  for (let i=0;i<3;i++) block(base,i ? black : light,0.144+i*0.019,0.018,-0.05,0.006,0.002,0.002)
  return new Vector3(-0.164,0.01,-0.069).applyEuler(base.rotation).add(base.position)
}

function padArt(ctx,w,h) {
  const blush = ctx.createLinearGradient(0,0,w,h)
  blush.addColorStop(0,'#ffded7')
  blush.addColorStop(0.56,'#ef8fa0')
  blush.addColorStop(1,'#b43963')
  ctx.fillStyle=blush
  ctx.fillRect(0,0,w,h)
  for (let i=0;i<29;i++) {
    const x=i*161%w,y=i*63%h
    ctx.fillStyle='#fff6e2'
    ctx.beginPath()
    for (let j=0;j<8;j++) {
      const angle=j*Math.PI/4, r=j%2 ? 4 : 17
      ctx.lineTo(x+Math.cos(angle)*r,y+Math.sin(angle)*r)
    }
    ctx.fill()
  }
  // Two pointed ears and a sleepy face on the rest.
  ctx.fillStyle='#fff0d5'
  ctx.strokeStyle='#a94b66'
  ctx.lineWidth=9
  ctx.beginPath()
  ctx.moveTo(68,630)
  ctx.lineTo(74,365)
  ctx.lineTo(217,462)
  ctx.quadraticCurveTo(256,450,295,462)
  ctx.lineTo(438,365)
  ctx.lineTo(444,630)
  ctx.fill()
  ctx.stroke()
  woven(ctx,w,h,226)
}

function mouseAndPad(tray) {
  const pad = group(tray,0.255,0,0.017)
  pad.rotation.y = 0.135
  pad.name = 'wrist rest'
  const map = printed(512,640,padArt)
  const textile = paint('#ffffff',{map,side:DoubleSide})
  function point(u,v) {
    const t = u*2-1
    const width = 0.102-0.014*Math.exp(-((v-0.234)**2)*66)
    return [t*width*(1-0.18*(2*v-1)**8),0.004,(0.5-v)*(0.248-0.047*t**8)]
  }
  sheet(pad,textile,32,28,point)
  const seam = []
  for (const [u,v,du,dv] of [[0,0,1,0],[1,0,0,1],[1,1,-1,0],[0,1,0,-1]]) {
    for (let i=0;i<24;i++) seam.push(point(u+du*i/24,v+dv*i/24))
  }
  wire(pad,'#e4a091',0.0022,[...seam,seam[0]],98)
  for (const side of [-1,1]) {
    const cushion = oval(pad,'#ffe4bc',side*0.038,0.009,0.079,0.099,0.036,0.079,28)
    // Compress the sewn underside against the fabric without flattening the top.
    const pos = cushion.geometry.attributes.position
    for (let i=0;i<pos.count;i++) if (pos.getY(i)<0) pos.setY(i, pos.getY(i)*0.28)
    cushion.geometry.computeVertexNormals()
    wire(pad,'#693b41',0.0014,[[side*0.043,0.025,0.076],[side*0.033,0.027,0.08],[side*0.022,0.026,0.076]],9)
    oval(pad,'#f99793',side*0.055,0.025,0.085,0.017,0.001,0.008)
  }
  oval(pad,'#9e5263',0,0.021,0.083,0.01,0.004,0.007)
  const mouse = group(pad,-0.006,0.004,-0.021)
  mouse.rotation.y = -0.21
  oval(mouse,rubber,0,0.015,0,0.073,0.03,0.123,30)
  const led = new MeshBasicMaterial({color:'#ff5265',toneMapped:false})
  const wheel = new MeshBasicMaterial({color:'#eaff72',toneMapped:false})
  oval(mouse,led,0,0.017,0.002,0.072,0.026,0.124,26)
  oval(mouse,lacquer,0,0.023,0.009,0.072,0.039,0.11,28)
  for (const s of [-1,1]) {
    const button = oval(mouse,black,s*0.016,0.026,-0.021,0.031,0.02,0.081,24)
    button.rotation.x = -0.147
    button.rotation.z = -s*0.13
  }
  cylinder(mouse,wheel,0,0.034,-0.032,0.009,0.008).rotation.z=Math.PI/2
  cylinder(mouse,rubber,0,0.034,-0.032,0.0094,0.005).rotation.z=Math.PI/2
  for (const s of [-1,1]) block(mouse,led,0.004*s,0.039,0.034,0.003,0.002,0.014).rotation.z=-s*0.18
  return [[0.251,0.018,-0.054],[0.247,0.012,-0.093],[0.201,0.008,-0.127],
    [0.024,0.01,-0.141],[-0.171,0.017,-0.173],[-0.295,0.029,-0.393]].map(p=>new Vector3(...p))
}

export function inputTray(top,connect) {
  const { tray:t, d, depthScale } = furniture.desk
  const back = -d*depthScale/2
  const z = -back+t.extension-t.d/2
  const tray = group(top,t.x,-t.drop,z)
  tray.name = 'pull-out tray'
  block(tray,'#ad885b',0,-0.011,0,t.w,0.02,t.d,0.003)
  block(tray,'#343c4c',0,-0.003,0,t.w,0.005,t.d,0.002)
  paintedTop(tray,t.w,t.d,true)
  const keys = keyboard(tray).add(tray.position)
  const mouse = mouseAndPad(tray).map(p => p.add(tray.position).toArray())
  // The keyboard lead loops down beside the slide, over the front lip
  // and into a short USB extension between the miniatures and the pens.
  const side = t.x - t.w / 2 - 0.015
  const edge = -back
  const jack = block(top,black,-0.292,0.008,edge-0.036,0.018,0.015,0.042,0.003)
  block(top,metal,-0.292,0.008,edge-0.013,0.014,0.009,0.009)
  wire(top,rubber,0.0025,[keys.toArray(),[-0.302,-0.106,edge-0.019],[-0.373,-0.108,edge+0.045],
    [side,-0.105,edge+0.09],[side,-0.157,edge+0.103],[side,-0.22,edge+0.084],
    [side,-0.242,edge+0.045],[side,-0.202,edge+0.015],[side,-0.154,edge+0.01],
    [side,-0.1,edge+0.005],[side+0.052,-0.065,edge+0.012],
    [-0.305,-0.03,edge+0.016],[-0.292,0.005,edge+0.004],[-0.292,0.008,edge-0.011]],82)
  connect(jack,[0,0,-0.02],2,[[-0.296,0.007,0.204],[-0.28,0.014,0.171],
    [-0.278,0.056,0.127],[-0.279,0.052,0.077],[-0.26,0.05,-0.02],[-0.262,0.005,-0.092],
    [-0.292,0.004,-0.168],[-0.345,0.004,-0.229]])
  // The mouse cable is tucked around the rear.
  const x = -0.284
  const socket = block(top,black,x,0.009,back+0.025,0.019,0.016,0.047,0.003)
  block(top,metal,x,0.009,back,0.015,0.009,0.011)
  wire(top,rubber,0.0025,[...mouse,[x,-0.073,back+0.028],[x,-0.071,back-0.014],
    [x,-0.035,back-0.024],[x,0.004,back-0.017],[x,0.009,back-0.005]],60)
  connect(socket,[0,0,0.022],3,[[x,0.01,back+0.069],[x+0.033,0.005,back+0.084],[x+0.042,0.004,back+0.051]])
}
