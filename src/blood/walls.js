import { Color, DynamicDrawUsage, InstancedBufferAttribute, InstancedBufferGeometry, Mesh, PlaneGeometry, ShaderMaterial, Vector2, Vector3 } from 'three'
import { blood } from './settings.js'
import { columns, rows } from './shapes.js'

// Marks on walls: a piece of paint for each, bent to fit, that runs down as
// it gets older. All of them are one draw.
export function createWallMarks({ scene, shapes, sun }) {
  const { most } = blood.marks, { low } = blood.walls
  const geometry = new InstancedBufferGeometry(), sheet = new PlaneGeometry(2, 1 + low, 8, 1).translate(0, (1 - low) / 2, 0)
  geometry.setIndex(sheet.index)
  geometry.setAttribute('position', sheet.attributes.position)
  const attributes = ['place', 'face', 'form'].map(name => {
    const attribute = new InstancedBufferAttribute(new Float32Array(most * 4), 4).setUsage(DynamicDrawUsage)
    geometry.setAttribute(name, attribute)
    return attribute
  })
  const [place, face, form] = attributes
  const paint = new ShaderMaterial({
    transparent: true, depthWrite: false, toneMapped: false, clipping: true, polygonOffset: true, polygonOffsetFactor: -2, polygonOffsetUnits: -2,
    uniforms: { shapes: { value: shapes }, sun: { value: new Vector3(...sun).normalize() }, mist: { value: new Color(0x707070) }, reach: { value: new Vector2(9, 72) } },
    vertexShader: `
      #include <clipping_planes_pars_vertex>
      attribute vec4 place, face, form;
      varying vec2 at;
      varying vec3 P, N;
      varying vec4 what;
      varying float old;
      void main() {
        // place: where, and which way up. face: its normal and how it bends.
        // form: half its width, the shape, how much is left, and its age.
        at = position.xy;
        what = vec4(form.y,place.w,form.z,fract(place.x*3.7+place.z*5.3+place.y));
        old = form.w;
        vec3 n = face.xyz, across = normalize(cross(vec3(0.,1.,0.),n)), up = cross(n,across);
        float x = at.x*form.x, turn = x*face.w;
        vec3 off = abs(face.w) < .001 ? across*x : across*sin(turn)/face.w - n*(1.-cos(turn))/face.w;
        N = abs(face.w) < .001 ? n : n*cos(turn) + across*sin(turn);
        P = place.xyz + off + up*at.y*form.x + n*.006;
        vec4 mvPosition = viewMatrix*vec4(P,1.);
        gl_Position = projectionMatrix*mvPosition;
        #include <clipping_planes_vertex>
      }`,
    fragmentShader: `
      #include <clipping_planes_pars_fragment>
      uniform sampler2D shapes;
      uniform vec3 sun, mist;
      uniform vec2 reach;
      varying vec2 at;
      varying vec3 P, N;
      varying vec4 what;
      varying float old;
      float hash(float n) { return fract(sin(n*91.7+what.w*17.3)*4375.8); }
      float shape(vec2 q) {
        float s = sin(what.y), c = cos(what.y);
        q = vec2(c*q.x-s*q.y,s*q.x+c*q.y);
        if (max(abs(q.x),abs(q.y)) > .98) return 0.;
        return texture2D(shapes,(vec2(mod(what.x,${columns}.),floor(what.x/${columns}.))+q*.5+.5)/vec2(${columns}.,${rows}.)).r;
      }
      void main() {
        #include <clipping_planes_fragment>
        float level = shape(at);
        // It runs down in a few lines from wherever there is enough of it.
        float lane = at.x*6.5+what.w*9., id = floor(lane), a = hash(id), wide = mix(.16,.34,hash(id+4.));
        float far = mix(.15,${(low - 0.15).toFixed(2)},a*a)*(1.-exp(-old*mix(.5,1.5,a)));
        float line = smoothstep(wide,wide*.45,abs(fract(lane)-.5+.13*sin(at.y*7.+id)));
        float above = 0., x = (id+.5-what.w*9.)/6.5;
        for (int i=1;i<=6;i++) above = max(above,shape(vec2(x,at.y+far*float(i)/6.)));
        level = max(level,line*smoothstep(.34,.5,above)*.62);
        float cover = smoothstep(.27,.35,level), thick = smoothstep(.36,.85,level);
        if (cover*what.z < .01) discard;
        vec3 eye = cameraPosition-P;
        float d = length(eye);
        vec3 v = eye/d, n = normalize(N);
        vec3 c = mix(vec3(.31,.012,.016),vec3(.1,.0025,.005),thick);
        float edge = pow(1.-abs(dot(v,n)),3.);
        c += vec3(.4,.27,.27)*(.16*edge+.5*pow(max(0.,dot(reflect(-v,n),sun)),60.))*thick;
        c = mix(c,mist*vec3(.45,.12,.13),smoothstep(reach.x,reach.y,d)*.8);
        gl_FragColor = vec4(c,cover*what.z*(.82+.16*thick));
      }`,
  })
  const mesh = new Mesh(geometry, paint)
  mesh.name = 'wallBlood'
  mesh.frustumCulled = false
  mesh.renderOrder = 2
  scene.add(mesh)
  let frames = 0
  return {
    update(list) {
      if (frames < 4) frames++
      if (scene.fog) {
        paint.uniforms.mist.value.copy(scene.fog.color)
        paint.uniforms.reach.value.set(scene.fog.near, scene.fog.far)
      }
      let n = 0
      for (const { cell, x, y, z, yaw, wide, size, strength, left, normal, age } of list) {
        if (!normal) continue
        place.setXYZW(n, x, y, z, yaw)
        face.setXYZW(n, normal.x, normal.y, normal.z, normal.bend ?? 0)
        form.setXYZW(n++, wide * size, cell, strength * left, age)
      }
      geometry.instanceCount = n
      mesh.visible = n > 0 || frames < 4
      if (!n) return
      for (const attribute of attributes) {
        attribute.clearUpdateRanges()
        attribute.addUpdateRange(0, n * 4)
        attribute.needsUpdate = true
      }
    },
    dispose() {
      mesh.removeFromParent()
      geometry.dispose()
      sheet.dispose()
      paint.dispose()
    },
  }
}
