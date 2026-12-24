import {
  Camera, Color, CustomBlending, DoubleSide, DynamicDrawUsage, InstancedBufferAttribute, InstancedBufferGeometry, LinearFilter, MaxEquation, Mesh,
  OneFactor, PlaneGeometry, Scene, ShaderMaterial, Vector2, Vector3, Vector4, WebGLRenderTarget,
} from 'three'
import { blood } from './settings.js'
import { columns, rows } from './shapes.js'

// Marks on the ground are painted into one picture of it, seen from above.
// The ground and the grass read it in their own shaders, so blood soaks into
// whatever is there. Red is how much there is, green flattened grass, blue
// the height it lies at, and alpha a shadow.
export function createStains({ renderer, uniforms, shapes, low = false, spec = blood.map }) {
  const target = new WebGLRenderTarget(low ? spec.low : spec.pixels, low ? spec.low : spec.pixels, { depthBuffer: false, minFilter: LinearFilter, magFilter: LinearFilter })
  target.texture.name = 'blood'
  // Its middle, one over its size, and whether there is anything on it.
  const area = new Vector4(0, 0, 1 / spec.size, 0)
  uniforms.stains.value = target.texture
  uniforms.stainArea.value = area
  const max = { depthTest: false, depthWrite: false, transparent: true, toneMapped: false, blending: CustomBlending, blendEquation: MaxEquation, blendSrc: OneFactor, blendDst: OneFactor }

  const geometry = new InstancedBufferGeometry(), plane = new PlaneGeometry(2, 2)
  geometry.setIndex(plane.index)
  geometry.setAttribute('position', plane.attributes.position)
  const place = new InstancedBufferAttribute(new Float32Array(blood.marks.most * 4), 4).setUsage(DynamicDrawUsage)
  const form = new InstancedBufferAttribute(new Float32Array(blood.marks.most * 4), 4).setUsage(DynamicDrawUsage)
  geometry.setAttribute('place', place)
  geometry.setAttribute('form', form)
  const paint = new ShaderMaterial({
    ...max, side: DoubleSide, uniforms: { shapes: { value: shapes }, area: { value: area } },
    vertexShader: `
      attribute vec4 place, form;
      uniform vec4 area;
      varying vec2 at;
      varying vec3 what;
      void main() {
        at = position.xy;
        what = vec3(form.zw,place.y);
        vec2 local = position.xy*form.xy;
        float s = sin(place.w), c = cos(place.w);
        vec2 spot = place.xz + vec2(c,-s)*local.x + vec2(s,c)*local.y;
        gl_Position = vec4((spot-area.xy)*area.z*2.,0.,1.);
      }`,
    fragmentShader: `
      uniform sampler2D shapes;
      varying vec2 at;
      varying vec3 what;
      void main() {
        float height = (what.z+16.)/32.;
        if (what.x < -.5) {
          float flatter = smoothstep(1.,.55,length(at));
          gl_FragColor = vec4(0.,flatter*what.y,height,0.);
          return;
        }
        float cell = floor(what.x+.5);
        vec2 uv = (vec2(mod(cell,${columns}.),floor(cell/${columns}.))+at*.5+.5)/vec2(${columns}.,${rows}.);
        gl_FragColor = vec4(texture2D(shapes,uv).r*what.y,0.,height,0.);
      }`,
  })
  const sheet = new Mesh(geometry, paint)
  sheet.frustumCulled = false
  const scene = new Scene(), camera = new Camera()
  scene.add(sheet)

  // Someone's shadow: their shape laid down on the ground, along fall.
  const cast = new ShaderMaterial({
    ...max, side: DoubleSide, uniforms: { area: { value: area }, fall: { value: new Vector2() }, floor: { value: 0 }, dark: { value: 1 } },
    vertexShader: `
      uniform vec4 area;
      uniform vec2 fall;
      uniform float floor;
      void main() {
        vec3 p = (modelMatrix*vec4(position,1.)).xyz;
        gl_Position = vec4((p.xz+fall*max(0.,p.y-floor)-area.xy)*area.z*2.,0.,1.);
      }`,
    fragmentShader: 'uniform float dark; void main() { gl_FragColor = vec4(0.,0.,0.,dark); }',
  })
  let caster = null, clean = true // clean: there is nothing on it
  let shaded = false // the last painting had a shadow in it
  const before = new Color(), centre = new Vector3(Infinity, 0, Infinity)

  function draw(list) {
    let n = 0
    for (const { cell, x, y, z, yaw, wide, long, size, strength, left, normal } of list) {
      if (normal) continue
      place.setXYZW(n, x, y, z, yaw)
      form.setXYZW(n++, wide * size, long * size, cell, strength * left)
    }
    geometry.instanceCount = n
    sheet.visible = n > 0
    for (const attribute of [place, form]) {
      attribute.clearUpdateRanges()
      attribute.addUpdateRange(0, n * 4)
      attribute.needsUpdate = true
    }
    const was = renderer.getRenderTarget(), auto = renderer.autoClear, planes = renderer.clippingPlanes, alpha = renderer.getClearAlpha()
    renderer.getClearColor(before)
    renderer.clippingPlanes = []
    renderer.setClearColor(0, 0)
    renderer.setRenderTarget(target)
    renderer.autoClear = false
    renderer.clear(true, false, false)
    if (n) renderer.render(scene, camera)
    if (caster) {
      const skins = []
      caster.traverse(node => {
        if (!node.isMesh) return
        skins.push([node, node.material, node.frustumCulled])
        node.material = cast
        node.frustumCulled = false
      })
      renderer.render(caster, camera)
      for (const [node, skin, culled] of skins) Object.assign(node, { material: skin, frustumCulled: culled })
    }
    renderer.setRenderTarget(was)
    renderer.setClearColor(before, alpha)
    renderer.autoClear = auto
    renderer.clippingPlanes = planes
    clean = !n && !caster
    area.w = clean ? 0 : 1
  }

  return {
    // The shaders, before the first drop falls.
    compile() {
      const was = renderer.getRenderTarget()
      renderer.setRenderTarget(target)
      const made = [paint, cast].map(material => renderer.compileAsync(new Mesh(geometry, material), camera))
      renderer.setRenderTarget(was)
      return Promise.all(made)
    },
    // Paint it again if anything has changed, around where he stands.
    update(marks, at, changed) {
      const step = spec.size / target.width
      const moved = Math.hypot(at.x - centre.x, at.z - centre.z) > spec.move
      if (moved) {
        // On a whole pixel, so nothing shimmers.
        centre.set(Math.round(at.x / step) * step, 0, Math.round(at.z / step) * step)
        area.x = centre.x
        area.y = centre.z
      }
      if (caster || shaded || ((changed || moved) && (marks.length || !clean))) draw(marks)
      shaded = Boolean(caster)
    },
    // root is whose shadow, fall how far it reaches for each metre of height,
    // and floor where it lies. null for none.
    shade(root, fall = null, floor = 0, dark = 1) {
      caster = root
      if (!root) return
      cast.uniforms.fall.value.set(fall.x, fall.z)
      cast.uniforms.floor.value = floor
      cast.uniforms.dark.value = dark
    },
    dispose() {
      uniforms.stains.value = null
      area.w = 0
      target.dispose()
      geometry.dispose()
      plane.dispose()
      paint.dispose()
      cast.dispose()
    },
  }
}

// For the shaders of the ground and what grows on it. P is the point, n its
// normal and v the way to the eye. Works in display colours, on top of
// everything else. storm is how dark the day is.
export const bleeding = `
  if (stainArea.w > 0.) {
    vec4 mark = texture2D(stains,clamp((P.xz-stainArea.xy)*stainArea.z+.5,0.,1.));
    gl_FragColor.rgb *= mix(vec3(1.),vec3(.2,.21,.3),mark.a*.9);
    float level = mark.r;
    if (level > .02) {
      vec2 rim2 = abs((P.xz-stainArea.xy)*stainArea.z);
      level *= 1.-smoothstep(.45,.5,max(rim2.x,rim2.y));
      level *= 1.-smoothstep(.42,.75,abs(P.y-(mark.b*32.-16.)));
      float ragged = texture2D(detail,P.xz*2.3).r, spread = texture2D(detail,P.xz*.61+.4).b;
      level += (ragged-.5)*.22*smoothstep(.05,.3,level);
      float cover = smoothstep(.27,.36,level), thick = smoothstep(.34,.86,level+(spread-.5)*.25);
      vec3 gore = mix(vec3(.47,.016,.02),vec3(.215,.004,.011),thick)*(.78+.44*ragged);
      // Wet: it picks up the sky, and the sun.
      vec3 bump = normalize(n+vec3(ragged-.5,0.,spread-.5)*.34);
      vec3 shine = reflect(-v,bump);
      float glint = pow(max(0.,dot(shine,sun)),420.);
      gore += thick*(1.-storm*.7)*(vec3(.05,.075,.1)*pow(1.-max(0.,dot(v,bump)),3.)+vec3(.34,.2,.17)*glint);
      gore *= 1.-.45*storm;
      gl_FragColor.rgb = mix(gl_FragColor.rgb,mix(gl_FragColor.rgb*vec3(.55,.07,.07),gore,.55+.45*thick),cover*.97);
    }
  }
`
