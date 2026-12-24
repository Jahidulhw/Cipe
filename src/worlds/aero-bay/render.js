import {
  BackSide, Color, CubeCamera, DoubleSide, Euler, InstancedMesh, LinearMipmapLinearFilter,
  Matrix4, Mesh, Quaternion, RepeatWrapping, ShaderMaterial, SphereGeometry, TextureLoader,
  Vector3, Vector4, WebGLCubeRenderTarget,
} from 'three'
import { bay, world } from '../../config.js'
import { skyErrors, stormSky } from './corruption.js'
import { buckle } from './fracture.js'
import { bleeding } from '../../blood/stains.js'
import { writingTexture } from '../../blood/writing.js'
import { brokenSky, glassRuns, goreCommon, shards } from './gore.js'

// Bay shaders work in display colours so the room's filmic exposure doesn't
// wash out the greens and blues. All geometry respects the portal clip plane.
const common = `
  uniform float time, cellSize, storm, elapsed;
  uniform vec3 sun;
  uniform vec4 stainArea;
  uniform sampler2D clouds, detail, land, errors, sprig, stains;
  uniform samplerCube reflections;
  varying vec3 P, N, tint;
  varying vec2 st;
  const float TAU = 6.2831853;
  float hash(vec2 v) {
    vec3 q = fract(v.xyx * vec3(.1031,.1030,.0973));
    q += dot(q, q.yzx + 33.33);
    return fract((q.x + q.y)*q.z);
  }
  vec3 haze(vec3 color, float d) {
    return mix(color,vec3(.68,.926,1.), smoothstep(25.,375.,d)*.48);
  }
  vec3 sky(vec3 dir) {
    float h = max(0.,dir.y);
    vec3 blue = mix(vec3(.72,.962,1.),vec3(.017,.60,1.),smoothstep(-.06,.30,h));
    blue = mix(blue,vec3(.006,.156,.718),smoothstep(.19,.81,h));
    vec2 uv = vec2(atan(dir.x,-dir.z)/TAU + .52, asin(min(1.,h))*.84);
    float c = texture2D(clouds,uv).r * smoothstep(.0,.095,h);
    vec3 cloud = mix(vec3(.55,.757,.98),vec3(1.048,1.04,1.026),smoothstep(.46,1.02,c));
    blue = mix(blue,cloud,smoothstep(.03,.64,c));
    float r = length(dir-sun);
    blue += vec3(1.,.92,.64)*(.5*exp(-5.*r)+1.4*exp(-23.*r)+1.-smoothstep(.043,.049,r));
    return blue;
  }
  ${goreCommon}
`
// The scenery has its own baked lighting. Occlude the sun and add a low
// layer of drifting mist, with enough contrast left for silhouettes. Any
// blood goes on last.
export const overcast = `
  if (storm > 0.) {
    float luma = dot(gl_FragColor.rgb,vec3(.24,.66,.10));
    float wet = .07*rim*max(0.,n.y);
    float dark = .024 + min(1.2,luma)*(.18+.14*max(n.y,0.)) + wet;
    float mist = texture2D(detail,P.xz*.008 + vec2(-.007*time,.002*time)+.001*P.y).r;
    float bank = (1.-smoothstep(-6.,14.,P.y)) * smoothstep(.2,.76,mist);
    float distanceFog = 1.-exp(-d*(.0055+.018*bank));
    dark *= .70+.46*smoothstep(.19,.69,mist);
    float hazeLight = mix(.47,.16,smoothstep(.03,.46,-v.y));
    dark = mix(dark,hazeLight,distanceFog);
    gl_FragColor.rgb = mix(gl_FragColor.rgb,vec3(dark),storm);
  }
  ${bleeding}
`
export function shader(uniforms, fragment, {vertex = '', declarations = '', weather = overcast, ...options} = {}) {
  return new ShaderMaterial({
    uniforms, toneMapped: false, clipping: true, ...options,
    vertexShader: common + `
      #include <clipping_planes_pars_vertex>
      ${declarations}
      void main() {
        mat4 transform = modelMatrix;
        tint = vec3(1.);
        #ifdef USE_INSTANCING
          transform *= instanceMatrix;
          tint = instanceColor;
        #endif
        P = (transform * vec4(position,1.)).xyz;
        mat3 m = mat3(transform);
        N = normalize(m*(normal/vec3(dot(m[0],m[0]),dot(m[1],m[1]),dot(m[2],m[2]))));
        st = uv;
        below = 0.;
        ${vertex}
        vec4 mvPosition = viewMatrix * vec4(P,1.);
        gl_Position = projectionMatrix * mvPosition;
        #include <clipping_planes_vertex>
      }
    `,
    fragmentShader: common + `
      #include <clipping_planes_pars_fragment>
      void main() {
        #include <clipping_planes_fragment>
        vec3 eye = cameraPosition-P;
        float d = length(eye);
        vec3 v = eye/d;
        vec3 n = normalize(N);
        vec3 refl = reflect(-v,n);
        float rim = pow(1.-min(1.,abs(dot(v,n))), 3.);
        ${fragment}
        ${weather}
      }
    `,
  })
}

// Collect instances by material and primitive. The skyline uses the same
// few meshes regardless of how many floors the buildings have.
export function batch(scene) {
  const groups = new Map()
  const matrix = new Matrix4(), point = new Vector3(), scale = new Vector3()
  const rotation = new Quaternion(), euler = new Euler(), color = new Color()
  function add(geometry, material, paint, x, y, z, sx, sy = sx, sz = sx, rx = 0, ry = 0, rz = 0) {
    if (!groups.has(geometry)) groups.set(geometry,new Map())
    const group = groups.get(geometry)
    if (!group.has(material)) group.set(material,[])
    if (rx.isQuaternion) rotation.copy(rx)
    else rotation.setFromEuler(euler.set(rx,ry,rz,'YXZ'))
    matrix.compose(point.set(x,y,z),rotation,scale.set(sx,sy,sz))
    group.get(material).push([matrix.clone(),paint])
  }
  function flush() {
    for (const [geometry, materials] of groups) for (const [material, items] of materials) {
      const mesh = new InstancedMesh(geometry,material,items.length)
      mesh.name = material.name
      items.forEach(([transform,paint],i) => {
        mesh.setMatrixAt(i,transform)
        mesh.setColorAt(i,color.set(paint).convertLinearToSRGB())
      })
      scene.add(mesh)
    }
    groups.clear()
  }
  return {add,flush}
}

export async function environment(scene, low) {
  const loader = new TextureLoader()
  const [clouds, detail] = await Promise.all(['clouds','detail'].map(name => loader.loadAsync('/bay/'+name+'.png')))
  clouds.wrapS = detail.wrapS = detail.wrapT = RepeatWrapping
  const target = new WebGLCubeRenderTarget(low ? 256 : 512, {generateMipmaps:true, minFilter:LinearMipmapLinearFilter})
  const uniforms = {
    time:{value:0}, sun:{value:new Vector3(...bay.sun).normalize()}, clouds:{value:clouds},
    storm:{value:0}, elapsed:{value:-1}, errors:{value:skyErrors()},
    detail:{value:detail}, land:{value:null}, reflections:{value:null},
    stains:{value:null}, stainArea:{value:new Vector4()},
    // How much blood there is, where it starts and how far the sky has broken.
    gore:{value:0}, cracked:{value:0}, source:{value:new Vector3(0,bay.sea,-30)}, crackAt:{value:new Vector3(0,0.4,-1).normalize()},
    writing:{value:writingTexture(bay.mural.words,{low})},
  }
  const dome = new Mesh(new SphereGeometry(world.far*0.84,32,16),shader(uniforms,`
    gl_FragColor = vec4(sky(-v),1.);
  `,{side:BackSide, depthWrite:false,vertex:'P += cameraPosition;',weather:`${shards} if (storm > 0.) { ${stormSky} } ${brokenSky}`}))
  dome.name = 'sky'
  dome.frustumCulled = false
  dome.renderOrder = 8
  scene.add(dome)
  return {
    uniforms,
    // Capture the distant scenery once per visit. Reflections remain live
    // with view angle and waves, without drawing another world per frame.
    capture(renderer) {
      const probe = new CubeCamera(0.1,world.far,target)
      probe.position.set(0,bay.sea+0.5,-30)
      probe.update(renderer,scene)
      uniforms.reflections.value = target.texture
    },
    dispose() {
      target.dispose()
      clouds.dispose()
      uniforms.errors.value.dispose()
      uniforms.writing.value.dispose()
      detail.dispose()
      uniforms.land.value?.dispose()
    },
  }
}

export function finishes(uniforms) {
  const pearl = shader(uniforms,`
    float light = max(0.,dot(n,sun));
    vec3 c = tint * (vec3(.625,.77,.889)+.31*max(0.,n.y)+vec3(.44,.37,.26)*light);
    c += vec3(.32,.49,.58)*rim*.45 + .77*pow(max(dot(refl,sun),0.),42.);
    gl_FragColor = vec4(haze(c,d),1.);
  `,{name:'Pearl enamel',side:DoubleSide,vertex:buckle})
  const glass = shader(uniforms,`
    vec2 tile = st;
    vec2 fw = max(fwidth(tile),vec2(.0001));
    vec2 edge = abs(fract(tile+.5)-.5);
    vec2 seams = 1.-smoothstep(vec2(.018),.039+fw*.5,edge);
    seams *= 1.-smoothstep(.23,.9,fw);
    float a = hash(floor(tile));
    vec3 c = mix(tint*.43,tint*1.02,.52+.46*n.x+.17*a);
    c += .205*sky(normalize(refl+vec3(0.,.23,0.))) + vec3(.063,.115,.135)*sin(18.*refl.x+4.*refl.z);
    c *= .84 + .17*smoothstep(-8.,33.,P.y);
    c += vec3(.19,.245,.28)*smoothstep(.62,.91,refl.x+.19*refl.y);
    c += .28*rim + .32*pow(abs(sin(12.*refl.x+refl.y)),45.);
    c = mix(c,vec3(.85,.992,1.),.53*max(seams.x,seams.y));
    gl_FragColor = vec4(haze(c,d),1.);
  `,{name:'Curtain wall',weather:overcast+glassRuns,vertex:`
    ${buckle}
    below = (1.-uv.y)*length(m[1]);
    st *= vec2(length(m[0])*3.7, length(m[1])*.66);
  `})
  const bubble = shader(uniforms,`
    float f = max(0.,dot(n,v));
    vec3 env = textureCube(reflections,refl).rgb;
    float shine = pow(max(0.,dot(n,normalize(v+sun))),130.);
    vec3 iridescent = .65+.35*cos(f*15.+n.y*5.+vec3(0.,2.,4.));
    vec3 c = mix(env,iridescent,.28) + rim*.79 + 2.*shine;
    float gleam = smoothstep(.88,.96,dot(n,normalize(v+vec3(-.85,1.05,.0))));
    c += .58*gleam;
    gl_FragColor = vec4(c,clamp(.14 + .56*pow(1.-f,1.55)+rim+shine+.58*gleam,0.,1.));
  `,{name:'Soap film',transparent:true,depthWrite:false,vertex:`
    float pop = smoothstep(.0,.12,elapsed-hash(transform[3].xz)*.66);
    P = mix(P,transform[3].xyz,pop);
  `})
  return {pearl,glass,bubble}
}
