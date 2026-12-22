import { door, room } from '../config.js'
import { block, brass, fabric, group, oval, printed, sheet, wire } from './kit.js'
import { contact, woven } from './finishes.js'

function check(ctx,w,h) {
  ctx.fillStyle='#a44242'
  ctx.fillRect(0,0,w,h)
  for (let i=0;i<2;i++) {
    for(let x=0;x<w;x+=128) {
      ctx.fillStyle='#211e3388'
      ctx.fillRect(x,0,56,h)
      ctx.fillStyle='#fff7e4ce'
      ctx.fillRect(x+61,0,15,h)
      ctx.fillStyle='#463849'
      ctx.fillRect(x+82,0,6,h)
      ctx.fillRect(x+94,0,5,h)
    }
    ctx.translate(w,0)
    ctx.rotate(Math.PI/2)
  }
  woven(ctx,w,h,832)
}

function garment(wall, x, depth, length, m, style, lean) {
  const root=group(wall,x,1.893,depth)
  root.rotation.z=lean
  const puffy=style==='puffer'
  const width=puffy?0.11:0.105
  function panel(u,v) {
    const t=1-v
    const a=(u-0.5)*2
    const gather=1-0.76*Math.exp(-t*16)
    const fold=0.015*Math.sin(a*10+Math.sin(t*5))+0.009*Math.sin(a*17+t*4)
    const quilt=puffy?0.017*(Math.abs(Math.sin(t*Math.PI*11))**0.33):0
    const y=-length*t-0.033*a*a-0.018*Math.sin(a*6+1)*t**5
    const z=0.02+fold*gather+quilt+0.018*Math.cos(a*3)-0.04*(1-gather)
    return [a*width*gather + 0.005*Math.sin(5*t),y,z]
  }
  sheet(root,m,48,88,panel)
  const rim=Array.from({length:45},(_,i)=>panel(i/44,0))
  wire(root,m,0.006,rim,44)
  for(const side of [-1,1]) {
    // The outside arms can hang loose. Fold the others down the front
    // of their own coat, with the elbow and cuff on the same curve.
    const outside = side === Math.sign(x) && !puffy
    const drop = 0.61*length + side*0.014
    function arm(t) {
      const bend = Math.sin(Math.PI*t)
      const offset = 0.066 + (outside ? 0.051 : 0.008)*bend - 0.013*t
      const front = (puffy ? 0.075 : 0.057) + 0.008*Math.sin(5*t)
      return [side*offset, -0.085-drop*t, front*Math.min(1,t*6)]
    }
    sheet(root,m,24,72,(u,v)=>{
      const a=u*Math.PI*2
      const t=1-v
      const [cx,cy,cz]=arm(t)
      const seam=puffy?0.009*Math.abs(Math.sin(t*25))**0.4:0
      const shoulder=Math.sqrt(Math.min(1,10*t))
      const r=(0.038-0.012*t+seam)*shoulder
      return [cx+r*Math.cos(a),cy,cz+r*Math.sin(a)]
    })
    const [cx,cy,cz]=arm(1)
    block(root,m,cx,cy-0.023,cz,0.054,0.061,0.052,0.018)
  }
  if (style==='shirt') {
    for(let i=0;i<7;i++) {
      const [x,y,z]=panel(0.5,1-(0.15+i*0.112)/length)
      oval(root,'#f9eac9',x,y,z+0.002,0.014,0.014,0.005,8)
    }
  } else {
    oval(root,m,0,-0.112,0.029,0.215,0.254,0.122)
    wire(root,m,0.011,[[-0.089,-0.101,0.041],[-0.058,-0.191,0.074],[0,-0.218,0.069],[0.089,-0.131,0.041]])
  }
  if (puffy) {
    // The middle coat hangs off-centre from the hook behind its hood.
    wire(root,m,0.007,[[0.04,-0.055,0.019],[0.069,-0.009,0.008],
      [0.072,-0.009,-0.011],[0.045,-0.061,0.003]],12)
    wire(root,'#334651',0.005,Array.from({length:51},(_,i)=>{
      const [x,y,z]=panel(0.5,i/50)
      return [x,y,z+0.014]
    }),80)
  }
}

export function addCoats(scene) {
  const doorFace=group(scene,-room.width/2,0,door.z)
  doorFace.rotation.y=Math.PI/2
  block(doorFace,brass,0,1.904,0.049,0.702,0.024,0.02,0.004)
  for(const x of [-0.26,-0.083,0.083,0.26]) {
    wire(doorFace,brass,0.006,[[x,1.916,0.051],[x,1.882,0.079],[x,1.875,0.113],[x,1.919,0.136]],12)
    oval(doorFace,brass,x,1.921,0.137,0.022,0.022,0.022)
  }
  contact(doorFace,0.036,1.319,0.026,0.618,1.076,0.4,true)
  garment(doorFace,-0.26,0.083,0.944,fabric('#ffffff',printed(512,512,check)),'shirt',0.05)
  garment(doorFace,0.011,0.112,0.887,fabric('#236485'),'puffer',0.009)
  garment(doorFace,0.259,0.136,1.203,fabric('#242532'),'hoodie',-0.006)
}
