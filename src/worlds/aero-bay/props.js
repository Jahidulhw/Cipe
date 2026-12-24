import {
  AdditiveBlending, BoxGeometry, CatmullRomCurve3, CylinderGeometry, DoubleSide, ExtrudeGeometry, PlaneGeometry,
  Quaternion, Shape, SphereGeometry, TorusGeometry, TubeGeometry, Vector3,
} from 'three'
import { bay } from '../../config.js'
import { createRandom } from '../../world/random.js'
import { elevation, wallLine, wallTop } from './terrain.js'
import { bloodJets, smeared } from './gore.js'
import { batch, overcast, shader } from './render.js'

const { atan2, ceil, cos, hypot, sin, sqrt, PI } = Math
const white = 0xf6feff, aqua = 0x4fe3ec, blue = 0x0b86cf, sand = 0xffe2a4
const up = new Vector3(0, 1, 0)

// The places on Pip's tour, in the same enamel and glass as the city. They
// share a few meshes, so all of this is about a dozen draw calls.
export function landmarks(scene, uniforms, { pearl }, low) {
  const { add, flush } = batch(scene)
  const rand = createRandom(bay.plantSeed + 7)
  const box = new BoxGeometry(), pole = new CylinderGeometry(1, 1, 1, 12), disc = new CylinderGeometry(1, 1, 1, low ? 24 : 48)
  const ball = new SphereGeometry(1, low ? 12 : 20, low ? 8 : 14), petal = new SphereGeometry(1, 6, 4), patch = new PlaneGeometry()
  const ring = new TorusGeometry(1, 0.05, 8, 48)

  // Things that give off light. The storm puts them all out.
  const lamp = shader(uniforms, `
    vec3 c = tint*(1.+.16*sin(time*1.4+P.x*1.7+P.z)) + .35*rim;
    gl_FragColor = vec4(haze(c,d),1.);
  `, { name: 'Lit petals', weather: 'gl_FragColor.rgb = mix(gl_FragColor.rgb,vec3(.03)+.05*rim,storm);' })
  const halo = shader(uniforms, `
    float glow = pow(max(0.,1.-2.*length(st-.5)),2.2);
    gl_FragColor = vec4(tint,glow*(.42+.12*sin(time*1.4+P.x))*(1.-storm));
  `, { name: 'Petal glow', transparent: true, depthWrite: false, blending: AdditiveBlending, side: DoubleSide, weather: '',
    vertex: 'P = transform[3].xyz + (position*length(m[0]))*mat3(viewMatrix);' })
  const shine = (color, x, y, z, size) => add(patch, halo, color, x, y, z, size)

  // Local axes turned like the camera: -Z is the way it faces.
  const frame = (x, z, yaw) => (across, ahead) => [x + across * cos(yaw) - ahead * sin(yaw), z - across * sin(yaw) - ahead * cos(yaw)]
  const strut = (a, b, r, color = white) => {
    const from = new Vector3(...a), to = new Vector3(...b), length = from.distanceTo(to)
    const middle = from.clone().lerp(to, 0.5)
    add(pole, pearl, color, middle.x, middle.y, middle.z, r, length, r, new Quaternion().setFromUnitVectors(up, to.sub(from).normalize()))
  }

  function seawall() {
    const { from, to, width: w, step } = bay.seawall
    const half = w / 2, round = 0.14, deep = 1.7
    const side = new Shape()
    side.moveTo(-half, -deep)
    side.lineTo(half, -deep)
    side.lineTo(half, -round)
    side.quadraticCurveTo(half, 0, half - round, 0)
    side.lineTo(round - half, 0)
    side.quadraticCurveTo(-half, 0, -half, -round)
    const block = new ExtrudeGeometry(side, { depth: 1, bevelEnabled: false, curveSegments: 5 }).translate(0, 0, -0.5).rotateY(PI / 2)
    const count = ceil((to - from) / step)
    const at = i => { const x = from + (to - from) * i / count; return new Vector3(x, wallTop(x), wallLine(x)) }
    for (let i = 0; i < count; i++) {
      const a = at(i), b = at(i + 1), middle = a.clone().lerp(b, 0.5)
      const turn = atan2(a.z - b.z, b.x - a.x), length = hypot(b.x - a.x, b.z - a.z)
      const pitch = atan2(b.y - a.y, length)
      add(block, pearl, white, middle.x, middle.y, middle.z, length + 0.05, 1, 1, 0, turn, pitch)
      // An aqua line along both faces, and a stud where the blocks meet.
      for (const s of [-1, 1]) {
        const x = middle.x + s * (half + 0.004) * sin(turn), z = middle.z + s * (half + 0.004) * cos(turn)
        add(box, pearl, aqua, x, middle.y - 0.24, z, length + 0.05, 0.05, 0.014, 0, turn, pitch)
      }
      if (i) add(disc, pearl, i % 3 ? white : aqua, a.x, a.y + 0.004, a.z, 0.13, 0.03, 0.13)
    }
    for (const end of [at(0), at(count)]) add(ball, pearl, white, end.x, end.y - 0.18, end.z, half * 1.08, 0.3, half * 1.08)
  }

  function bench() {
    const { x, z, yaw, width, depth, seat } = bay.bench
    const y = elevation(x, z), place = frame(x, z, yaw)
    const slat = (ahead, height, deep, thick, color, tilt = 0) => {
      const [px, pz] = place(0, ahead)
      add(box, pearl, color, px, y + height, pz, width, thick, deep, tilt, yaw)
    }
    for (let i = 0; i < 3; i++) slat((i - 1) * depth * 0.34, seat - 0.025, depth * 0.29, 0.05, i === 1 ? aqua : white)
    for (let i = 0; i < 3; i++) slat(-depth * 0.52 - i * 0.035, seat + 0.2 + i * 0.15, 0.045, 0.115, i === 1 ? aqua : white, 0.2)
    for (const s of [-1, 1]) {
      const [fx, fz] = place(s * width * 0.4, depth * 0.36), [bx, bz] = place(s * width * 0.4, -depth * 0.4), [tx, tz] = place(s * width * 0.4, -depth * 0.72)
      strut([fx, y - 0.1, fz], [fx, y + seat - 0.05, fz], 0.035)
      strut([bx, y - 0.1, bz], [bx, y + seat - 0.05, bz], 0.035)
      strut([bx, y + seat - 0.05, bz], [tx, y + seat + 0.6, tz], 0.03)
      strut([fx, y + seat - 0.07, fz], [bx, y + seat - 0.07, bz], 0.03)
    }
  }

  // Flat stones by the water's edge, for skipping.
  function pebbles() {
    const { x, z } = bay.pebbles
    for (let i = 0; i < 19; i++) {
      const a = i * 2.4, r = 0.13 * sqrt(i), px = x + r * cos(a), pz = z + r * sin(a), size = rand.range(0.045, 0.075)
      add(ball, pearl, rand.pick([0x8fa3b4, 0xa9b7c1, 0x7d8ea3, 0xc4ccd2]), px, elevation(px, pz) + size * 0.3 + 0.05 * (i < 4), pz, size, size * 0.34, size * 0.8, 0, a)
    }
  }

  // Arcs of water leap from the floor onto the globe's stand.
  function fountain() {
    const { jets, from, to, height, thick } = bay.fountain, { x, y, z } = bay.plaza
    const points = Array.from({ length: 13 }, (_, i) => {
      const t = i / 12
      return new Vector3(from + (to - from) * t, 0.03 + height * 4 * t * (1 - t) + 0.5 * t, 0)
    })
    const jet = new TubeGeometry(new CatmullRomCurve3(points), low ? 14 : 26, thick, 6, false)
    const spray = shader(uniforms, `
      float run = texture2D(detail,vec2(st.x*.55-time*.62,st.y*.7+P.x*.31)).r;
      vec3 c = mix(vec3(.45,.9,1.),vec3(1.),.35+.65*run) + .3*rim;
      float a = (.42+.5*run)*smoothstep(0.,.05,st.x);
      gl_FragColor = vec4(haze(c,d),a);
    `, { name: 'Fountain', transparent: true, depthWrite: false, side: DoubleSide, weather: overcast + bloodJets, vertex: `
      P.y += .05*sin(time*3.1+transform[0].x*7.)*st.x*(1.-st.x)*4.;
    ` })
    for (let i = 0; i < jets; i++) {
      const a = (i + 0.5) * 2 * PI / jets
      add(jet, spray, white, x, y, z, 1, 1, 1, 0, -a)
      add(ball, pearl, blue, x + from * cos(a), y + 0.02, z + from * sin(a), 0.11, 0.07, 0.11)
    }
  }

  // Waves and a low sun, painted along the inside of a curved wall.
  function mural() {
    const { angle, radius: r, arc, height, thick } = bay.mural, { x, y, z } = bay.plaza
    const outline = new Shape()
    outline.absarc(0, 0, r + thick / 2, -arc / 2, arc / 2, false)
    outline.absarc(0, 0, r - thick / 2, arc / 2, -arc / 2, true)
    const wall = new ExtrudeGeometry(outline, { depth: height, bevelEnabled: false, curveSegments: low ? 24 : 48 }).rotateX(-PI / 2)
    const painted = shader(uniforms, `
      vec2 from = P.xz - vec2(${x.toFixed(1)},${z.toFixed(1)});
      vec2 mid = vec2(${cos(angle).toFixed(5)},${sin(angle).toFixed(5)});
      float u = atan(mid.x*from.y-mid.y*from.x,dot(mid,from))/${arc.toFixed(4)}, w = u*${(arc * r).toFixed(2)};
      float h = (P.y-(${y.toFixed(2)}))/${height.toFixed(2)};
      vec3 c = mix(vec3(1.,.985,.93),vec3(.70,.95,1.),smoothstep(.35,1.,h));
      c = mix(c,vec3(1.,.83,.42),1.-smoothstep(.62,.66,length(vec2(w-1.7,(h-.62)*${height.toFixed(2)}))));
      c = mix(c,vec3(.55,.93,.90),1.-smoothstep(-.012,.012,h-.56-.075*sin(w*1.25+.8)-.03*sin(w*2.9)));
      c = mix(c,vec3(.10,.72,.90),1.-smoothstep(-.012,.012,h-.38-.07*sin(w*1.05+2.4)-.03*sin(w*2.3+1.)));
      c = mix(c,vec3(.03,.42,.76),1.-smoothstep(-.012,.012,h-.19-.06*sin(w*1.4+4.1)));
      float inside = step(length(from),${r.toFixed(2)})*(1.-smoothstep(.2,.5,abs(n.y)));
      c = mix(vec3(.93,.98,1.),c,inside);
      c *= .74+.3*max(0.,dot(n,sun))+.14*max(0.,n.y);
      c += .28*rim + .12*smoothstep(.93,.97,h);
      gl_FragColor = vec4(haze(c,d),1.);
    `, { name: 'Wave mural', side: DoubleSide, weather: overcast + smeared })
    add(wall, painted, white, x, y - 0.12, z, 1, 1, 1, 0, -angle)
    for (const s of [-1, 1]) {
      const a = angle + s * arc / 2, px = x + r * cos(a), pz = z + r * sin(a)
      add(disc, pearl, white, px, y + height / 2 - 0.06, pz, thick * 0.72, height + 0.1, thick * 0.72)
      add(ball, pearl, aqua, px, y + height + 0.08, pz, thick * 0.6)
    }
  }

  // One glowing flower on its stalk.
  function flower(x, y, z, size, color, heart = sand) {
    const lean = rand.range(-0.2, 0.2), tall = size * rand.range(4.6, 7)
    add(pole, pearl, 0x3a9a63, x, y + tall / 2, z, size * 0.09, tall, size * 0.09, lean, rand() * 6)
    for (let k = 0; k < 5; k++) {
      const a = k * 2 * PI / 5 + lean
      add(petal, lamp, color, x + size * 0.62 * sin(a), y + tall, z + size * 0.62 * cos(a), size * 0.44, size * 0.2, size * 0.7, -0.42, a)
    }
    add(petal, lamp, heart, x, y + tall + size * 0.12, z, size * 0.34, size * 0.3, size * 0.34)
    shine(color, x, y + tall, z, size * 7)
  }

  // Pip's home: a small round house with its light on, a string of lamps, a
  // bed of glowing flowers and two stools, one of them new.
  function cottage() {
    const { x, z, radius: r, lamps, flowers, spread } = bay.cottage, { loss } = bay.tour
    const y = elevation(x, z), yaw = atan2(x - loss.x, z - loss.z) // the window faces the path
    const place = frame(x, z, yaw)
    const shell = new SphereGeometry(1, low ? 24 : 40, low ? 10 : 18, 0, 2 * PI, 0, PI / 2)
    const colors = [0x8ffcff, 0xb9f3ff, 0xffc4ea, 0xfff3c2, 0xa5ffd8]
    add(disc, pearl, white, x, y - 0.35, z, r + 0.35, 1.1, r + 0.35)
    add(shell, pearl, 0xfff4f8, x, y + 0.2, z, r, r * 0.98, r)
    add(ring, pearl, aqua, x, y + 0.3, z, r * 1.01, r * 1.01, r * 1.01, PI / 2)
    add(disc, pearl, aqua, x, y + 0.2 + r * 0.98, z, 0.42, 0.12, 0.42)
    strut([x, y + r, z], [x, y + r + 1.25, z], 0.035)
    add(ball, lamp, 0xffe08a, x, y + r + 1.3, z, 0.13)
    shine(0xffd98a, x, y + r + 1.3, z, 1.5)
    // A round window and a round-topped door, set into the shell.
    const face = (across, height, out) => {
      const [px, pz] = place(across, sqrt(Math.max(0.01, r * r - across * across - (height * 1.02) ** 2)) + out)
      return [px, y + 0.2 + height, pz]
    }
    const [wx, wy, wz] = face(0.75, 0.95, 0)
    const tilt = new Quaternion().setFromUnitVectors(up, new Vector3(wx - x, (wy - y - 0.2) * 1.02, wz - z).normalize())
    add(disc, pearl, white, wx, wy, wz, 0.6, 0.12, 0.6, tilt)
    add(disc, lamp, 0xffdf9c, wx, wy, wz, 0.49, 0.16, 0.49, tilt)
    shine(0xffcf7a, wx, wy, wz, 4.2)
    const [dx, , dz] = face(-0.72, 0.2, 0.02)
    add(box, pearl, blue, dx, y + 0.72, dz, 0.74, 1.05, 0.24, 0, yaw + 0.32)
    add(disc, pearl, blue, dx, y + 1.24, dz, 0.37, 0.24, 0.37, new Quaternion().setFromUnitVectors(up, new Vector3(-sin(yaw + 0.32), 0, -cos(yaw + 0.32))))
    // Lamps on a line between two posts.
    const [ax, az] = place(-3.3, 2.5), [bx, bz] = place(3.4, 2.9)
    const ay = elevation(ax, az), by = elevation(bx, bz), tall = 2.1
    strut([ax, ay - 0.2, az], [ax, ay + tall, az], 0.04)
    strut([bx, by - 0.2, bz], [bx, by + tall, bz], 0.04)
    let last = null
    for (let i = 0; i <= lamps + 1; i++) {
      const t = i / (lamps + 1)
      const point = [ax + (bx - ax) * t, ay + (by - ay) * t + tall - 0.62 * 4 * t * (1 - t) - 0.04, az + (bz - az) * t]
      if (last) strut(last, point, 0.009)
      last = point
      if (i === 0 || i > lamps) continue
      add(ball, lamp, colors[i % colors.length], point[0], point[1] - 0.12, point[2], 0.1)
      shine(colors[i % colors.length], point[0], point[1] - 0.12, point[2], 1.1)
    }
    // Hers is the small one. The other has a ribbon on it.
    for (const [across, ahead, size, ribbon] of [[-1.55, 3.5, 0.26, false], [-0.75, 3.95, 0.36, true]]) {
      const [px, pz] = place(across, ahead), py = elevation(px, pz)
      add(disc, pearl, ribbon ? white : aqua, px, py + size, pz, size * 0.62, 0.05, size * 0.62)
      for (let i = 0; i < 3; i++) {
        const a = i * 2.1 + 0.5
        strut([px + size * 0.5 * sin(a), py - 0.05, pz + size * 0.5 * cos(a)], [px + size * 0.34 * sin(a), py + size, pz + size * 0.34 * cos(a)], 0.018)
      }
      if (!ribbon) continue
      for (const s of [-1, 1]) add(ball, pearl, 0xff8fb8, px + s * 0.07, py + size + 0.05, pz, 0.075, 0.035, 0.045, 0, s * 0.5)
      add(ball, pearl, 0xff6fa2, px, py + size + 0.055, pz, 0.028)
    }
    for (let i = 0; i < flowers; i++) {
      const a = i * 2.4, far = r + 0.5 + (spread - r - 0.5) * sqrt((i + 0.5) / flowers)
      const px = x + far * cos(a) + rand.range(-0.25, 0.25), pz = z + far * sin(a) + rand.range(-0.25, 0.25)
      flower(px, elevation(px, pz) - 0.02, pz, rand.range(0.05, 0.085), rand.pick(colors))
    }
    // A few along the way there.
    for (let i = 0; i < 13; i++) {
      const t = 0.2 + 0.62 * i / 12, s = i % 2 ? 1 : -1
      const px = loss.x + (x - loss.x) * t + s * 0.9, pz = loss.z + (z - loss.z) * t + s * 0.5
      flower(px, elevation(px, pz) - 0.02, pz, rand.range(0.045, 0.07), rand.pick(colors))
    }
  }

  seawall()
  bench()
  pebbles()
  fountain()
  mural()
  cottage()
  flush()
}
