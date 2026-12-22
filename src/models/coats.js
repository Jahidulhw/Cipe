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
  const width=puffy?0.172:0.14
  function panel(u,v) {
    const t=1-v
    const a=(u-0.5)*2
    const gather=1-0.76*Math.exp(-t*16)
    const fold=0.015*Math.sin(a*10+Math.sin(t*5))+0.009*Math.sin(a*17+t*4)
    const quilt=puffy?0.017*(Math.abs(Math.sin(t*Math.PI*11))**0.33):0
    const y=-length*t-0.033*a*a-0.018*Math.sin(a*6+1)*t**5
    const z=0.02+fold*gather+quilt+0.018*Math.cos(a*3)-0.04*(1-gather)
    return [a*width*gather + 0.01*Math.sin(5*t),y,z]
  }
  sheet(root,m,48,88,panel)
  const rim=Array.from({length:45},(_,i)=>panel(i/44,0))
  wire(root,m,0.006,rim,44)
  for(const side of [-1,1]) {
    // Dropped sleeves narrow at a ribbed cuff.
    sheet(root,m,22,72,(u,v)=>{
      const a=u*Math.PI*2
      const t=1-v
      const down=0.61*length*t
      const seam=puffy?0.009*Math.abs(Math.sin(t*25))**0.4:0
      const r=(0.053-0.019*t+seam)*(0.8+0.2*Math.min(1,12*t))
      return [side*(width-0.022+0.046*Math.sin(t*3.5))+r*Math.cos(a),
        -0.12-down+0.03*(1-t)*Math.cos(a),0.01+r*Math.sin(a)+0.009*Math.sin(5*t)]
    })
    block(root,m,side*(width-0.038),-0.14-0.61*length,0.005,0.071,0.074,0.062,0.018)
  }
  if (style==='shirt') {
    for(let i=0;i<7;i++) oval(root,'#f9eac9',0,-0.15-i*0.112,0.056,0.014,0.014,0.005,8)
  } else {
    oval(root,m,0,-0.112,0.029,0.245,0.254,0.122)
    wire(root,m,0.011,[[-0.116,-0.101,0.061],[-0.058,-0.191,0.074],[0,-0.218,0.069],[0.107,-0.131,0.06]])
  }
  if (puffy) {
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
  garment(doorFace,-0.197,0.083,0.944,fabric('#ffffff',printed(512,512,check)),'shirt',0.046)
  garment(doorFace,-0.019,0.112,0.887,fabric('#236485'),'puffer',0.017)
  garment(doorFace,0.209,0.136,1.203,fabric('#242532'),'hoodie',-0.017)
}
