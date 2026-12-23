import { MathUtils, Vector2 } from 'three'
import { furniture } from '../config.js'
import { fabric, group, noise, printed, sheet, wire } from './kit.js'
import { patchwork, blueCase, skyThrow } from './bedPrints.js'
import { pillowPrint } from './pillowPrint.js'

const {sin,cos,exp,PI}=Math
const {smoothstep}=MathUtils
const bell=t=>exp(-t*t)

// Use the linen normal map at a separate scale from the printed artwork.
function cotton(color,map,weave,w,d) {
  const finish=fabric(color,map)
  if(weave) {
    finish.normalMap=weave.clone()
    finish.normalMap.repeat.set(w/.36,d/.36)
    finish.normalScale=new Vector2(.22,.22)
  }
  return finish
}

// A localized pinch with a soft ridge beside it. The ends taper out along
// the fold so that the cloth doesn't acquire a uniform corrugation.
function creases(count,seed) {
  const random=noise(seed)
  const folds=Array.from({length:count},()=>{
    const a=random()*PI
    return {x:random()*1.9-.95,z:random()*1.48-.85,dx:cos(a),dz:sin(a),
      width:.014+random()*.033,length:.09+random()*.31,height:.011+random()*.034,bend:(random()-.5)*.19}
  })
  return (x,z)=>{
    let y=0
    for(const f of folds){
      const u=x-f.x,v=z-f.z
      const t=(u*f.dx+v*f.dz)/f.length
      if(Math.abs(t)>2.3)continue
      const r=(v*f.dx-u*f.dz+f.bend*t*t)/f.width
      if(Math.abs(r)>4)continue
      y+=f.height*bell(t)*(bell(r)-.52*bell((r-1.32)*1.42))
    }
    return y
  }
}

const wrinkles=creases(77,431)
const gather=creases(55,113)
// Mattress coordinates, x along the bed and z across. Both blankets share
// this support surface to keep the loose top layer above the comforter.
function loft(x,z) {
  const t=x+.035*sin(9*z+5*x), b=z+.045*cos(11*x+4*z)
  const puff=.047+.011*sin(15*t+9*b)+.009*cos(24*b-7*t)+.007*sin(22*t+13*b)
  const folds=wrinkles(t,b)+.003*sin(42*t+21*z)*cos(56*b-10*x)
  const rumple=.055*bell((t+.25+.2*b)/.12)*bell((b+.36)/.38)+
    .063*bell((b+.265+.21*t)/.076)*bell((x+.38)/.48)
  const underPillows=1-.73*smoothstep(x,.34,.78)
  const compressed=1-.46*smoothstep(z,-.24,.05)
  const end=smoothstep(.94-Math.abs(x),0,.149)
  return .007+Math.max(.006,puff+folds+rumple)*underPillows*compressed*end
}

function blanket(parent,name,material,hem,cols,rows,surface,thickness) {
  const layer=group(parent)
  layer.name=name
  sheet(layer,material,cols,rows,surface)
  // Turn the cut edges down into a rounded stitched binding.
  for (const side of [0,1]) {
    for (const along of [false,true]) {
      const segments=along?rows:cols
      const edge=t=>along?surface(side,t):surface(t,side)
      const rim=Array.from({length:segments+1},(_,i)=>edge(i/segments))
      wire(layer,hem,thickness*.49,rim,segments,6)
      sheet(layer,hem,segments,3,(u,v)=>{
        const [x,y,z]=edge(u)
        const sign=side?1:-1
        const inset=sign*thickness*v*v
        return [x-(along?0:inset),y-thickness*(v+.31*v*v),z-(along?inset:0)]
      })
    }
  }
}

function comforter(bed,weave) {
  const {w,d,h}=furniture.bed
  const pattern=printed(1024,1024,patchwork)
  pattern?.repeat.set(1.72,2.04)
  const cloth=cotton('#ffffff',pattern,weave,d+.22,w)
  const surface=(u,v)=>{
    const near=1-smoothstep(u,0,.43)
    const x=(v-.5)*(w-.167)+.016*sin(10*u+v*6)+.009*sin(22*u-15*v)
    const t=Math.max(0,(u-.24)/.76)
    const hang=Math.max(0,1-u/.24)
    const roll=Math.min(1,hang/.36)*PI/2
    const z=-d/2+.112+t*(d-.174)+.009*sin(13*x+4*t)
    const wave=.55*sin(17*x+hang*4)+.28*cos(35*x-3*hang)+.17*sin(65*x+6*hang)
    const exposed=smoothstep(x,.28,.64)
    const fall=(.166+.041*cos(8*x)+.038*sin(14*x)+.065*bell((x+.385)/.23))*(1-.94*exposed)
    const ripple=wave*(.01+.033*hang)+.014*sin(28*x+16*hang)*hang
    const drop=(.092-.035*exposed)*(1-cos(roll))+fall*Math.max(0,(hang-.36)/.64)
    const y=h+loft(x,z)-drop+.006*near*sin(39*x+u*41)
    return [x+.016*hang*sin(12*x+5*hang),y,z-(.13-.034*exposed)*sin(roll)-ripple*sin(roll)]
  }
  blanket(bed,'comforter',cloth,fabric('#52799a'),128,164,surface,.009)
}

function throwBlanket(bed,weave){
  const {h}=furniture.bed
  const pattern=printed(1280,1280,skyThrow)
  pattern?.repeat.set(.81,1.18)
  const material=cotton('#ffffff',pattern,weave,.83,1.49)
  function surface(u,v){
    const x=-.909+v*(1.39+.061*sin(5*u)+.042*cos(10*u))+.01*sin(19*u+v*11)
    const start=-.49+.358*smoothstep(x,-.74,-.22)+.048*sin(9*x)+.026*cos(18*x)
    const z=start+(.552-start)*u+.019*sin(x*13+u*7)
    const a=z-start+.025*sin(8*x+u)
    const ridge=.078*bell((a-.087)/.068)+.046*bell((a-.266+.057*cos(14*x))/.067)
    const foot=.079*bell((x+.73+.094*sin(z*7))/.114)
    const roll=.084*bell((v-.944)/.057)*(.61+.37*cos(10*u))
    const loose=gather(x,z)+.013*sin(21*x+15*z)*cos(21*z+sin(7*x)*3)
    const compressed=1-.78*bell((z-.205-.116*x)/.237)*smoothstep(x,-.84,-.44)
    const ease=smoothstep(Math.min(u,1-u,v,1-v),0,.062)
    const y=h+loft(x,z)+.014+Math.max(.002,loose+ridge+foot+roll+.019)*compressed*(.13+.87*ease)
    return [x,y,z]
  }
  blanket(bed,'sky throw',material,fabric('#418ec8'),96,134,surface,.011)
}

// Pinched perimeter, flatter underside and gathered ticks near the seams.
// The print and the piping are evaluated against the very same perimeter.
function cushion(parent,name,front,back,thread,center,cols,rows){
  const pillow=group(parent)
  pillow.name=name
  for(const sign of [1,-1]){
    sheet(pillow,sign>0?front:back,cols,rows,(u,v)=>center(sign*(u*2-1),v*2-1,sign))
  }
  const rim=[]
  for(const [a,b,da,db] of [[-1,-1,2,0],[1,-1,0,2],[1,1,-2,0],[-1,1,0,-2]]){
    const n=da?cols:rows
    for(let i=0;i<n;i++)rim.push(center(a+da*i/n,b+db*i/n,1))
  }
  wire(pillow,thread,.0026,[...rim,rim[0]],rim.length,6)
  return pillow
}

function volume(a,b){
  const edgeA=Math.max(0,1-a*a),edgeB=Math.max(0,1-b*b)
  const long=.07*sin(46*b+9*a+1.55*sin(13*b))+.051*cos(82*b-15*a)
  const short=.093*sin(23*a+9*b)+.037*cos(42*a-15*b)
  return edgeA**.42*edgeB**.31*(1+long*a**6+short*b**6)
}

function headPillow(bed,weave){
  const blue=cotton('#fff',printed(1024,640,blueCase),weave,.817,.468)
  const blueBack=fabric('#779fbd')
  const pillow=cushion(bed,'blue pillow',blue,blueBack,blueBack,(a,b,sign)=>{
    const z=a*.408*(1-.048*(1-b*b))+.004*cos(15*b)
    const x=b*.235*(1-.073*(1-a*a))+.006*sin(18*a)
    const y=sign*(sign>0?.115:.087)*volume(a,b)+.042*b+.012*sin(a*6+b*4)
    return [x,y,z]
  },74,52)
  pillow.position.set(.68,furniture.bed.h+.114,-.159)
  pillow.rotation.y=-.033
}

function bodyPillow(bed,weave) {
  const {h,bodyPillow:settings}=furniture.bed
  const front=cotton('#fff',printed(768,2376,pillowPrint),weave,settings.width,settings.length)
  const back=cotton('#fff9ee',null,weave,settings.width,settings.length)
  const thread=fabric('#f6ece0')
  cushion(bed,'body pillow',front,back,thread,(a,b,side)=>{
    // The head end rests on the ordinary pillow and tilts toward the aisle.
    const propped=smoothstep(b,.34,.97)
    const bend=.024*sin(4*b-.5)+.009*sin(12*b)
    const angle=settings.roll+.209*propped+.089*sin(3*b+.3)
    const x=settings.x+settings.length*.5*b*(1-.022*(1-a*a))+.007*sin(9*a+2*b)*b**4
    const half=settings.width*.5*(.957+.068*b**6+.019*sin(7*b))
    const across=a*half+.003*sin(49*b+3*a)*a**4
    const wrinkle=.004*sin(17*a+6*b)*cos(39*b-5*a)+.002*sin(36*a+33*b)
    const fill=side*(side>0?.131:.117)*volume(a,b)
    const lift=.176+.124*propped+.062*bell((x+.61)/.21)+.008*cos(9*b)
    const y=h+lift+across*sin(angle)+fill*cos(angle)+wrinkle
    const z=settings.z+bend+.045*b+across*cos(angle)-fill*sin(angle)
    return [x,y,z]
  },64,142)
}

export function addBedding(bed,weave){
  comforter(bed,weave)
  throwBlanket(bed,weave)
  headPillow(bed,weave)
  bodyPillow(bed,weave)
}
