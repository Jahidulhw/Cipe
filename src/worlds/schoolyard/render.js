import {
  BackSide, BoxGeometry, CanvasTexture, Color, CylinderGeometry, DepthTexture, DoubleSide, Euler,
  FrontSide, InstancedMesh, LessEqualCompare, LinearFilter, Matrix4, Mesh, MeshDepthMaterial, OrthographicCamera,
  PlaneGeometry, Quaternion, RepeatWrapping, ShaderMaterial, SphereGeometry, Vector3, WebGLRenderTarget,
} from 'three'
import { yard } from '../../config.js'

export function canvas(w, h = w) {
  const image = document.createElement('canvas')
  image.width = w
  image.height = h
  return image.getContext('2d')
}

// Only the static yard is present at this point. Cache its sunlight once,
// including the gaps in the foliage, independently of the room shadow map.
export function sunlight(scene, renderer, uniforms, size) {
  const camera = new OrthographicCamera(-54, 54, 54, -54, 1, 210)
  camera.position.copy(uniforms.sun.value).multiplyScalar(95)
  camera.lookAt(0, 0, 0)
  camera.updateMatrixWorld()
  const depth = new DepthTexture(size, size)
  depth.compareFunction = LessEqualCompare
  depth.magFilter = depth.minFilter = LinearFilter
  const target = new WebGLRenderTarget(size, size, { depthTexture: depth })
  const previous = renderer.getRenderTarget()
  const original = new Map()
  const solid = new MeshDepthMaterial({ side: DoubleSide, colorWrite: false })
  const leaves = new MeshDepthMaterial({ side: DoubleSide, colorWrite: false, map: uniforms.leaf.value, alphaTest: 0.36 })
  scene.traverse(node => {
    if (!node.isMesh) return
    original.set(node, node.material)
    node.material = node.material.name === 'leaves' ? leaves : solid
  })
  try {
    renderer.setRenderTarget(target)
    renderer.render(scene, camera)
  } finally {
    renderer.setRenderTarget(previous)
    for (const [node, material] of original) node.material = material
    solid.dispose()
    leaves.dispose()
  }
  uniforms.shadow.value = depth
  uniforms.lightView.value.multiplyMatrices(camera.projectionMatrix, camera.matrixWorldInverse)
  return target
}

// Small repeated pieces share geometry and a draw call per finish.
export function builder(scene, textures, low) {
  const groups = new Map(), materials = new Map()
  const block = new BoxGeometry(), cylinder = new CylinderGeometry(1, 1, 1, 10)
  const taper = new CylinderGeometry(0.62, 1, 1, 6)
  const pane = new PlaneGeometry()
  const up = new Vector3(0, 1, 0)
  const size = low ? yard.low.shadowSize : yard.shadowSize
  const uniforms = {
    sun: { value: new Vector3(...yard.sun).normalize() },
    shadow: { value: null }, lightView: { value: new Matrix4() }, texel: { value: 1 / size },
    dusk: { value: 0 }, lamps: { value: new Float32Array(yard.lamps.flat()) },
  }
  for (const [key, context] of Object.entries(textures)) {
    const map = new CanvasTexture(context.canvas)
    if (key === 'noise' || key === 'brick') map.wrapS = map.wrapT = RepeatWrapping
    map.anisotropy = key === 'paving' ? 16 : 4
    uniforms[key] = { value: map }
  }
  function finish(name) {
    if (!materials.has(name)) materials.set(name, new ShaderMaterial({
      name, uniforms, toneMapped: false, clipping: true,
      side: name === 'sky' ? BackSide : name === 'leaves' ? DoubleSide : FrontSide,
      defines: { [name.toUpperCase()]: 1, LAMP_COUNT: yard.lamps.length },
      vertexShader, fragmentShader,
    }))
    return materials.get(name)
  }
  const rotation = new Quaternion(), euler = new Euler(), point = new Vector3(), scale = new Vector3()
  function add(shape, kind, color, x, y, z, w, h, d, yaw = 0, pitch = 0, roll = 0) {
    if (!groups.has(shape)) groups.set(shape, new Map())
    const bucket = groups.get(shape)
    if (!bucket.has(kind)) bucket.set(kind, [])
    if (yaw.isQuaternion) rotation.copy(yaw)
    else rotation.setFromEuler(euler.set(pitch, yaw, roll, 'YXZ'))
    const matrix = new Matrix4().compose(point.set(x, y, z), rotation, scale.set(w, h, d))
    bucket.get(kind).push({ matrix, color })
  }
  function box(color, x, y, z, w, h, d, yaw = 0, kind = 'solid', pitch = 0, roll = 0) {
    add(block, kind, color, x, y, z, w, h, d, yaw, pitch, roll)
  }
  function pole(color, x, y, z, r, h, kind = 'solid') {
    add(cylinder, kind, color, x, y, z, r, h, r)
  }
  function rod(color, a, b, r, branch = false) {
    const v = new Vector3().fromArray(b).sub(new Vector3().fromArray(a))
    const mid = v.clone().multiplyScalar(0.5).add(new Vector3().fromArray(a))
    const h = v.length()
    add(branch ? taper : cylinder, branch ? 'bark' : 'solid', color, mid.x, mid.y, mid.z, r, h, r,
      rotation.setFromUnitVectors(up, v.normalize()))
  }
  function flush() {
    const tint = new Color()
    for (const [shape, bucket] of groups) for (const [kind, items] of bucket) {
      const mesh = new InstancedMesh(shape, finish(kind), items.length)
      mesh.name = kind
      items.forEach(({ matrix, color }, i) => {
        mesh.setMatrixAt(i, matrix)
        mesh.setColorAt(i, tint.set(color).convertLinearToSRGB())
      })
      scene.add(mesh)
    }
    groups.clear()
  }
  function sky() {
    const sky = new Mesh(new SphereGeometry(280, 32, 16), finish('sky'))
    sky.frustumCulled = false
    sky.renderOrder = 5
    scene.add(sky)
  }
  function dispose() {
    for (const key of Object.keys(textures)) uniforms[key].value.dispose()
  }
  return { uniforms, size, add, box, pole, rod, pane, flush, sky, dispose }
}

const vertexShader = `
  #include <clipping_planes_pars_vertex>
  varying vec3 P, N, tint;
  varying vec2 st;
  void main() {
    mat4 m = modelMatrix;
    tint = vec3(1.);
    #ifdef USE_INSTANCING
      m *= instanceMatrix;
      tint = instanceColor;
    #endif
    P = (m * vec4(position, 1.)).xyz;
    #ifdef SKY
      P += cameraPosition;
    #endif
    N = normalize(mat3(m) * normal);
    st = uv;
    vec4 mvPosition = viewMatrix * vec4(P,1.);
    gl_Position = projectionMatrix * mvPosition;
    #include <clipping_planes_vertex>
  }
`

// Work in display colours like the bay. Layer fine aggregate and broad
// patches of wear over the court paint, independent of its resolution.
const fragmentShader = `
  #include <clipping_planes_pars_fragment>
  varying vec3 P, N, tint;
  varying vec2 st;
  uniform vec3 sun;
  uniform float dusk, texel;
  uniform vec2 lamps[LAMP_COUNT];
  uniform sampler2D paving, noise, leaf, brick, notice;
  uniform highp sampler2DShadow shadow;
  uniform mat4 lightView;

  float lightAt(vec3 p) {
    vec3 q = (lightView * vec4(p, 1.)).xyz * .5 + .5;
    if (max(abs(q.x-.5),abs(q.y-.5)) > .499) return 1.;
    q.z -= .00009;
    vec2 s = texel * vec2(.78,.36);
    return .25 * (texture(shadow,q+vec3(s,0.)) + texture(shadow,q-vec3(s,0.))
                + texture(shadow,q+vec3(-s.y,s.x,0.)) + texture(shadow,q+vec3(s.y,-s.x,0.)));
  }
  vec3 skyColor(vec3 v) {
    float h = max(v.y, .001);
    vec3 clear = mix(vec3(.96,.955,.94), vec3(.31,.565,.88), pow(smoothstep(-.08,.79,h),.46));
    vec2 q = v.xz / (h+.08) * vec2(.075,.14);
    float air = texture2D(noise,q).g + texture2D(noise, q*2.21).g*.42 + texture2D(noise, q*6.3).g*.17;
    clear = mix(clear,vec3(1.,.993,.971), smoothstep(.78,1.21,air)*.69);
    float a = length(v-sun);
    clear += vec3(1.,.78,.48)*(.5*exp(-4.*a)+1.1*exp(-27.*a)+1.-smoothstep(.012,.016,a));
    return mix(clear, mix(vec3(.77,.43,.36),vec3(.088,.147,.295),smoothstep(-.1,.38,h))
      + .15*(air-.6), dusk);
  }

  void main() {
    #include <clipping_planes_fragment>
    vec3 eye = cameraPosition - P;
    float dist = length(eye);
    vec3 v = eye/dist;
    #ifdef SKY
      gl_FragColor = vec4(skyColor(-v),1.);
      return;
    #endif
    vec3 n = normalize(N);
    vec3 base = tint;
    vec2 p = abs(n.y) > .7 ? P.xz : vec2(abs(n.z) > .7 ? P.x : P.z, P.y);
    float sunlit = max(0., dot(n, sun));
    #ifdef LEAVES
      vec4 cluster = texture2D(leaf,st);
      if (cluster.a < .36) discard;
      base *= clamp(cluster.rgb / max(.52,cluster.a), .24, 1.);
      sunlit = .57 + abs(dot(n,sun))*.35;
      n = gl_FrontFacing ? n : -n;
    #endif
    #ifdef GROUND
      base *= texture2D(paving, st).rgb;
      vec3 grain = texture2D(noise,p*.124).rgb;
      base *= .79 + .21*grain.g + .19*grain.b;
      base += .155*(texture2D(noise,p*.265).r-.5) + .085*(grain.r-.5)
            + .11*(texture2D(noise,p*.033).g-.5);
    #endif
    #ifdef MASONRY
      base *= texture2D(brick,p/vec2(4.,4.)).rgb;
      base *= .84+.23*texture2D(noise,p*.055).g+.085*texture2D(noise,p*.4).b;
    #endif
    #ifdef SOLID
      base *= .945+.07*texture2D(noise,p*.17).b+.04*texture2D(noise,p*.31).r;
    #endif
    #ifdef BARK
      base *= .63+.75*texture2D(noise,(P.xz+P.y*.12)*vec2(1.2,.75)).b;
    #endif
    #ifdef SIGN
      base = texture2D(notice, st).rgb;
    #endif
    float lit = lightAt(P + n * (texel * 109.)) * sunlit;
    vec3 day = base * (vec3(.51,.583,.708) + .08*n.y + vec3(.782,.685,.532)*lit);
    #ifdef LEAVES
      day += base * vec3(.16,.19,.07) * smoothstep(3.,10.,P.y);
    #endif
    vec3 evening = base * (vec3(.30,.385,.61) + .12*lit);
    #ifdef GROUND
      for (int i=0; i<LAMP_COUNT; i++) {
        vec2 delta = P.xz - lamps[i];
        evening += base * vec3(.86,.78,.58) * exp(-dot(delta,delta)*.012);
      }
    #endif
    #ifdef GLASS
      vec3 reflected = reflect(-v,n);
      float angle = 1.-abs(dot(n,v));
      vec3 glint = skyColor(reflected);
      float trees = texture2D(noise,reflected.xz*.7).g*.23;
      glint *= mix(vec3(.31,.45,.36),vec3(.94,.98,1.),smoothstep(trees-.1,trees-.06,reflected.y));
      day = mix(day,glint,.31+.48*angle*angle);
      evening += mix(glint*.29,vec3(.96,.59,.23),step(.28,base.r));
    #endif
    #ifdef BULB
      evening = vec3(1.,.94,.73);
    #endif
    vec3 color = mix(day,evening,dusk);
    vec3 haze = mix(vec3(.78,.835,.91),vec3(.24,.25,.41),dusk);
    color = mix(color,haze,1.-exp(-dist*dist*(.000035+.000045*dusk)));
    color += vec3(.96,.74,.51) * (.22*pow(max(0.,dot(-v,sun)),7.)) * (1.-dusk);
    gl_FragColor = vec4(color,1.);
  }
`
