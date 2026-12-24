import { Camera, CanvasTexture, EqualStencilFunc, FramebufferTexture, Mesh, PlaneGeometry, RepeatWrapping, ShaderMaterial, Vector2 } from 'three'
import { FullScreenQuad } from 'three/addons/postprocessing/Pass.js'
import { bay } from '../../config.js'
import { lensPaint } from '../../blood/lens.js'
import { createRandom } from '../../world/random.js'

// One angular sector of the sky. Draw the lettering once at load time.
// Its direction is fixed in the world, so trees and buildings occlude it.
export function skyErrors() {
  const canvas = document.createElement('canvas')
  canvas.width = 3072
  canvas.height = 1024
  const ctx = canvas.getContext('2d')
  const rand = createRandom(bay.corruption.fractureSeed)
  function message(x, y, size, code, detail) {
    ctx.save()
    ctx.translate(x,y)
    ctx.scale(size,size)
    ctx.fillStyle = 'rgba(0,0,0,.84)'
    ctx.fillRect(0,0,512,94)
    ctx.fillStyle = '#eee'
    ctx.fillRect(0,0,11,94)
    ctx.font = 'bold 62px monospace'
    ctx.fillText('ERROR '+code,33,67)
    ctx.font = 'bold 27px monospace'
    ctx.fillText(detail,4,132)
    // Broken rows of the same glyphs bleed out into clear sky.
    for (let i=0;i<14;i++) {
      const row = Math.floor(rand.range(0,127))
      const height = i < 3 ? 5 : 2
      ctx.drawImage(canvas,x,y+row*size,512*size,height*size,rand.range(-95,112),row,512,height)
    }
    for (let i=0;i<30;i++) {
      ctx.globalAlpha = rand.range(.14,.76)
      ctx.fillRect(rand.range(-85,550),rand.range(-31,155),rand.range(4,67),rand.range(1,5))
    }
    ctx.restore()
  }
  message(720,476,1.12,'0x0E','SKY BUFFER LOST')
  message(2130,610,.72,'0x2A','TERRAIN READ FAILED')
  message(275,786,.48,'0xFF','NO SIGNAL')
  message(1670,130,.58,'0x03','INSTANCE LOST')
  const texture = new CanvasTexture(canvas)
  texture.wrapS = RepeatWrapping
  return texture
}

// Billows at different heights drift across a veiled sun. Projected cloud
// layers converge at the horizon. The error mask is in angular coordinates.
export const stormSky = `
  vec3 dir = normalize(shard*.11-v);
  float h = max(0.,dir.y);
  vec2 q = dir.xz / (h+.11);
  vec2 drift = vec2(-.006,.002)*time;
  vec3 field = texture2D(detail,q*.043+drift).rgb;
  float curl = texture2D(detail,q*.129+field.br*.06+drift*1.65).r;
  float fine = texture2D(detail,q*.36+drift*2.4).r;
  float density = field.r*.65 + curl*.24 + fine*.11;
  float gap = 1.-smoothstep(.26,.68,density);
  float glow = exp(-3.5*length(dir-sun));
  float light = .045 + .24*gap*gap + .035*curl + glow*(.14+.72*gap);
  light += .12*exp(-9.*h);
  light = mix(.48,light,smoothstep(.0,.18,h));
  vec2 coord = vec2(atan(dir.x,-dir.z)*3./TAU+.5,asin(min(1.,h))*1.432);
  float tick = floor(time*13.);
  float tear = hash(vec2(floor(coord.y*74.),tick));
  float damage = 1.-smoothstep(0.,1.5,elapsed);
  coord.x += step(.9-.27*damage,tear)*(tear-.947)*(.18+1.5*damage);
  coord.y += .003*sin(time*.7);
  vec4 signal = texture2D(errors,coord);
  float strength = (.68+.32*damage) * (.85+.15*hash(vec2(tick,0.)));
  light = mix(light,signal.r,strength*signal.a);
  gl_FragColor.rgb = mix(gl_FragColor.rgb,vec3(light),storm);
`

// Grade the final 3D image, including Cipe, enemies and first-person hands.
// Reading the default framebuffer preserves the map's display-space shaders
// and MSAA. The room, other maps and the DOM HUD never run through this pass.
// lens has what there is of blood on the screen.
export function createInterference(renderer, uniforms, lens = {}) {
  const size = new Vector2()
  const frame = { value: null }, aspect = { value: 1 }
  const material = new ShaderMaterial({
    depthTest:false, depthWrite:false, toneMapped:false,
    stencilFunc:EqualStencilFunc, stencilRef:0,
    uniforms:{ frame, aspect, elapsed:uniforms.elapsed, storm:uniforms.storm, ...lens },
    vertexShader:`
      varying vec2 st;
      void main() {
        st = uv;
        gl_Position = vec4(position.xy,0.,1.);
      }
    `,
    fragmentShader:`
      uniform sampler2D frame;
      uniform float elapsed, storm;
      varying vec2 st;
      ${lensPaint.declare}
      float noise(vec2 p) {
        vec3 a = fract(vec3(p.xyx)*.1031);
        a += dot(a,a.yzx+33.33);
        return fract((a.x+a.y)*a.z);
      }
      void main() {
        float burst = 1.-smoothstep(.0,${bay.corruption.interference.toFixed(3)},elapsed);
        float t = floor(elapsed*24.);
        float stripe = noise(vec2(floor(st.y*61.),t));
        float offset = step(.68,stripe)*(stripe-.82)*.37*burst;
        float grain = noise(gl_FragCoord.xy + vec2(t*31.,t))-.5;
        ${lensPaint.look}
        vec3 rgb = texture2D(frame,st+vec2(offset,0.)+lensBend).rgb;
        float grey = dot(rgb,vec3(.24,.66,.10));
        float vignette = 1.-.49*smoothstep(.06,.51,dot(st-.5,st-.5));
        // Keep shadow detail on dark clothing, roll off the bright hands
        // and pickups so they inherit the gloom without losing contrast.
        grey = (grey*.98+.013-.19*smoothstep(.48,1.,grey))*vignette;
        grey *= 1.-.74*burst;
        grey += (.027+.22*burst)*grain;
        // Blood keeps its colour, and so does the light of her flower.
        float most = max(rgb.g,rgb.b), part = most/max(rgb.r,.001);
        float red = smoothstep(.44,.26,part);
        // Where that light falls on blood, green and blue are even. Skin and
        // wood have less blue.
        red = max(red,smoothstep(1.,.8,part)*smoothstep(.14,.05,(rgb.g-rgb.b)/max(most,.001)));
        red *= smoothstep(.02,.055,rgb.r);
        float cyan = smoothstep(.1,.24,(min(rgb.g,rgb.b)-rgb.r)/max(most,.001))*smoothstep(.12,.3,most)*smoothstep(.7,.85,rgb.g/max(rgb.b,.001));
        vec3 kept = rgb*vignette*(1.-.6*burst)+(.02+.14*burst)*grain;
        vec3 graded = mix(vec3(grey),kept,max(red,cyan));
        // The rest drains away as the storm comes.
        vec3 c = mix(rgb+(.14*burst)*grain,graded,smoothstep(0.,.92,storm));
        ${lensPaint.over}
        gl_FragColor = vec4(c,1.);
      }
    `,
  })
  const quad = new FullScreenQuad(material)
  return {
    // Its shader, long before the day breaks.
    compile:() => renderer.compileAsync(new Mesh(new PlaneGeometry(2,2),material),new Camera()),
    // early draws it with nothing to change yet, so it is ready.
    draw(throughDoor, early = false) {
      if (uniforms.elapsed.value < 0 && !early) return
      renderer.getDrawingBufferSize(size)
      aspect.value = size.x/size.y
      if (frame.value?.image.width !== size.x || frame.value.image.height !== size.y) {
        frame.value?.dispose()
        frame.value = new FramebufferTexture(size.x,size.y)
      }
      renderer.copyFramebufferToTexture(frame.value)
      // The portal stamped visible bedroom pixels with 1. Leave those alone.
      material.stencilWrite = throughDoor
      const autoClear = renderer.autoClear
      renderer.autoClear = false
      try {
        quad.render(renderer)
      } finally {
        renderer.autoClear = autoClear
      }
    },
    dispose() {
      frame.value?.dispose()
      material.dispose()
      quad.dispose()
    },
  }
}
