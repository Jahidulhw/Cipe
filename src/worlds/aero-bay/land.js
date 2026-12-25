import {
  BufferAttribute, DataTexture, DataUtils, DoubleSide, HalfFloatType, InstancedBufferAttribute,
  InstancedBufferGeometry, LinearFilter, Mesh, PlaneGeometry, RGBAFormat,
} from 'three'
import { bay } from '../../config.js'
import { createRandom } from '../../world/random.js'
import { coast, elevation, ramp, surface } from './terrain.js'
import { bloodWater, puddles } from './gore.js'
import { overcast, shader } from './render.js'

const size = bay.terrainSize
const landUV = `(P.xz / (${size.toFixed(1)}+cellSize) + .5)`

// Bake the slope lighting and soft cast shadows once for both turf and blades.
// The four texture channels are height, distance to paving, shore and sunlight.
export async function landscape(scene, layout, uniforms, pause, low) {
  const step = low ? bay.low.terrainStep : bay.terrainStep
  const n = size / step + 1
  uniforms.cellSize = { value: step }
  const grid = new PlaneGeometry(size,size,n-1,n-1).rotateX(-Math.PI/2)
  const points = grid.attributes.position
  const field = new Float32Array(n*n*4)
  const shore = Array.from({length:n},(_,i)=>coast(i*step-size/2))
  for (let j=0; j<n; j++) {
    for (let i=0;i<n;i++) {
      const k = j*n+i, x = points.getX(k), z = points.getZ(k)
      const y = elevation(x,z)
      points.setY(k,y)
      field[4*k] = y
      field[4*k+1] = surface(x,z)
      field[4*k+2] = z - shore[i]
    }
    if (j%32===31) await pause()
  }
  grid.computeVertexNormals()
  const normal = grid.attributes.normal, light = uniforms.sun.value
  for (let i=0;i<n*n;i++) {
    const dot = normal.getX(i)*light.x + normal.getY(i)*light.y + normal.getZ(i)*light.z
    field[4*i+3] = .77 + .47*dot
  }
  function shade(x,z,w,d,strength) {
    const a = (x+size/2)/step, b = (z+size/2)/step
    for (let i=Math.max(0,Math.floor(a-w/step));i<=Math.min(n-1,a+w/step);i++) {
      for (let j=Math.max(0,Math.floor(b-d/step));j<=Math.min(n-1,b+d/step);j++) {
        const r = ((i-a)*step/w)**2 + ((j-b)*step/d)**2
        field[4*(j*n+i)+3] *= 1-strength*ramp(1,.36,r)
      }
    }
  }
  for (const {x,z,s} of [...layout.trees,...layout.palms]) {
    shade(x,z,1.7*s,1.7*s,.39)
    shade(x-2.2*s,z+3.2*s,3.7*s,4.35*s,.36)
  }
  for (const {x,z,radius} of [bay.garden,{...bay.plaza,radius:3.3}]) {
    shade(x-3,z+5,radius*1.25,radius*1.5,.39)
  }
  shade(bay.hall.x-1,bay.hall.z+2,13,12,.29)
  const data = new DataTexture(Uint16Array.from(field,DataUtils.toHalfFloat),n,n,RGBAFormat,HalfFloatType)
  data.magFilter = data.minFilter = LinearFilter
  data.needsUpdate = true
  uniforms.land.value = data
  grid.setAttribute('field',new BufferAttribute(field,4))
  const terrain = new Mesh(grid,shader(uniforms,`
    vec2 q = P.xz;
    float lane = tint.x, shore = tint.y, sunlit = tint.z;
    vec3 speck = texture2D(detail,q*.092).rgb;
    float meadow = texture2D(detail,q*.022).r;
    float fine = texture2D(detail,q*.79).r;
    vec3 green = mix(vec3(.076,.53,.074),vec3(.59,.915,.073),.65*meadow+.29*speck.r);
    green *= .86+.32*fine;
    vec3 sand = mix(vec3(.863,.892,.76),vec3(1.058,1.02,.928),speck.b) + (fine-.5)*.107;
    sand *= .81+.19*smoothstep(.3,2.,shore+speck.r);
    vec3 c = mix(sand,green,smoothstep(8.,10.,shore+speck.r*2.));
    if (lane < .28 && shore>4.) {
      vec2 uv = q * vec2(1.94,2.89);
      uv += vec2(.5*mod(floor(uv.y),2.),0.);
      vec2 tile = abs(fract(uv)-.5);
      float bevel = length(max(tile-.411,0.));
      float gap = smoothstep(.055,.112,bevel)*(1.-smoothstep(9.,40.,d));
      vec3 stone = mix(vec3(.727,.795,.854),vec3(.994,.985,.975),hash(floor(uv)));
      stone += (fine-.5)*.17 + (speck.r-.5)*.091;
      stone = mix(stone,vec3(.38,.554,.628),gap*.76);
      stone = mix(stone,vec3(1.,1.,.99),.66*smoothstep(-.165,-.12,lane));
      stone = mix(stone,vec3(.06,.76,.91),.75*(1.-smoothstep(.022,.043,abs(lane+.175))));
      c = mix(c,stone,(1.-smoothstep(-.01,.045,lane))*smoothstep(4.,7.,shore));
    }
    // Bare earth where he loses her.
    float bare = distance(q,vec2(${bay.tour.loss.x.toFixed(2)},${bay.tour.loss.z.toFixed(2)})) + .3*(speck.r-.5) + .16*(fine-.5);
    vec3 earth = mix(vec3(.2,.115,.06),vec3(.43,.27,.15),fine) * (.8+.4*speck.b);
    c = mix(c,earth,1.-smoothstep(${(bay.dirt-.1).toFixed(2)},${(bay.dirt+.1).toFixed(2)},bare));
    float light = clamp(sunlit,.52,1.1);
    c *= vec3(light,light,.28+.73*light);
    if (storm > 0.) {
      // Crumbling seams in the paths and glossy wet patches between them.
      vec2 warped = q*.023 + speck.rb*.022 + fine*.002;
      float fault = texture2D(detail,warped).g;
      float cracks = smoothstep(.58,.985,fault)*(1.-smoothstep(8.,34.,d));
      float wet = smoothstep(.4,.63,meadow+.18*(speck.r-.5));
      float sheen = smoothstep(.72,.98,dot(refl,sun)+.19*(fine-.5));
      c *= 1.-storm*(wet*.51+.74*cracks);
      c += storm*wet*(.28*rim+sheen*.78)*(1.-cracks);
    }
    gl_FragColor = vec4(haze(c,d),1.);
  `,{name:'Bay footpaths',weather:overcast+puddles,declarations:'attribute vec4 field;',vertex:'tint = field.yzw;'}))
  terrain.name = 'Aero Bay'
  scene.add(terrain)
}

export function water(scene, uniforms) {
  const mesh = new Mesh(new PlaneGeometry(610,480).rotateX(-Math.PI/2),shader(uniforms,`
    vec2 q = P.xz;
    vec3 a = texture2D(detail,q*.047+time*vec2(.008,.014)).rgb;
    vec3 b = texture2D(detail,q*.128-time*vec2(.012,.02)).rgb;
    vec2 ripple = (a.rb+b.br-1.);
    vec3 small = texture2D(detail,q*.31+ripple*.04).rgb;
    float shore = texture2D(land,${landUV}).b;
    float deep = smoothstep(0.,39.,-shore+3.*ripple.x);
    vec3 c = mix(vec3(.19,.951,.878),vec3(.015,.456,.864),deep);
    float net = texture2D(detail,q*.115+ripple*.014+time*.004).g;
    c += (.36*net + .17*b.g + .16*ripple.x)*(1.-.75*deep);
    c = mix(vec3(.86,1.,.937),c,smoothstep(-.1,3.3,-shore));
    float wash = abs(shore+.68+.42*sin(time*1.85+q.x*.69)+.49*ripple.x);
    c += (1.-smoothstep(.0,.42,wash))*(.53+.35*small.b);
    vec3 wave = normalize(vec3(.18*ripple.x+.085*(small.b-.5),1.,.19*ripple.y+.09*(small.r-.5)));
    vec3 reflected = reflect(-v,wave);
    reflected.y = abs(reflected.y);
    vec3 env = textureCube(reflections,reflected).rgb;
    env = mix(env,vec3(.19+.54*reflected.y+.43*small.r),storm);
    c = mix(c,env,.14+.56*rim);
    float sunDot = max(0.,dot(reflected,sun));
    c += vec3(1.,.985,.84)*(2.*pow(sunDot,630.)+.31*pow(sunDot,19.));
    c += smoothstep(.65,.85,small.b+ripple.y*.24)*smoothstep(.52,.84,net)*.68;
    gl_FragColor = vec4(haze(c,d),1.);
  `,{name:'Turquoise bay',weather:overcast+bloodWater}))
  mesh.position.set(0,bay.sea,-104)
  mesh.name = 'Tidal shallows'
  scene.add(mesh)
}

// A wrapping square of instanced tufts. Every blade keeps the same world
// position until it is fully faded, even when seen through the portal.
export function grass(scene, uniforms, low) {
  const { grassCount:count, grassRange:range } = low ? bay.low : bay
  const rng = createRandom(4342)
  const geometry = new InstancedBufferGeometry()
  const vertices = []
  for (let i=0;i<(low ? 2 : 4);i++) {
    const angle = i*2.4, x = Math.sin(angle), z = Math.cos(angle)
    for (const side of [-1,1]) vertices.push(.089*x+side*.026*z,0,.089*z-side*.026*x)
    vertices.push(.19*x,rng.range(.17,.34),.19*z)
  }
  geometry.setAttribute('position',new BufferAttribute(new Float32Array(vertices),3))
  geometry.setAttribute('seed',new InstancedBufferAttribute(Float32Array.from({length:count*3},()=>rng()),3))
  geometry.instanceCount = count
  const blades = new Mesh(geometry,shader(uniforms,`
    gl_FragColor = vec4(tint,1.);
  `,{side:DoubleSide,name:'Swaying meadow',declarations:'attribute vec3 seed;',vertex:`
    const float radius = ${range.toFixed(1)};
    vec2 offset = mod(seed.xy*radius*2.-cameraPosition.xz+radius,2.*radius)-radius;
    P = vec3(cameraPosition.x+offset.x,0.,cameraPosition.z+offset.y);
    vec4 field = texture2D(land,${landUV});
    float fade = (1.-smoothstep(radius*.58,radius,length(offset))) *
      smoothstep(.01,.19,field.g) * smoothstep(8.,10.,field.b) *
      smoothstep(${(bay.dirt-.05).toFixed(2)},${(bay.dirt+.25).toFixed(2)},distance(P.xz,vec2(${bay.tour.loss.x.toFixed(2)},${bay.tour.loss.z.toFixed(2)})));
    float wind = sin(1.6*P.x + .48*P.z + time*2.6) + .55*sin(2.8*P.z + time*3.3);
    P.y = field.r-.032;
    wind += storm*(1.35+sin(.62*P.x+.51*P.z-time*5.8));
    // Flattened where someone lies.
    float flat_ = stainArea.w > 0. ? texture2D(stains,clamp((P.xz-stainArea.xy)*stainArea.z+.5,0.,1.)).g : 0.;
    vec3 blade = (position+vec3(.3,.0,.16)*wind*position.y*(1.-flat_))*vec3(1.+.9*flat_,1.-.84*flat_,1.+.9*flat_);
    P += blade*fade*(.68+.69*seed.z);
    N = vec3(0.,1.,0.);
    tint = mix(vec3(.102,.471,.033),vec3(.59,1.,.076),position.y*2.6+seed.z*.24);
    tint *= field.a*(.84+.25*seed.x);
  `}))
  blades.name = 'Meadow'
  blades.frustumCulled = false
  scene.add(blades)
}
