import {
  BufferGeometry, CylinderGeometry, DoubleSide, Float32BufferAttribute,
  IcosahedronGeometry, Quaternion, SphereGeometry, Vector3,
} from 'three'
import { GLTFLoader } from 'three/addons/loaders/GLTFLoader.js'
import { bay } from '../../config.js'
import { createRandom } from '../../world/random.js'
import { coast, elevation, surface } from './terrain.js'
import { batch, shader } from './render.js'
import { fractureGeometry, shatter, snap } from './fracture.js'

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
  // Original shrubs on the buildings are separate from the tree canopy.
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
  // Seat the flared roots in the slope without leaning the whole trunk.
  const wood = shader(uniforms,bark,{name:'Eco trunks',vertex:`
    if (position.y < .55) {
      float floorY = texture2D(land,P.xz/(${bay.terrainSize.toFixed(1)}+cellSize)+.5).r;
      P.y += (floorY-transform[3].y)*(1.-smoothstep(.05,.55,position.y));
    }
  `})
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
  // One indexed canopy and one trunk per silhouette. Each clump shares
  // a baked centre with its leaf fans, even as the storm pulls it apart.
  const grove = shader(uniforms,`
    float face = dot(n,sun);
    float light = clamp(.09 + .5*st.x + .22*st.y + .18*n.y + .28*face,0.,1.);
    vec3 shade = tint*vec3(.21,.49,.72) + vec3(.018,.04,.065);
    vec3 c = mix(shade,tint,light);
    c += vec3(.31,.15,.018)*light*light + vec3(.105,.15,.025)*rim*light;
    gl_FragColor = vec4(haze(c,d),1.);
  `,{name:'Eco crowns', side:DoubleSide, ...shatter, vertex:shatter.vertex+`
    float sway = (1.-storm)*smoothstep(1.9,8.,position.y);
    float breeze = time*${bay.breeze.speed.toFixed(3)} + dot(P.xz,vec2(.53,.38));
    P.xz += sway*${bay.breeze.reach.toFixed(3)}*(sin(breeze)+.36*sin(breeze*1.7+P.y))*vec2(1.,.42);
    P.y += sway*.028*sin(2.1*breeze+position.x);
  `})
  async function groves() {
    const {scene: models} = await new GLTFLoader().loadAsync('/bay/trees.glb')
    const shapes = models.children.filter(n => n.name.startsWith('Trunk')).map(({name,geometry:trunk}) => {
      const i = name.slice('Trunk'.length)
      const part = name => models.getObjectByName(name+i).geometry
      const canopy = [part('Crown')]
      if (!low) canopy.push(part('Leaves'))
      for (const mesh of canopy) {
        mesh.setAttribute('pivot',mesh.getAttribute('_pivot'))
        mesh.deleteAttribute('_pivot')
      }
      return {trunk, canopy, tips:models.children.filter(n => n.name.startsWith('Tip'+i+'_'))}
    })
    const rotation = new Quaternion(), turn = new Quaternion(), point = new Vector3()
    for (const [i,{x,y,z,s,phase}] of layout.trees.entries()) {
      const {trunk,canopy,tips} = shapes[i%shapes.length]
      const green = rand.pick(bay.crowns)
      rotation.setFromAxisAngle(up,phase)
      add(trunk,wood,0xa5653d,x,y,z,s,s,s,rotation)
      for (const mesh of canopy) add(mesh,grove,green,x,y,z,s,s,s,rotation)
      for (const tip of tips) {
        point.copy(tip.position).applyQuaternion(rotation).multiplyScalar(s)
        const size = tip.scale
        add(tip.geometry,broken,0x895639,x+point.x,y+point.y,z+point.z,
          size.x*s,size.y*s,size.z*s,turn.multiplyQuaternions(rotation,tip.quaternion))
      }
      // Keep the existing seeded palms and meadow in exactly the same places.
      const near = Math.hypot(x,z-20)<(low ? 48 : 66)
      const draws = near ? (low ? 12 : 21) : (low ? 5 : 7)
      for (let j=0;j<draws;j++) rand()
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
    leaves.visible = grove.visible = palmLeaf.visible = elapsed < bay.corruption.collapseSpread + 3.1
  }
  return {plant,groves,flowers,flush,update}
}
