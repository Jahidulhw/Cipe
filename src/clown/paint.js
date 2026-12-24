import { Color, DataTexture, LinearFilter, LinearMipmapLinearFilter, MeshBasicMaterial, MeshStandardMaterial, RepeatWrapping, Vector2, Vector3 } from 'three'
import { createRandom } from '../world/random.js'
import { clown } from './settings.js'

let grime = null
// Four seamless patterns in one picture: soft blotches, fine grain, how far
// each point is from a crack, and a number for the chip it lies on.
export function grimeTexture() {
  if (grime) return grime
  const n = 256, data = new Uint8Array(n * n * 4), random = createRandom(9107)
  const lattice = Float32Array.from({ length: 64 * 64 }, () => random())
  // Smooth noise that repeats after `cells` steps.
  const noise = (x, y, cells, shift) => {
    const u = x * cells, v = y * cells, i = Math.floor(u), j = Math.floor(v)
    const a = u - i, b = v - j, s = a * a * (3 - 2 * a), t = b * b * (3 - 2 * b)
    const at = (p, q) => lattice[(p % cells + shift) % 64 + ((q % cells + shift * 3) % 64) * 64]
    return (at(i, j) * (1 - s) + at(i + 1, j) * s) * (1 - t) + (at(i, j + 1) * (1 - s) + at(i + 1, j + 1) * s) * t
  }
  const cells = 9
  const seeds = Array.from({ length: cells * cells }, () => [0.12 + random() * 0.76, 0.12 + random() * 0.76, random()])
  for (let y = 0; y < n; y++) for (let x = 0; x < n; x++) {
    const u = x / n, v = y / n, k = (y * n + x) * 4
    data[k] = 255 * (0.52 * noise(u, v, 5, 3) + 0.27 * noise(u, v, 11, 17) + 0.14 * noise(u, v, 23, 5) + 0.07 * noise(u, v, 47, 29))
    data[k + 1] = 255 * (0.5 * noise(u, v, 40, 11) + 0.5 * noise(u, v, 61, 40))
    let first = 9, second = 9, chip = 0
    // Bend the cells a little so the cracks aren't straight.
    const cu = (u + 0.018 * (noise(u, v, 13, 7) - 0.5)) * cells, cv = (v + 0.018 * (noise(u, v, 13, 31) - 0.5)) * cells
    const ci = Math.floor(cu), cj = Math.floor(cv)
    for (let j = -1; j <= 1; j++) for (let i = -1; i <= 1; i++) {
      const [sx, sy, id] = seeds[(ci + i + cells) % cells + ((cj + j + cells) % cells) * cells]
      const d = Math.hypot(ci + i + sx - cu, cj + j + sy - cv)
      if (d < first) { second = first; first = d; chip = id } else if (d < second) second = d
    }
    data[k + 2] = 255 * Math.min(1, second - first)
    data[k + 3] = 255 * chip
  }
  grime = new DataTexture(data, n, n)
  grime.wrapS = grime.wrapT = RepeatWrapping
  grime.magFilter = LinearFilter
  grime.minFilter = LinearMipmapLinearFilter
  grime.generateMipmaps = true
  grime.anisotropy = 4
  grime.needsUpdate = true
  return grime
}

const declare = `
  varying vec2 vTag, vAround;
  varying vec3 vRest;
`
// Paints cloth, cracked white make-up and leather by what each part is made
// of, then puts blood over it. blood runs from 0, clean, past 1, where his
// hands and grin are covered, to 2, soaked. crack runs from 0 to 1.
const pattern = `
  int kind = int(vTag.x + .5);
  vec3 q = vRest / size;
  vec2 across = q.xy + q.z*vec2(.37,.21) + seed;
  vec4 soft = texture2D(grime, across*1.13);
  vec4 fine = texture2D(grime, across*4.7 + .31);
  float rough = .86, metal = 0., relief = 0.;
  vec3 c = diffuseColor.rgb;
  float dirt = smoothstep(.45,.74,soft.r*.72+fine.r*.3);
  if (kind == 2 || kind == 3) {
    if (kind == 2) c *= mix(yellow,blue,smoothstep(.225,.275,abs(fract(vAround.x*7.)-.5)));
    float weave = texture2D(grime,vec2(vAround.x*5.,q.y*9.)).g;
    // Creases across the sleeves and trousers, dark where dirt has settled.
    float crease = texture2D(grime,vec2(vAround.x*.9+q.y*.33,q.y*1.9)).r;
    relief = crease*.021 + weave*.0022;
    c *= .7 + .5*weave;
    c *= mix(.36,1.12,smoothstep(.3,.62,crease));
    c = mix(c,vec3(.026,.018,.01),.8*dirt);
    c = mix(c,vec3(dot(c,vec3(.35,.5,.15)))*vec3(1.,.9,.72),.24);
    c *= mix(.3,1.,smoothstep(.05,.8,q.y+.5*soft.r));
  } else if (kind == 1) {
    vec4 shell = texture2D(grime,vec2(atan(q.x,q.z+.02)*.46,q.y*3.1)+.13);
    // Cracks are wide in places and hair-thin in others.
    float width = .02 + .07*smoothstep(.3,.72,texture2D(grime,vec2(q.y*2.3+q.x,q.x*1.9-q.z)).r) + .2*crack;
    float gap = 1.-smoothstep(width*.4,width,shell.b);
    float chip = step(shell.a,.045+.5*crack);
    relief = -.007*gap - .01*chip;
    c *= .78 + .36*soft.r;
    // Greasepaint around the eyes and mouth, rubbed in with a thumb.
    vec2 e = (vec2(abs(q.x),q.y)-face.xy)/face.z;
    float socket = 1.-smoothstep(.04,.082,length(e*vec2(1.,.72)+vec2(0.,.006))+.05*(soft.r-.5)+.02*(fine.g-.5));
    // It has run down his cheeks.
    float drip = texture2D(grime,vec2(q.x*7.7+seed,q.y*.22)).r;
    socket = max(socket,smoothstep(.5,.62,drip)*step(e.y,0.)*smoothstep(.05,.028,abs(e.x))*smoothstep(-.17,-.02,e.y)*.8);
    c = mix(c,vec3(.008,.013,.024),.95*socket);
    float grin = e.y + .172 - .104*pow(min(1.6,abs(q.x/face.z)/.127),2.2);
    c = mix(c,vec3(.12,.014,.016),(1.-smoothstep(.018,.062,abs(grin)+.03*(fine.r-.5)))*step(0.,q.z)*step(abs(q.x/face.z),.15)*.8);
    c = mix(c,mix(vec3(.17,.112,.088),vec3(.075,.006,.006),min(1.,crack*2.)*step(.001,blood)),chip*.92);
    c = mix(c,vec3(.018,.009,.007),gap*(.82+.18*crack));
    c = mix(c,c*vec3(.55,.47,.38),dirt*.7);
    rough = .55;
  } else if (kind == 4) {
    c *= .5 + .55*soft.r + .3*fine.g;
    c = mix(c,vec3(.07,.05,.035),.6*dirt);
  } else if (kind == 5) {
    c *= .5 + .75*fine.r;
    rough = .36;
  } else if (kind == 6) {
    c *= (.35 + .85*fine.r)*mix(.6,1.1,soft.r);
    rough = .28;
  } else if (kind == 7) {
    c *= .5 + .8*soft.r;
    rough = .38;
    metal = .55;
  } else if (kind == 8) c = vec3(.0012);
  else if (kind == 9) rough = .3;
  // Blood soaks in from where it first landed and runs down.
  float run = texture2D(grime,vec2(q.x*4.6+q.z*5.2,q.y*.5)+seed).r;
  // On his sleeves it thins out from the wrist up.
  float stain = kind == 3 && vTag.y > .8 ? mix(.95,.4,smoothstep(.08,.72,(q.y-sleeve.x)/(sleeve.y-sleeve.x))) : vTag.y;
  float cover = stain*blood*1.12 - .36 - .64*mix(soft.r*.6+texture2D(grime,across*2.6+.6).r*.4,run,.46);
  float wet = smoothstep(-.015,.07,cover)*step(.001,blood);
  float thick = smoothstep(.02,.42,cover);
  vec3 gore = mix(vec3(.056,.0009,.0013),vec3(.0095,0.,.0003),smoothstep(.28,.72,fine.r*.5+run*.5));
  c = mix(c,mix(c*vec3(.3,.018,.016)+vec3(.016,0.,0.),gore,thick),wet);
  rough = mix(rough,.2+.2*fine.g,wet);
  relief = mix(relief,relief*.45+.0035*min(1.,cover*3.)+.0022*fine.r,wet);
  diffuseColor.rgb = c;
`

const uniformsFor = (size, face, sleeve) => ({
  grime: { value: grimeTexture() }, size: { value: size }, face: { value: new Vector3(...face) }, seed: { value: 0 },
  blood: { value: 0 }, crack: { value: 0 }, sleeve: { value: new Vector2(...sleeve) },
  yellow: { value: new Color('#b98f26') }, blue: { value: new Color('#2b4b73') },
})

// One clown's paint. shape is what sculptClown returns.
export function createPaint(shape) {
  const size = shape.height / 2.9
  const uniforms = uniformsFor(size, [0.057 * shape.scale / size, shape.eyes / size, shape.scale / size], shape.sleeve.map(v => v / size))
  const hide = new MeshStandardMaterial({ vertexColors: true, roughness: 0.8, toneMapped: false, emissive: 0x000000, emissiveIntensity: 0 })
  hide.onBeforeCompile = shader => {
    Object.assign(shader.uniforms, uniforms)
    shader.vertexShader = shader.vertexShader
      .replace('#include <common>', `#include <common>\nattribute vec2 tag;\nattribute vec3 rest;${declare}`)
      .replace('#include <begin_vertex>', '#include <begin_vertex>\nvTag = tag;\nvRest = rest;\nvAround = uv;')
    shader.fragmentShader = shader.fragmentShader
      .replace('#include <common>', `#include <common>${declare}
        uniform sampler2D grime;
        uniform float size, seed, blood, crack;
        uniform vec2 sleeve;
        uniform vec3 face, yellow, blue;`)
      .replace('#include <color_fragment>', `#include <color_fragment>${pattern}`)
      .replace('#include <roughnessmap_fragment>', 'float roughnessFactor = rough;')
      .replace('#include <metalnessmap_fragment>', 'float metalnessFactor = metal;')
      .replace('#include <normal_fragment_maps>', `#include <normal_fragment_maps>
        {
          // Raise and lower the surface by relief, in metres.
          vec3 px = dFdx(-vViewPosition), py = dFdy(-vViewPosition);
          vec3 r1 = cross(py,normal), r2 = cross(normal,px);
          float area = dot(px,r1)*faceDirection;
          float up = relief*size;
          vec3 slope = sign(area)*(dFdx(up)*r1+dFdy(up)*r2);
          normal = normalize(abs(area)*normal-slope);
        }`)
      // Wet things pick up the sky at their edges.
      .replace('#include <emissivemap_fragment>', `#include <emissivemap_fragment>
        float edge = pow(1.-abs(dot(normalize(normal),normalize(vViewPosition))),3.5);
        totalEmissiveRadiance += edge*mix(.01,.07,wet)*vec3(.8,.9,1.);`)
  }
  hide.customProgramCacheKey = () => 'clown'
  const glow = new MeshBasicMaterial({ vertexColors: true, toneMapped: false })
  const pale = new Color(0xffdfcb), red = new Color(0xff1408)
  return {
    hide, glow, uniforms,
    // Hit just now, from 0 to 1. With blood about it is a red flash, so what
    // is already on him still shows.
    flash(share, bloody) {
      hide.emissive.copy(bloody ? red : pale)
      hide.emissiveIntensity = share * (bloody ? clown.flash.red : clown.flash.pale)
    },
    dispose() {
      hide.dispose()
      glow.dispose()
    },
  }
}
