import {
  BufferGeometry, CanvasTexture, CylinderGeometry, DoubleSide, Float32BufferAttribute,
  IcosahedronGeometry, PlaneGeometry, Quaternion, SphereGeometry, Vector3,
} from 'three'
import { bay } from '../../config.js'
import { createRandom } from '../../world/random.js'
import { coast, elevation, surface } from './terrain.js'
import { batch, shader } from './render.js'
import { fractureGeometry, shatter, snap } from './fracture.js'

// A sunlit spray with paired leaves. The alpha cutout breaks up the smooth
// outline of each crown and stays on the fragments as the wind strips it.
function leafTexture() {
  const canvas = document.createElement('canvas')
  canvas.width = canvas.height = 512
  const ctx = canvas.getContext('2d')
  const rand = createRandom(bay.plantSeed)
  ctx.translate(256,256)
  for (let i=0;i<18;i++) {
    ctx.rotate(2.4)
    const length = rand.range(93,212)
    ctx.fillStyle = '#665638'
    ctx.fillRect(-1,0,2,length)
    for (let j=0;j<9;j++) for (const side of [-1,1]) {
      const shade = Math.floor(rand.range(125,256))
      ctx.fillStyle = 'rgb('+shade+','+shade+','+shade+')'
      ctx.beginPath()
      ctx.ellipse(side*rand.range(9,21),length*j/9+21,rand.range(16,34),rand.range(7,15),
        side*rand.range(.34,1.34),0,Math.PI*2)
      ctx.fill()
    }
  }
  return new CanvasTexture(canvas)
}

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
  const leaf = fractureGeometry(new IcosahedronGeometry(1,low ? 1 : 2))
  const simple = fractureGeometry(new IcosahedronGeometry(1,1))
  const spray = fractureGeometry(new PlaneGeometry())
  const sprays = createRandom(bay.plantSeed+1)
  uniforms.sprig = { value:leafTexture() }
  const edgeLeaves = shader(uniforms,`
    vec4 leaf = texture2D(sprig,st);
    if (leaf.a < .44) discard;
    float lit = .48+.37*abs(dot(n,sun))+.31*leaf.r;
    vec3 c = tint * lit * (.48+.66*leaf.r) + vec3(.11,.064,.01)*pow(leaf.r,3.);
    gl_FragColor = vec4(haze(c,d),1.);
  `,{name:'Leaf sprays',side:DoubleSide,...shatter,
    vertex:shatter.vertex+`P.x += (1.-storm)*.045*sin(2.9*time+P.y*2.+P.z);`})
  const leaves = shader(uniforms,`
    float a = texture2D(detail,P.xy*.48+P.z*.32).r;
    float b = texture2D(detail,P.xz*.16+P.y*.05).b;
    if (a < .19+.31*rim) discard;
    float light = clamp(.21+.47*dot(n,sun)+.25*n.y+.47*b+.74*(a-.5),0.,1.);
    vec3 c = mix(tint*vec3(.11,.45,.68)+vec3(.0,.035,.086),tint,light);
    c += vec3(.28,.22,.021)*pow(light,4.) + vec3(.06,.17,.01)*rim;
    gl_FragColor = vec4(haze(c,d),1.);
  `,{name:'Leaf clusters',...shatter})
  const bark = `
    vec2 grain = vec2(st.x*1.5,st.y*.34);
    float ridge = texture2D(detail,grain).r;
    float split = texture2D(detail,grain*2.8+.025*ridge).g;
    vec3 c = tint*(.53 + .36*dot(n,sun) + .65*ridge-.26*split);
    gl_FragColor = vec4(haze(c,d),1.);
  `
  const stem = shader(uniforms,bark,{name:'Bark'})
  const broken = shader(uniforms,bark,{name:'Broken limbs',vertex:snap})
  const palmLeaf = shader(uniforms,`
    vec3 c = tint*(.67+.42*abs(dot(n,sun)))+.06*rim;
    gl_FragColor = vec4(haze(c,d),1.);
  `,{name:'Palm fronds',side:DoubleSide,...shatter,
    vertex:shatter.vertex+`P.y+=.041*(1.-storm)*sin(time*2.+P.x+P.z)*position.z;`})
  const up = new Vector3(0,1,0)
  const greens = [0x4eae21,0x37b53b,0x37a625,0x69bf2c,0x45c31e,0x139956]
  function plant(x,y,z,r,h) {
    add(leaf,leaves,rand.pick(greens),x,y,z,r,h,r,0,rand()*6)
  }
  function groves() {
    const branch = new CylinderGeometry(.34,1,1,5)
    const fork = createRandom(bay.corruption.fractureSeed)
    function limb(from,to,width,loose) {
      const delta = to.clone().sub(from)
      const mid = from.clone().lerp(to,.5)
      add(branch,loose ? broken : stem,0x78503b,mid.x,mid.y,mid.z,width,delta.length(),width,
        new Quaternion().setFromUnitVectors(up,delta.normalize()))
    }
    for (const {x,y,z,s,phase} of layout.trees) {
      const detailed = Math.hypot(x,z-20)<(low ? 48 : 66)
      add(twig,stem,0x895639,x,y+1.82*s,z,.31*s,4.52*s,.31*s)
      const count = detailed ? (low ? 5 : 9) : (low ? 2 : 3)
      const green = rand.pick(greens)
      function crown(geometry,color,cx,cy,cz,r,h,angle) {
        add(geometry,leaves,color,cx,cy,cz,r,h,r,0,angle)
        const count = detailed ? (low ? bay.lowSprigs : bay.sprigs) : 4
        for (let k=0;k<count;k++) {
          const a = k*2.4+phase, dy = (k+.5)*2/count-1, radius = Math.sqrt(1-dy*dy)*r*.93
          const span = r*sprays.range(.71,1.05)
          add(spray,edgeLeaves,color,cx+radius*Math.sin(a),cy+dy*h*.93,cz+radius*Math.cos(a),
            span,span,1,-Math.asin(dy)+sprays.range(-.56,.56),a+.35,sprays()*6.28)
        }
      }
      crown(detailed ? leaf : simple,green,x,y+5*s,z,2.34*s,2.47*s,0)
      for (let i=0;i<count;i++) {
        const a = i*2.4+phase, r = s*rand.range(1.19,1.93)
        const dx = Math.cos(a)*r, dz = Math.sin(a)*r, dy = (3.84+.96*(i%3))*s
        const scale = rand.range(1.28,1.79)*s
        crown(simple,i%3 ? green : rand.pick(greens),x+dx,y+dy,z+dz,scale,scale*1.18,a)
        if (i<4) {
          // Crooked, tapering forks are mostly concealed until the leaves rip off.
          const end = new Vector3(x+dx,y+dy,z+dz)
          const base = new Vector3(x,y+s*(1.44+.22*i),z)
          const bend = base.clone().lerp(end,.49)
          bend.x += .29*s*Math.sin(a)
          bend.z -= .29*s*Math.cos(a)
          limb(base,bend,.22*s,false)
          limb(bend,end,.137*s,false)
          for (let j=0;j<(detailed ? 3 : 2);j++) {
            const angle = a+fork.range(-1.8,1.8)
            const dir = new Vector3(Math.cos(angle),fork.range(.25,1.4),Math.sin(angle))
            const joint = end.clone().addScaledVector(dir,.78*s)
            limb(end,joint,.083*s,false)
            for (const side of [-1,1]) {
              const tip = joint.clone().addScaledVector(dir,.66*s)
              tip.x += side*.4*s*Math.sin(angle)
              tip.z -= side*.4*s*Math.cos(angle)
              limb(joint,tip,.042*s,side===1 || j===1)
            }
          }
        }
      }
    }
    const feather = fractureGeometry(frond(22)), blade = fractureGeometry(frond(8))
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
  function update(elapsed) {
    // Retire the entire batch after its last fragments have hit the ground.
    leaves.visible = edgeLeaves.visible = palmLeaf.visible = elapsed < bay.corruption.collapseSpread + 3.1
  }
  return {plant,groves,flowers,flush,update,dispose:()=>uniforms.sprig.value.dispose()}
}
