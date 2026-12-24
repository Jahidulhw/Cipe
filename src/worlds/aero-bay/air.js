import {
  AdditiveBlending, CatmullRomCurve3, CylinderGeometry, DoubleSide, Group, InstancedBufferAttribute, InstancedBufferGeometry, Mesh,
  PlaneGeometry, SphereGeometry, TorusGeometry, TubeGeometry, Vector3,
} from 'three'
import { bay } from '../../config.js'
import { createRandom } from '../../world/random.js'
import { bloodPool, rainPaint, rainShape } from './gore.js'
import { batch, overcast, shader } from './render.js'
import { fractureGeometry, plunge, shatter } from './fracture.js'
import { elevation } from './terrain.js'

const pi = Math.PI, white = 0xf9ffff

// Wind-driven flakes occupy a moving volume around the camera. Wrap in world
// space so they pass behind enemies and keep drifting as the player turns.
function fallout(scene, uniforms, low) {
  const { ash, lowAsh, ashRange, fractureSeed } = bay.corruption
  const rand = createRandom(fractureSeed)
  const geo = new InstancedBufferGeometry()
  const plane = new PlaneGeometry()
  geo.setIndex(plane.index)
  for (const [name,attribute] of Object.entries(plane.attributes)) geo.setAttribute(name,attribute)
  geo.instanceCount = low ? lowAsh : ash
  geo.setAttribute('seed',new InstancedBufferAttribute(Float32Array.from({length:geo.instanceCount*4},rand),4))
  const flakes = new Mesh(geo,shader(uniforms,`
    float alpha = smoothstep(.55,1.7,d)*(1.-smoothstep(9.,${ashRange.toFixed(1)},d));
    float shape = 1.-smoothstep(.12,.5,length(st-.5));
    gl_FragColor = vec4(tint,alpha*shape*.68);
  `,{name:'Windblown ash',transparent:true,depthWrite:false,weather:'',
    declarations:'attribute vec4 seed;',vertex:`
      const float reach = ${ashRange.toFixed(1)};
      vec3 radius = vec3(reach,reach*.53,reach);
      vec3 drift = time*vec3(1.55+seed.w,-.66-seed.w,.41);
      drift += .47*sin(time*vec3(2.,1.,1.6)+seed.xyz*TAU);
      vec3 offset = mod(seed.xyz*radius*2.+drift-cameraPosition+radius,radius*2.)-radius;
      float width = .023+.059*seed.w;
      vec3 flake = position*width;
      flake.y *= .33+.67*abs(sin(3.*time+seed.z*TAU));
      flake.x -= flake.y*.84;
      P = cameraPosition+offset+flake*mat3(viewMatrix);
      tint = vec3(mix(.014,.83,step(.61,seed.x)));
    `}))
  flakes.frustumCulled = false
  flakes.visible = false
  scene.add(flakes)
  return flakes
}

// The same way, and for a few seconds only: blood comes down with it.
function rainfall(scene, uniforms, low) {
  const { drops, lowDrops, rainRange, fractureSeed } = bay.corruption
  const rand = createRandom(fractureSeed + 1)
  const geo = new InstancedBufferGeometry()
  const plane = new PlaneGeometry()
  geo.setIndex(plane.index)
  for (const [name,attribute] of Object.entries(plane.attributes)) geo.setAttribute(name,attribute)
  geo.instanceCount = low ? lowDrops : drops
  geo.setAttribute('seed',new InstancedBufferAttribute(Float32Array.from({length:geo.instanceCount*4},rand),4))
  const rain = new Mesh(geo,shader(uniforms,rainPaint(rainRange),{name:'Red rain',transparent:true,depthWrite:false,side:DoubleSide,weather:'',...rainShape(rainRange)}))
  rain.frustumCulled = false
  rain.visible = false
  scene.add(rain)
  return rain
}

function orbitGarden(scene, uniforms, finishes, add, ball, ring) {
  const {x,y,z,radius:r} = bay.plaza
  const {pearl} = finishes
  const floor = shader(uniforms,`
    vec2 grid = abs(fract(P.xz*.72)-.5);
    float seam = smoothstep(.485,.5,max(grid.x,grid.y));
    vec3 env = textureCube(reflections,refl).rgb;
    vec3 c = mix(vec3(.18,.796,.89),vec3(.76,1.,1.),.5+.45*cos(length(P.xz-vec2(${x}.0,${z}.0))*1.7));
    c = mix(c,env,.35+.44*rim)+.18*seam;
    c += .49*pow(max(dot(refl,sun),.0),60.);
    gl_FragColor = vec4(haze(c,d),1.);
  `,{name:'Reflecting plaza',weather:overcast+bloodPool})
  const disc = new CylinderGeometry(1,1,1,96)
  add(disc,floor,white,x,y-.09,z,r,.26,r)
  for (const radius of [r-1,r-.23,4.4,6.8]) add(ring,pearl,white,x,y+.012,z,radius,radius,6,pi/2)
  add(disc,pearl,white,x,y+.26,z,3.21,.51,3.21)
  add(disc,pearl,0x06c2f1,x,y+.59,z,2.82,.24,2.82)
  add(disc,pearl,white,x,y+.79,z,2.26,.24,2.26)
  const globe = shader(uniforms,`
    vec2 uv = st + vec2(.009*time,0.);
    vec2 cell = abs(fract(uv*vec2(24.,12.))-.5);
    float grid = smoothstep(.478,.499,max(cell.x,cell.y));
    vec2 map = vec2(sin(uv.x*TAU),cos(uv.x*TAU))*.144 + vec2(.42,uv.y*.285);
    float landmass = texture2D(detail,map).r + .16*texture2D(detail,map*3.).b;
    vec3 sea = mix(vec3(.024,.408,.841),vec3(.06,.951,1.),st.y);
    vec3 c = mix(sea,vec3(.48,.944,.082),smoothstep(.586,.61,landmass));
    c += .28*grid;
    c *= .85+.27*max(0.,dot(n,sun));
    c += textureCube(reflections,refl).rgb*.2 + .74*rim;
    c += .74*smoothstep(.92,.97,dot(normalize(v+vec3(-.55,.88,0.)),n));
    gl_FragColor = vec4(c,.92);
  `,{name:'Glass planet',transparent:true,...shatter})
  const orb = new Mesh(fractureGeometry(ball),globe)
  orb.position.set(x,y+6.17,z)
  orb.scale.setScalar(4.1)
  scene.add(orb)
  const band = new TorusGeometry(1,.023,10,96)
  for (const [i,a] of [1.26,1.34,2.03].entries()) {
    const radius = 5.35+i*.46
    add(band,pearl,i===1 ? 0x67ffea : white,x,y+6.17,z,radius,radius,radius,a,.54*i,.52)
  }
  add(ball,pearl,0xffd43e,x+5.37,y+5.42,z,.54)
  return orb
}

export function atmosphere(scene, uniforms, finishes, low) {
  const rand = createRandom(bay.skySeed)
  const {add,flush} = batch(scene)
  const {pearl,bubble} = finishes
  const globe = new SphereGeometry(1,48,32), ball = new SphereGeometry(1,20,14)
  const ring = new TorusGeometry(1,.013,6,96)
  const planet = orbitGarden(scene,uniforms,finishes,add,globe,ring)
  const ash = fallout(scene,uniforms,low), rain = rainfall(scene,uniforms,low)

  const balloon = shader(uniforms,`
    float stripe = floor(st.x*24.);
    vec3 c = mod(stripe,3.)<1. ? vec3(1.,.968,.886) : tint;
    c = mix(c,vec3(.971,.346,.133),step(.5,mod(stripe,6.)/6.)*.32);
    c *= .74+.31*max(0.,dot(n,sun))+.12*sin(fract(st.x*24.)*3.14159);
    c += rim*.44;
    gl_FragColor = vec4(haze(c,d),1.);
  `,{name:'Silk balloons',vertex:plunge})
  const wicker = shader(uniforms,'gl_FragColor = vec4(haze(tint,d),1.);',{name:'Baskets',vertex:plunge})
  const basket = new CylinderGeometry(1,.78,1,8)
  const skirt = new CylinderGeometry(.67,.22,1,24,1,true)
  const balloons = [
    [34,16,-37,3.04,0xff633e],[-36,24,-39,2.48,0xffb411],[65,32,-74,2.4,0xd02078],
    [-42,17,70,3.22,0x0dbbd2],[80,23,39,2.9,0xffba14],[-17,11,-22,1.53,0xfd557c],
  ]
  for (const [x,y,z,r,color] of balloons) {
    add(globe,balloon,color,x,y,z,r,r*1.15,r)
    add(skirt,balloon,color,x,y-r*1.17,z,r,r*.61,r)
    add(basket,wicker,0xbf7142,x,y-1.75*r,z,.23*r,.28*r,.23*r)
    add(basket,wicker,0x744f4c,x,y-1.53*r,z,.046*r,.35*r,.046*r)
  }
  flush()
  const bubbles = new Group()
  const soap = batch(bubbles)
  for (let i=0;i<(low ? 48 : 98);i++) {
    const x = rand.range(-66,66), z = rand.range(-60,62)
    if (Math.abs(x)<5 && z>15) continue
    const radius = rand()**3 * 1.18+.18
    soap.add(ball,bubble,white,x,rand.range(2,23),z,radius)
  }
  for (const [x,y,z,r] of [[6,3.1,32,.68],[-4.5,4,22,.56],[10,12.1,10,1.83],[-26,12,-7,2.56],[43,9,-28,3.2]]) {
    soap.add(globe,bubble,white,x,y,z,r)
  }
  soap.flush()
  scene.add(bubbles)

  const ray = shader(uniforms,`
    float head = fract(st.x-time*.123);
    float glow = pow(max(0.,1.-abs(head-.5)*4.),3.);
    gl_FragColor = vec4(vec3(.71,.964,1.),(.39+glow)*smoothstep(.0,.14,st.x)*(1.-smoothstep(.82,1.,st.x)));
  `,{name:'Light trails',transparent:true,blending:AdditiveBlending,depthWrite:false})
  const tracks = [
    [[5,1,28],[24,11,19],[51,12,7],[65,2,-33]],
    [[-66,0,-19],[-47,14,18],[-32,8,37],[-14,1,41]],
    [[-54,12,-83],[-23,20,-86],[10,14,-73],[52,1,-48]],
    [[34,3,39],[11,10,75],[-13,11,81],[-44,3,61]],
  ]
  const lights = []
  for (const points of tracks) {
    const curve = new CatmullRomCurve3(points.map(p=>new Vector3(...p)))
    for (let i=0;i<3;i++) {
      const ribbon = new Mesh(new TubeGeometry(curve,72,i===1 ? .078 : .035,5,false),ray)
      ribbon.position.y = .35*i
      ribbon.position.z = .49*i
      scene.add(ribbon)
    }
    const spark = new Mesh(ball,shader(uniforms,'gl_FragColor = vec4(1.);'))
    spark.scale.setScalar(.23)
    scene.add(spark)
    lights.push({spark,curve})
  }
  // Additive falloff and small starbursts around the brightest highlights.
  const halo = shader(uniforms,`
    vec2 q = abs(st-.5)*2.;
    float dist = length(q);
    float star = exp(-min(q.x,q.y)*68.)*pow(max(0.,1.-dist),2.);
    float amount = exp(-dist*4.)*.68 + 1.4*star;
    gl_FragColor = vec4(tint,amount*(.8+.18*cos(time*2.9+P.x)));
  `,{side:DoubleSide,name:'Bloom',transparent:true,depthWrite:false,blending:AdditiveBlending,
    vertex:`P = transform[3].xyz + (position * length(m[0])) * mat3(viewMatrix);`})
  const patch = new PlaneGeometry()
  // Low drifting banks catch the backlight between the hills. Keep the
  // foreground open so close attackers remain distinct against the fog.
  const mist = shader(uniforms,`
    vec2 p = st-.5;
    vec2 flow = vec2(-.014*time,.002*time);
    vec2 q = vec2(P.x+P.z*.43,P.y);
    float cloud = texture2D(detail,q*vec2(.012,.032)+flow).r;
    float curl = texture2D(detail,q*.057+flow*1.7+cloud*.04).r;
    float density = smoothstep(.3,.72,cloud*.69+curl*.31);
    float edge = 1.-smoothstep(.08,.5,length(p));
    float alpha = edge*density*smoothstep(3.,12.,d)*(1.-smoothstep(40.,82.,d));
    gl_FragColor = vec4(vec3(.59),.46*alpha*storm);
  `,{name:'Ground mist',transparent:true,depthWrite:false,weather:'',vertex:`
    P = transform[3].xyz + (position*vec3(length(m[0]),length(m[1]),1.))*mat3(viewMatrix);
  `})
  for (let i=0;i<bay.corruption.mistBanks;i++) {
    const x = rand.range(-70,70), z = rand.range(-38,85)
    add(patch,mist,white,x,elevation(x,z)+.71,z,rand.range(14,31),rand.range(3.,6.),1)
  }
  mist.visible = false
  for (const [x,y,z,r] of [[-13,73,-138,24],[-26,69,-145,10],[20,32,-119,15],
    [-17,4,9,7],[-20,1,8,3],[22,3,-1,5],[-38,14,-5,9],[9.4,12.9,11,3],
    [5.74,3.4,32.5,1.34],[-4.7,4.3,22.4,1.39],[37,8,-18,6]]) {
    add(patch,halo,white,x,y,z,r)
  }
  flush()
  return time => {
    const elapsed = uniforms.elapsed.value
    ash.visible = mist.visible = elapsed >= 0
    rain.visible = elapsed > bay.corruption.rain[0] && elapsed < bay.corruption.rain[1] && uniforms.gore.value > 0
    ray.visible = halo.visible = elapsed < 0
    bubbles.visible = bubble.visible = elapsed < .8
    balloon.visible = wicker.visible = planet.visible = elapsed < bay.corruption.collapseSpread + 3.1
    planet.position.y = bay.plaza.y+6.17+.25*Math.sin(time*.86)
    bubbles.position.y = .49*Math.sin(time*.64)
    bubbles.position.x = .32*Math.sin(time*.52)
    lights.forEach(({spark,curve},i)=>{
      spark.visible = elapsed < 0
      if (spark.visible) curve.getPointAt((time*.123+.5+i*.25)%1,spark.position)
    })
  }
}
