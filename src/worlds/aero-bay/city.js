import {
  BoxGeometry, CylinderGeometry, DoubleSide, Group, Mesh, PlaneGeometry, Quaternion,
  SphereGeometry, TorusGeometry, Vector3,
} from 'three'
import { bay } from '../../config.js'
import { createRandom } from '../../world/random.js'
import { elevation } from './terrain.js'
import { hallRuns } from './gore.js'
import { batch, overcast, shader } from './render.js'

const white = 0xf6feff, ice = 0x86edff, blue = 0x0775c8
const pi = Math.PI, tau = 2*pi
export function architecture(scene, uniforms, finishes, low) {
  const {add,flush} = batch(scene)
  const {pearl,glass} = finishes
  const box = new BoxGeometry()
  const disc = new CylinderGeometry(1,1,1,low ? 32 : 64)
  const ball = new SphereGeometry(1,low ? 12 : 22,low ? 8 : 14)
  const thin = new TorusGeometry(1,.014,6,64)
  const rim = new TorusGeometry(1,.042,8,68)
  const pole = new CylinderGeometry(1,1,1,9)
  const up = new Vector3(0,1,0)
  function line(a,b,r,color=white) {
    const delta = new Vector3().subVectors(b,a)
    const mid = a.clone().lerp(b,.5), len = delta.length()
    add(pole,pearl,color,mid.x,mid.y,mid.z,r,len,r,new Quaternion().setFromUnitVectors(up,delta.normalize()))
  }

  function skyline() {
    const rng = createRandom(bay.skylineSeed)
    const {x:cx,z:cz,height,radius,towers} = bay.skyline
    const taper = new CylinderGeometry(.69,1,1,36)
    const column = new CylinderGeometry(1,1,1,16)
    const base = bay.sea - 1
    // Distant crescent of reclaimed land with a pair of white viaducts.
    add(ball,pearl,0x49a97f,0,base,-181,175,6,64)
    for (const h of [3,7]) {
      add(box,pearl,white,0,base+h,-131,229,1.15,8)
      for (let i=-105;i<=105;i+=10) add(box,pearl,ice,i,base+h/2,-131,1.25,h,5)
    }
    // Rooftop gardens break up the base of the skyline at the waterline.
    const shrub = new SphereGeometry(1,8,5)
    for (let i=0;i<96;i++) {
      const x = (i-48)*2.32, h = 1.24+1.76*Math.sin(1.76*i)**2
      add(shrub,pearl,i%3 ? 0x49b846 : 0x77c336,x,base+5,-132,2.7,h,2.5)
    }
    const blues = [0x0988d5,0x10c4ea,0x2993e4,0x376bc4,0x70cdff,0x569fd6]
    for (let i=0;i<towers;i++) {
      const front = i < 17
      const x = front ? (i-8)*14+rng.range(-3,3) : rng.range(-156,156)
      const z = front ? rng.range(-156,-126) : rng.range(-221,-160)
      if (Math.abs(x-cx)<14 && front) continue
      const h = (front ? rng.range(14,46) : rng.range(25,74)) * (1-.35*Math.abs(x)/156)
      const r = rng.range(4.3,8.3), round = rng()<.35
      const body = round ? column : box
      const w = round ? r : 1.75*r, angle = round ? 0 : rng.range(-.6,.6)
      add(body,glass,rng.pick(blues),x,base+h/2,z,w,h,w,0,angle)
      for (let j=1;j<=(low ? 1 : 3);j++) {
        const y = base+h/j
        add(body,pearl,white,x,y,z,w*1.016,j===1 ? 1.3 : .48,w*1.016,0,angle)
      }
      add(body,pearl,ice,x,base+h+1,z,w*.73,1.6,w*.73,0,angle)
      if (i%3===0) add(pole,pearl,white,x,base+h+4,z,.17,7,.17)
      if (!round && !low) for (const s of [-1,1]) {
        const dx = Math.cos(angle)*s + Math.sin(angle), dz = Math.cos(angle)-Math.sin(angle)*s
        add(box,pearl,white,x+dx*w*.5,base+h/2,z+dz*w*.5,.62,h,.62,0,angle)
      }
    }
    // The needle: a lenticular crown and suspended halo around a tapered shaft.
    add(taper,glass,0x07aee8,cx,base+height/2,cz,radius,height,radius)
    for (let i=0;i<9;i++) {
      const y = height*i/9, r = radius*(1-.31*i/9)
      add(disc,pearl,i%2 ? white : ice,cx,base+y,cz,r+.21,.55,r+.21)
    }
    for (let i=0;i<8;i++) {
      const a = i*pi/4, x = radius*Math.cos(a), z = radius*Math.sin(a)
      line(new Vector3(cx+x,base,cz+z),new Vector3(cx+x*.69,base+height,cz+z*.69),.31)
    }
    const top = base+height
    add(ball,glass,0x61cdff,cx,top,cz,radius*.71,8,radius*.71)
    add(disc,pearl,white,cx,top,cz,radius*.74,1.2,radius*.74)
    add(pole,pearl,white,cx,top+6,cz,.23,16,.23)
    for (const [r,mat] of [[18,rim],[20,thin]]) add(mat,pearl,white,cx,top-3,cz,r,r,r,1.48,0,.2)
    flush()
  }

  function sunleaf(plant) {
    const {x,y,z,radius:r} = bay.garden
    for (let i=0;i<5;i++) {
      const bottom = y+4*i, rad = r-i*.43
      add(disc,glass,i%2 ? 0x0883b8 : 0x18afd1,x,bottom+2,z,rad,4,rad)
      add(disc,pearl,white,x,bottom+.18,z,rad+1.55,.6,rad+1.55)
      add(rim,pearl,white,x,bottom+.47,z,rad+1.2,rad+1.2,rad+1.2,pi/2)
      add(thin,pearl,ice,x,bottom+1.22,z,rad+1.4,rad+1.4,rad+1.4,pi/2)
      for (let j=0;j<24;j++) {
        const a = tau*j/24
        const px = x+Math.sin(a)*(rad+.89), pz = z+Math.cos(a)*(rad+.89)
        if (j%3===0) add(pole,pearl,white,px,bottom+2,pz,.14,4,.14)
        if (i>0 || j%6>1) {
          plant(px,bottom+1,pz,1.27, .88+.28*Math.sin(a*8+i))
          if (i>0 && j%2) plant(px,bottom+1.69,pz,.66,1.07)
        }
      }
    }
    add(disc,pearl,white,x,y+20,z,r,.83,r)
    for (let i=0;i<13;i++) plant(x+5*Math.sin(i*.483),y+20.5,z+5*Math.cos(i*.483),1.9,2.5)
    add(disc,glass,0x0eb4cd,x,y+21,z,4,3,4)
    add(disc,pearl,white,x,y+22.6,z,4.3,.5,4.3)
  }

  function conservatories() {
    const dome = new SphereGeometry(1,40,16,0,tau,0,pi*.5)
    const arch = new TorusGeometry(1,.016,6,36,pi)
    for (const [x,z,r] of bay.domes) {
      const y = elevation(x,z)
      add(disc,pearl,white,x,y,z,r+.6,3,r+.6)
      add(dome,glass,0x277fea,x,y+1,z,r,r*.92,r)
      for (let i=0;i<9;i++) add(arch,pearl,white,x,y+1,z,r*1.012,r*.94,r,0,pi*i/9)
      for (const h of [.38,.7]) {
        const rad = r*Math.sqrt(1-h*h)
        add(thin,pearl,white,x,y+1+r*h*.92,z,rad,rad,rad,pi/2)
      }
      add(rim,pearl,white,x,y+1.4,z,r,r,r,pi/2)
      add(ball,pearl,white,x,y+1+r*.92,z,1.42,.52,1.42)
    }
  }

  function tideHall(plant) {
    const {x,y,z,w,d,height:h,entry} = bay.hall
    const panel = shader(uniforms,`
      vec3 env = textureCube(reflections,refl).rgb;
      float shine = pow(max(0.,dot(refl,sun)),16.);
      vec3 c = mix(vec3(.01,.57,.91),env,.46) + .17*st.y + shine;
      gl_FragColor = vec4(c,.37+.42*rim+.18*(1.-st.y)+.19*abs(n.y));
    `,{side:DoubleSide,transparent:true,depthWrite:false,forceSinglePass:true,name:'Tide Hall glazing',weather:overcast+hallRuns})
    const pane = new PlaneGeometry()
    const tile = shader(uniforms,`
      vec2 p = P.xz - vec2(${x}.0,${z}.0);
      vec2 grout = abs(fract(p*.67)-.5);
      float rad = length(p);
      float band = abs(rad-3.81);
      vec3 c = mix(vec3(.77,.878,.924),vec3(.953,.98,1.),.5+.48*cos(rad*1.37));
      c = mix(c,vec3(.0,.67,.82),.81*(1.-smoothstep(.09,.114,band)));
      c += .13*smoothstep(.477,.5,max(grout.x,grout.y));
      c -= .15*pow(max(0.,cos(p.y*3.14159)),16.);
      c *= .71+.29*smoothstep(.3,2.,length(abs(p)-vec2(6.,5.)));
      c = mix(c,textureCube(reflections,refl).rgb,.09+.38*rim);
      gl_FragColor = vec4(c,1.);
    `,{name:'Tide Hall mosaic'})
    add(box,tile,white,x,y-.17,z,w+2,.37,d+2)
    // Suspended glass drops below the central skylight, clear of the camera.
    for (let i=0;i<7;i++) {
      const a = i*tau/7
      const px = x+2.92*Math.sin(a), pz = z+2.92*Math.cos(a)
      const drop = y+5.21+.64*Math.sin(2*a)
      line(new Vector3(px,y+10.28,pz),new Vector3(px,drop,pz),.027)
      add(ball,finishes.bubble,white,px,drop,pz,.65)
      add(ball,pearl,i%2 ? 0x46e7fd : 0xffbf16,px,drop,pz,.25)
    }
    for (const side of [-1,1]) {
      const end = z+side*d/2
      add(pane,panel,white,x+side*w/2,y+h/2,z,d,h,1,0,pi/2)
      for (let i=0;i<=6;i++) add(pole,pearl,white,x+side*w/2,y+h/2,z-d/2+d*i/6,.14,h,.14)
      for (const s of [-1,1]) {
        const mid = x+s*(w+entry)/4, length = (w-entry)/2
        add(pane,panel,white,mid,y+h/2,end,length,h,1)
        for (let i=0;i<3;i++) add(pole,pearl,white,x+s*(entry/2+i*length/3),y+h/2,end,.117,h,.117)
        add(box,pearl,blue,mid,y+.2,end,length,.32,.28)
        const bx = x+s*(w/2-2), bz = z+side*(d/2-2)
        add(disc,pearl,white,bx,y+.45,bz,.81,.9,.81)
        add(disc,pearl,ice,bx,y+.8,bz,.87,.13,.87)
        add(pole,pearl,0x986945,bx,y+1.6,bz,.123,1.9,.123)
        plant(bx,y+2.45,bz,1.21,1.37)
      }
      add(box,pearl,white,x,y+h-.23,end,w+.44,.5,.43)
      add(box,pearl,white,x,y+h-1.06,end,w,.11,.21)
      add(box,pearl,ice,x,y+h-1.38,end,entry,.51,.37)
      add(box,pearl,white,x+side*w/2,y+h-.26,z,.52,.54,d)
      add(box,pearl,white,x+side*w/2,y+1,z,.14,.11,d)
    }
    // A curved vault with a glass skylight and white projecting ribs.
    const arch = new TorusGeometry(1,.031,8,38,pi)
    const vault = new CylinderGeometry(1,1,1,40,1,true,0,pi).rotateX(pi/2)
    add(vault,panel,0x159fdb,x,y+h,z,4.4,w*.6,d+4,0,0,pi/2)
    for (let i=0;i<=9;i++) {
      const depth = z+(i/9-.5)*(d+4)
      add(arch,pearl,white,x,y+h,depth,w*.604,4.57,i%9===0 ? 15 : 5)
    }
    for (const s of [-1,1]) {
      add(box,pearl,white,x+s*w*.59,y+h,z,.72,.44,d+4.6)
      add(box,pearl,ice,x+s*w*.58,y+h-.29,z,.22,.18,d+4)
    }
    const skylight = new SphereGeometry(1,32,10,0,pi,0,pi/2)
    for (const side of [-1,1]) add(skylight,panel,white,x,y+h,z+side*d/2,w*.595,4.4,.1,0,side<0 ? pi : 0)
  }

  function windFarm() {
    const rotors = []
    for (const [x,z,h] of bay.turbines) {
      const y = elevation(x,z)
      add(new CylinderGeometry(.29,.7,1,14),pearl,white,x,y+h/2,z,1,h,1)
      add(ball,pearl,white,x,y+h,z,.76,.74,1.35)
      const rotor = new Group()
      rotor.position.set(x,y+h,z+1.38)
      rotor.rotation.y = -.22
      const blades = batch(rotor)
      for (let i=0;i<3;i++) {
        const a = i*tau/3, len = h*.54
        blades.add(new CylinderGeometry(.12,.64,1,7),pearl,white,-Math.sin(a)*len/2,Math.cos(a)*len/2,0,1,len,.39,0,0,a)
        blades.add(ball,pearl,ice,-Math.sin(a)*len*.94,Math.cos(a)*len*.94,0,.18,len*.074,.12,0,0,a)
      }
      blades.add(ball,pearl,white,0,0,.14,.79,.79,.65)
      blades.flush()
      rotor.rotation.z = x
      scene.add(rotor)
      rotors.push(rotor)
    }
    return dt => rotors.forEach((rotor,i)=> {rotor.rotation.z += dt*(.44+i*.043)})
  }
  return {skyline,sunleaf,conservatories,tideHall,windFarm,flush}
}
