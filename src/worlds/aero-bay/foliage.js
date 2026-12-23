import {
  BufferGeometry, CylinderGeometry, DoubleSide, Float32BufferAttribute,
  IcosahedronGeometry, Quaternion, SphereGeometry, Vector3,
} from 'three'
import { bay } from '../../config.js'
import { createRandom } from '../../world/random.js'
import { coast, elevation, surface } from './terrain.js'
import { batch, shader } from './render.js'

// Each leaflet tapers from a curved central spine. Far palms use a plain
// continuous strip with the same arc and silhouette.
function frond(segments) {
  const vertices = []
  function point(t,side) {
    const width = Math.sin(t*Math.PI)**.69
    return [side*.58*width, 4.7*t-5.38*t*t-.29*Math.abs(side)*width, 3.36*t]
  }
  for (let i=0;i<segments;i++) {
    const a = i/segments, b = (i+1)/segments
    for (const s of [-1,1]) {
      const q = segments>10 ? .042 : 0
      const left = point(a,0), right = point(b,0)
      const tip = point(Math.min(1,a+q),s), next = point(Math.min(1,b+q*.5),s)
      vertices.push(...left,...right,...tip,...tip,...right,...next)
    }
  }
  const geo = new BufferGeometry()
  geo.setAttribute('position',new Float32BufferAttribute(vertices,3))
  geo.computeVertexNormals()
  return geo
}

export function foliage(scene, layout, uniforms, finishes, low) {
  const {add,flush} = batch(scene)
  const rand = createRandom(bay.plantSeed)
  const twig = new CylinderGeometry(.66,1,1,8)
  const palmTrunk = new CylinderGeometry(.16,.25,1,10,8)
  const leaf = new IcosahedronGeometry(1,low ? 1 : 2), simple = new IcosahedronGeometry(1,1)
  const leaves = shader(uniforms,`
    float a = texture2D(detail,P.xy*.48+P.z*.32).r;
    float b = texture2D(detail,P.xz*.16+P.y*.05).b;
    float light = clamp(.29+.47*dot(n,sun)+.25*n.y+.47*b+.55*(a-.5),0.,1.);
    vec3 c = mix(tint*vec3(.11,.45,.68)+vec3(.0,.035,.086),tint,light);
    c += vec3(.28,.22,.021)*pow(light,4.) + vec3(.06,.17,.01)*rim;
    gl_FragColor = vec4(haze(c,d),1.);
  `,{name:'Leaf clusters'})
  const stem = shader(uniforms,`
    vec3 c = tint*(.74 + .33*dot(n,sun) + .13*fract(P.y*3.3));
    gl_FragColor = vec4(haze(c,d),1.);
  `,{name:'Bark'})
  const palmLeaf = shader(uniforms,`
    vec3 c = tint*(.67+.42*abs(dot(n,sun)))+.06*rim;
    gl_FragColor = vec4(haze(c,d),1.);
  `,{name:'Palm fronds',side:DoubleSide,vertex:`P.y+=.041*sin(time*2.+P.x+P.z)*position.z;`})
  const up = new Vector3(0,1,0)
  const greens = [0x4eae21,0x37b53b,0x37a625,0x69bf2c,0x45c31e,0x139956]
  function plant(x,y,z,r,h) {
    add(leaf,leaves,rand.pick(greens),x,y,z,r,h,r,0,rand()*6)
  }
  function groves() {
    for (const {x,y,z,s,phase} of layout.trees) {
      const detailed = Math.hypot(x,z-20)<(low ? 48 : 66)
      add(twig,stem,0x895639,x,y+1.82*s,z,.31*s,4.52*s,.31*s)
      const count = detailed ? (low ? 5 : 9) : (low ? 2 : 3)
      const green = rand.pick(greens)
      add(detailed ? leaf : simple,leaves,green,x,y+5*s,z,2.34*s,2.47*s,2.37*s)
      for (let i=0;i<count;i++) {
        const a = i*2.4+phase, r = s*rand.range(1.19,1.93)
        const dx = Math.cos(a)*r, dz = Math.sin(a)*r, dy = (3.84+.96*(i%3))*s
        const scale = rand.range(1.28,1.79)*s
        add(simple,leaves,i%3 ? green : rand.pick(greens),x+dx,y+dy,z+dz,scale,scale*1.18,scale,0,a)
        if (i<4) {
          const delta = new Vector3(dx,dy-1.55*s,dz)
          add(twig,stem,0x865333,x+dx/2,y+1.55*s+delta.y/2,z+dz/2,.175*s,delta.length(),.175*s,
            new Quaternion().setFromUnitVectors(up,delta.normalize()))
        }
      }
    }
    const feather = frond(22), blade = frond(8)
    for (const {x,y,z,s,phase} of layout.palms) {
      const h = s*5.7
      add(palmTrunk,stem,0xb57d54,x,y+h*.48,z,s,h*1.11,s)
      for (let i=0;i<14;i++) {
        const length = s*rand.range(.78,1.14)
        add(low || Math.abs(x)>55 ? blade : feather,palmLeaf,rand.pick(greens),
          x,y+h,z,length,length,length,i<8 ? .18 : -.59,phase+i*2.4)
      }
      for (let i=0;i<4;i++) add(simple,stem,0x93833b,x+.22*Math.sin(i*1.6),y+h-.24,z+.22*Math.cos(i*1.6),.18*s,.26*s,.18*s)
    }
  }
  function flowers() {
    const petal = new SphereGeometry(1,5,3)
    const {pearl} = finishes
    for (let i=0;i<420;i++) {
      const x = rand.range(-58,58), z = rand.range(-32,68)
      if (surface(x,z)<.5 || z < coast(x)+11) continue
      const tone = rand.pick([0xffffee,0xffda18,0xff6670,0xff98e1,0xffffee,0xffcc24])
      const close = Math.abs(x)<27 && z>0
      for (let j=0;j<(close ? 12 : 6);j++) {
        const px = x+rand.range(-1.62,1.62), pz = z+rand.range(-1.48,1.48)
        if (surface(px,pz)<.18) continue
        const py = elevation(px,pz), h = rand.range(.21,.48)
        add(twig,stem,0x43882d,px,py+h/2,pz,.014,h,.014)
        if (close && !low) {
          for (let k=0;k<5;k++) {
            const a = k*1.257
            add(petal,pearl,tone,px+.069*Math.sin(a),py+h,pz+.069*Math.cos(a),.045,.029,.073,-.33,a)
          }
          add(petal,pearl,0xffb21e,px,py+h+.02,pz,.05,.043,.05)
        } else add(petal,pearl,tone,px,py+h,pz,.113,.064,.113)
      }
    }
  }
  return {plant,groves,flowers,flush}
}
