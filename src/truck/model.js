import {
  BoxGeometry, BufferGeometry, Color, ConeGeometry, CylinderGeometry, Float32BufferAttribute, IcosahedronGeometry,
  LatheGeometry, MathUtils, PlaneGeometry, SphereGeometry, Vector2, Vector3,
} from 'three'
import { RoundedBoxGeometry } from 'three/addons/geometries/RoundedBoxGeometry.js'
import { mergeGeometries } from 'three/addons/utils/BufferGeometryUtils.js'
import { sculpt } from '../world/creatures/sculpt.js'
import { createRandom } from '../world/random.js'
import { cells } from './signs.js'

const { lerp, smoothstep } = MathUtils
const { abs, atan2, cos, max, min, PI, sin, sqrt } = Math

// What each part is made of, for the shader in paint.js.
export const stuff = { paint: 0, shell: 1, metal: 2, rubber: 3, lamp: 4, cloth: 5, sign: 6, inside: 7, icing: 8, tooth: 9, bulb: 10, brass: 11, waffle: 12, gloss: 13, swirl: 14 }
const tones = {
  color: '#ffffff', white: '#d9d3c3', yellow: '#b98f26', blue: '#2b4b73', red: '#8f1d1a', dark: '#17151a', cream: '#e3cfc0', lip: '#5d0f12', tooth: '#d8c793',
  chrome: '#a9adb0', brass: '#96722c', wood: '#7a5230', waffle: '#b07c3c', tire: '#191a1d', black: '#101014', steel: '#5b6166',
  tags: {
    white: [stuff.paint, 0], yellow: [stuff.paint, 0], blue: [stuff.paint, 0], red: [stuff.gloss, 0], dark: [stuff.paint, 0], cream: [stuff.icing, 0], lip: [stuff.gloss, 0], tooth: [stuff.tooth, 0],
    chrome: [stuff.metal, 0], brass: [stuff.brass, 0], waffle: [stuff.waffle, 0], black: [stuff.paint, 0], steel: [stuff.metal, 0], wood: [stuff.paint, 0],
  },
}

// How the truck is put together, in metres. It faces +Z with its back wheels
// at 0, so the park is on its -X side.
export const build = {
  axles: [0, 3.1], track: 0.89, tire: 0.36, wide: 1.03, rear: -1.25,
  doors: { wide: 0.79, low: 0.64, high: 2.26, z: -1.27 },
  key: [0, 2.74, -0.42], nose: [0, 1.09, 4.42], scoop: [0.06, 2.98, 2.3], seat: [-0.45, 0.42, 2.04], horn: [-0.42, 2.95, 2.78], pipe: [0.62, 0.36, -1.44], hood: [0, 1.42, 3.95], tie: [0.86, 2.72, -1.16],
  // All of it, for shots, and the part that casts a shadow. Then the plain
  // boxes on it: the board on the roof, the counter, the bumper and the step.
  bounds: [[-1.75, 0, -1.6], [1.25, 3.85, 4.6]], solid: [[-1.03, 0.3, -1.25], [1.03, 2.7, 4.1]],
  boxes: [[[-0.66, 2.77, -0.1], [-0.58, 3.42, 2.3]], [[-1.34, 1.35, 0.55], [-1, 1.4, 2.05]], [[-0.98, 0.36, 4.33], [0.98, 0.53, 4.46]], [[-0.93, 0.4, -1.54], [0.93, 0.48, -1.26]]],
}

// A skin over cross-sections, each a row of [x, y, z]. skip leaves out cells.
function skin(rows, skip = () => false) {
  const position = [], uv = [], index = [], n = rows[0].length
  rows.forEach((row, i) => row.forEach((p, j) => {
    position.push(...p)
    uv.push(i / (rows.length - 1), j / (n - 1))
  }))
  for (let i = 0; i < rows.length - 1; i++) for (let j = 0; j < n - 1; j++) {
    if (skip(i, j)) continue
    const a = i * n + j, b = a + n
    index.push(a, b, a + 1, a + 1, b, b + 1)
  }
  const shape = new BufferGeometry()
  shape.setIndex(index)
  shape.setAttribute('position', new Float32BufferAttribute(position, 3))
  shape.setAttribute('uv', new Float32BufferAttribute(uv, 2))
  shape.computeVertexNormals()
  return shape
}
const turned = (profile, sides) => new LatheGeometry(profile.map(([r, h]) => new Vector2(r, h)), sides)

// Its outline at one place along it: up his side, over the roof and down the
// other. The levels up the sides are where the windows start and end.
const below = [[0, 0.965], [0.3, 0.985], [0.72, 0.997], [1, 1]], above = [[0.12, 1], [0.76, 0.995], [1, 0.985]]
const cut = { right: 4, left: 19, wind: [10, 11, 12, 13] } // cells of it
function outline([z, low, high, wide, round]) {
  const top = high - round, waist = min(1.26, low + 0.62 * (top - low)), points = []
  for (const [t, k] of below) points.push([-wide * k, lerp(low, waist, t), z])
  for (const [t, k] of above) points.push([-wide * k, lerp(waist, top, t), z])
  const edge = wide * 0.985 - round
  for (let i = 1; i <= 4; i++) points.push([-edge - round * cos(i * PI / 8), top + round * sin(i * PI / 8), z])
  for (const x of [-0.5, 0, 0.5]) points.push([edge * x, high + 0.05 * (1 - x * x), z])
  return [...points, ...points.slice(0, 11).reverse().map(([x, y]) => [-x, y, z])]
}

// pause is called now and then while it is made, so that takes no single long
// frame.
export async function modelTruck(pause = async () => {}) {
  const random = createRandom(2718), { axles, wide, doors } = build
  const pivots = { body: [0, 0, 0], doorL: [doors.wide + 0.02, 0, doors.z], doorR: [-doors.wide - 0.02, 0, doors.z], key: build.key, wheel: [0, 0, 0], glass: [0, 0, 0] }
  const made = Object.fromEntries(Object.keys(pivots).map(name => [name, []]))
  const lamps = [], bulbs = [], hull = []

  // Every piece gets the same attributes, so a whole part can be one mesh.
  // rest is where it sits in the whole truck.
  function put(part, shape, tone, kind = tones.tags[tone]?.[0] ?? 0, id = 0) {
    const piece = shape.index ? shape.toNonIndexed() : shape, n = piece.attributes.position.count
    const fill = (size, value) => new Float32BufferAttribute(Float32Array.from({ length: n * size }, (_, i) => value[i % size]), size)
    if (!piece.attributes.color) piece.setAttribute('color', fill(3, new Color(tones[tone] ?? tone).toArray()))
    if (!piece.attributes.tag) piece.setAttribute('tag', fill(2, [kind, id]))
    piece.setAttribute('rest', piece.attributes.position.clone())
    // What a shot can hit of it. The rest is in front of this, or small.
    if (part === 'glass' || kind === stuff.shell || kind === stuff.cloth) hull.push({ kind: part === 'glass' ? stuff.lamp : kind, points: piece.attributes.position.array.slice() })
    piece.translate(...pivots[part].map(v => -v))
    piece.clearGroups()
    made[part].push(piece)
  }
  function box(part, tone, w, h, d, x, y, z, { bevel = 0.02, turn = [0, 0, 0], kind, id } = {}) {
    const shape = bevel ? new RoundedBoxGeometry(w, h, d, 2, min(bevel, w / 2.01, h / 2.01, d / 2.01)) : new BoxGeometry(w, h, d)
    put(part, shape.rotateX(turn[0]).rotateY(turn[1]).rotateZ(turn[2]).translate(x, y, z), tone, kind, id)
  }
  // A painted board, facing the way yaw points.
  function board(part, cell, w, h, x, y, z, yaw) {
    const shape = new PlaneGeometry(w, h), [left, top, cw, ch] = cells[cell], { uv } = shape.attributes
    for (let i = 0; i < uv.count; i++) uv.setXY(i, (left + uv.getX(i) * cw) / cells.size, 1 - (top + (1 - uv.getY(i)) * ch) / cells.size)
    put(part, shape.rotateY(yaw).translate(x, y, z), '#ffffff', stuff.sign)
  }
  // A bowed glass in a ring. Its number is its place in lamps.
  function lens(x, y, z, r, tone, facing, deep = 0.35, ring = 'chrome') {
    const rows = []
    for (let i = 0; i <= 5; i++) rows.push(Array.from({ length: 21 }, (_, j) => {
      const a = j * PI / 10, q = i / 5
      return [r * q * cos(a), r * q * sin(a), r * deep * sqrt(max(0, 1 - q * q * 0.92))]
    }))
    const shape = skin(rows), rim = turned([[0.98, -0.3], [1.16, -0.3], [1.2, -0.02], [1.13, 0.09], [1, 0.05]].map(p => p.map(v => v * r)), 24).rotateX(PI / 2)
    shape.setAttribute('uv', new Float32BufferAttribute(rows.flat().flatMap(([px, py]) => [px / r * 0.5 + 0.5, py / r * 0.5 + 0.5]), 2))
    if (facing < 0) for (const one of [shape, rim]) one.rotateY(PI)
    put('body', shape.translate(x, y, z), tone, stuff.lamp, lamps.length)
    put('body', rim.translate(x, y, z), ring)
    lamps.push({ at: new Vector3(x, y, z + facing * r * deep), r, facing })
  }

  // The shell: a van in the back, a slanted windscreen and a round snout.
  const low = z => max(0.5, ...axles.map(axle => (abs(z - axle) < 0.5 ? 0.36 + sqrt(0.25 - (z - axle) ** 2) : 0)))
  const rows = [[-1.25, 0.52, 2.64, 0.985, 0.24], [-1.2, 0.5, 2.7, wide, 0.26]]
  for (const z of [-0.85, -0.48, -0.42, -0.32, -0.18, 0, 0.18, 0.32, 0.42, 0.48, 0.6, 1.3, 2, 2.16, 2.62, 2.68, 2.78]) rows.push([z, low(z), 2.7, wide, 0.26])
  for (const z of [2.92, 3.1, 3.28, 3.42]) rows.push([z, low(z), lerp(2.64, 1.54, (z - 2.92) / 0.5), wide, lerp(0.26, 0.17, (z - 2.92) / 0.5)])
  for (const [z, high, w, round, up] of [[3.52, 1.52, 1.03, 0.17, 0], [3.58, 1.515, 1.03, 0.18, 0], [3.85, 1.49, 1.02, 0.21, 0], [4.08, 1.45, 0.985, 0.25, 0.02], [4.24, 1.38, 0.92, 0.28, 0.05], [4.32, 1.27, 0.82, 0.28, 0.1], [4.35, 1.17, 0.72, 0.26, 0.16]]) rows.push([z, low(z) + up, high, w, round])
  const between = (from, to) => i => rows[i][0] >= from - 0.001 && rows[i + 1][0] <= to + 0.001
  const hatch = between(0.6, 2), cab = between(2.16, 2.78), wind = between(2.92, 3.42), lines = rows.map(outline)
  put('body', skin(lines, (i, j) => (j === cut.right && (hatch(i) || cab(i))) || (j === cut.left && cab(i)) || (cut.wind.includes(j) && wind(i))), 'white', stuff.shell)
  put('glass', skin(lines.filter(([[, , z]]) => z >= 2.92 && z <= 3.42).map(row => row.slice(10, 15).map(([x, y, z]) => [x * 1.02, y, z + 0.004]))), '#a9c2cf', stuff.lamp)
  // The front is closed. The back is a frame around the doors.
  const [first, last] = [lines[0], lines.at(-1)].map(line => [...line, line[0]])
  put('body', skin([last, last.map(([x, y]) => [x * 0.5, lerp(0.9, y, 0.5), 4.365]), last.map(() => [0, 0.9, 4.37])]), 'white', stuff.shell)
  put('body', skin([first, first.map(([x, y]) => [max(-doors.wide - 0.02, min(doors.wide + 0.02, x)), max(doors.low - 0.02, min(doors.high + 0.02, y)), -1.255])]), 'white', stuff.shell)

  // Underneath, behind the wheels and inside.
  box('body', 'black', 1.72, 0.16, 5.3, 0, 0.47, 1.45, { bevel: 0 })
  for (const z of axles) for (const s of [-1, 1]) box('body', 'black', 0.3, 0.62, 1, s * 0.62, 0.6, z, { bevel: 0 })
  put('body', new BoxGeometry(1.95, 1.95, 4.1).translate(0, 1.56, 0.83), 'wood', stuff.inside)
  box('body', 'black', 1.9, 0.5, 0.06, 0, 0.9, 2.95, { bevel: 0 })
  box('body', 'steel', 0.5, 0.75, 1.3, -0.66, 0.98, 1.3)
  box('body', 'dark', 0.5, 0.7, 0.12, -0.52, 1, 1.94, { bevel: 0.05 })
  box('body', 'wood', 0.3, 0.035, 1.5, 0.8, 1.6, 1.3)
  const jars = ['#8f3a34', '#c8a24a', '#5f8fae', '#b9563f', '#d8cfb8', '#6b9a7a']
  for (const [i, z] of [0.72, 0.95, 1.2, 1.44, 1.7, 1.9].entries()) put('body', new CylinderGeometry(0.075, 0.075, 0.2, 10).translate(0.78, 1.72, z), jars[i], stuff.gloss)

  // Frames around the hatch, the side windows, the doors and the windscreen.
  for (const [from, to, side, tone, thick] of [[0.6, 2, -1, 'blue', 0.06], [2.16, 2.78, -1, 'chrome', 0.035], [2.16, 2.78, 1, 'chrome', 0.035]]) {
    const x = side * (wide + 0.004)
    for (const y of [1.4, 2.16]) box('body', tone, 0.05, thick, to - from + thick, x, y, (from + to) / 2)
    for (const z of [from, to]) box('body', tone, 0.05, 0.76 + thick, thick, x, 1.78, z)
  }
  for (const s of [-1, 1]) {
    box('body', 'blue', 0.06, 1.7, 0.06, s * (doors.wide + 0.045), 1.45, -1.27)
    box('body', 'black', 0.05, 1.22, 0.04, s * 0.79, 2.09, 3.175, { turn: [-0.427, 0, 0] })
  }
  box('body', 'blue', 1.72, 0.06, 0.06, 0, doors.high + 0.045, -1.27)

  // The counter under the hatch, what stands on it, and a striped awning.
  box('body', 'chrome', 0.34, 0.045, 1.5, -1.17, 1.375, 1.3)
  for (const z of [0.72, 1.88]) box('body', 'steel', 0.24, 0.03, 0.03, -1.13, 1.28, z, { turn: [0, 0, 0.5] })
  for (const z of [0.78, 0.9, 1.02]) put('body', new ConeGeometry(0.048, 0.15, 10).translate(-1.2, 1.475, z), 'waffle')
  put('body', new CylinderGeometry(0.032, 0.036, 0.15, 10).translate(-1.22, 1.475, 1.72), 'red')
  put('body', new ConeGeometry(0.018, 0.07, 8).translate(-1.22, 1.585, 1.72), 'yellow')
  const cloth = Array.from({ length: 41 }, (_, i) => {
    const t = i / 40, z = lerp(0.48, 2.1, t), sag = 0.03 * sin(PI * t)
    return [[-1.04, 2.285, z], [-1.36, 2.2 - sag * 0.5, z], [-1.62, 2.06 - sag, z], [-1.64, 2.03 - sag, z], [-1.645, 1.955 - sag - 0.05 * abs(sin(PI * t * 9)), z]]
  })
  put('body', skin(cloth), 'white', stuff.cloth)
  for (const z of [0.5, 2.08]) put('body', new CylinderGeometry(0.012, 0.012, 0.66, 6).rotateZ(-1.12).translate(-1.34, 1.9, z), 'steel')
  box('body', 'red', 0.02, 0.9, 1.42, -wide - 0.002, 1.82, -0.31, { kind: stuff.paint })
  board('body', 'menu', 1.36, 0.835, -wide - 0.016, 1.82, -0.31, -PI / 2)
  board('body', 'title', 2.6, 0.6, wide + 0.012, 1.8, 0.72, PI / 2)

  // The board along the roof, with bulbs all the way around.
  box('body', 'blue', 0.07, 0.62, 2.36, -0.62, 3.1, 1.1)
  for (const s of [-1, 1]) board('body', 'title', 2.24, 0.516, -0.62 + s * 0.039, 3.1, 1.1, s * PI / 2)
  for (const z of [0.2, 2]) box('body', 'steel', 0.05, 0.16, 0.05, -0.62, 2.75, z)
  function bulb(y, z) {
    put('body', new IcosahedronGeometry(0.036, 1).translate(-0.676, y, z), '#ffd9a0', stuff.bulb, bulbs.length)
    put('body', new CylinderGeometry(0.022, 0.026, 0.03, 6).rotateZ(PI / 2).translate(-0.655, y, z), 'steel')
    bulbs.push({ at: new Vector3(-0.69, y, z) })
  }
  for (let i = 0; i <= 10; i++) bulb(3.385, -0.02 + 0.224 * i)
  bulb(3.1, 2.24)
  for (let i = 10; i >= 0; i--) bulb(2.815, -0.02 + 0.224 * i)
  bulb(3.1, -0.04)

  await pause()

  // The front is his face: headlamps for eyes, a red nose, and too many teeth.
  for (const s of [-1, 1]) lens(s * 0.565, 1.13, 4.35, 0.185, '#efe9d8', 1, 0.42, 'black')
  for (const s of [-1, 1]) lens(s * 0.905, 0.99, -1.262, 0.075, '#8e1512', -1)
  box('body', 'chrome', 1.9, 0.12, 0.09, 0, 0.44, 4.4, { bevel: 0.045 })
  for (const s of [-1, 1]) box('body', 'steel', 0.3, 0.17, 0.1, s * 0.84, 0.45, 4.38, { bevel: 0.05 })
  board('body', 'plate', 0.42, 0.17, 0, 0.455, 4.452, 0)
  // Where the grin runs. t goes from one end of it to the other.
  function grin(t, lift = 0, out = 0) {
    const x = 0.84 * sin((t - 0.5) * 2.36) / sin(1.18), q = abs(2 * t - 1)
    return [x, 0.72 + 0.27 * q ** 2.3 + lift * (1 - q ** 3), 4.385 + out - 0.3 * smoothstep(abs(x), 0.55, 0.9) ** 1.4]
  }
  const along = Array.from({ length: 25 }, (_, i) => i / 24)
  put('body', skin([-0.075, 0, 0.075].map(lift => along.map(t => grin(t, lift, -0.01)))), 'black')
  for (const s of [-1, 1]) for (let i = 0; i < 17; i++) {
    if (s < 0 && i === 11) continue // one has gone
    const t = 0.075 + 0.85 * (i + (s > 0 ? 0.2 : 0.6)) / 17, q = 1 - abs(2 * t - 1) ** 3
    const [x, y, z] = grin(t, s * 0.036, 0.004), [ax, ay] = grin(t - 0.01), [bx, by] = grin(t + 0.01)
    box('body', 'tooth', 0.077 * (0.72 + 0.28 * q), 0.066 * q + 0.012, 0.03, x, y, z, { bevel: 0.012, turn: [0, 0.5 * x, atan2(by - ay, bx - ax) + 0.12 * (random() - 0.5)] })
  }

  await pause()

  // The rounded things. First melted icing, over the edge of the roof.
  const carved = sculpt(tones), body = carved.joint('body', [0, 0, 0])
  function drip(x, z, y, long, r, [ox, oz]) {
    const lean = (random() - 0.5) * 0.03
    body.sweep('cream', [[x - ox * 0.05, y + 0.12, z - oz * 0.05, r * 0.8], [x, y + 0.03, z, r], [x + ox * 0.012, y - long * 0.55, z + oz * 0.012 + lean, r * 0.62],
      [x + ox * 0.012, y - long * 0.94, z + oz * 0.012 + lean, r * 0.84], [x + ox * 0.008, y - long - r * 0.5, z + oz * 0.008 + lean, 0]], 8)
  }
  for (const s of [-1, 1]) {
    for (let z = -1.12; z < 2.86; z += 0.135 + 0.05 * random()) {
      const over = s < 0 && z > 0.4 && z < 2.14 // the awning
      drip(s * (wide - 0.012), z, 2.5, over ? 0.05 + 0.07 * random() : 0.07 + 0.3 * random() ** 1.7, 0.042 + 0.018 * random(), [s, 0])
    }
    body.sweep('cream', [[s * 0.985, 2.53, -1.2, 0.05], [s, 2.545, 0.4, 0.052], [s, 2.545, 1.8, 0.052], [s * 0.99, 2.52, 2.9, 0.045]], 9)
  }
  for (let x = -0.86; x < 0.88; x += 0.13 + 0.05 * random()) {
    drip(x, -1.262, 2.5, 0.05 + 0.13 * random(), 0.04 + 0.016 * random(), [0, -1])
    if (abs(x) < 0.78) drip(x, 2.98, 2.58, 0.05 + 0.2 * random() ** 1.6, 0.038 + 0.016 * random(), [0, 1])
  }
  body.sweep('cream', [[-0.94, 2.53, -1.23, 0.045], [-0.3, 2.56, -1.25, 0.05], [0.3, 2.56, -1.25, 0.05], [0.94, 2.53, -1.23, 0.045]], 9)
  body.sweep('cream', [[-0.9, 2.55, 2.93, 0.045], [-0.3, 2.64, 2.95, 0.05], [0.3, 2.64, 2.95, 0.05], [0.9, 2.55, 2.93, 0.045]], 9)
  // A scoop dropped on the roof, with its cone on top like a clown's hat.
  const [sx, , sz] = build.scoop
  body.oval('cream', [sx, 2.76, sz], [0.47, 0.07, 0.44], 0.02, 0, 0, 16)
  body.oval('cream', build.scoop, [0.33, 0.3, 0.33], 0, 0, 0, 18)
  for (let i = 0; i < 9; i++) {
    const a = i * 0.7, r = 0.33 + 0.03 * sin(i * 2.3)
    body.sweep('cream', [[0.27, 2.98, 0.07], [r, 2.86, 0.06], [r + 0.06, 2.74, 0.045]].map(([far, y, thick]) => [sx + far * cos(a), y, sz + far * sin(a), thick]), 7)
  }
  body.sweep('waffle', [[sx + 0.02, 3.13, sz, 0.27], [sx + 0.05, 3.34, sz - 0.02, 0.185], [sx + 0.09, 3.56, sz - 0.05, 0.09], [sx + 0.12, 3.7, sz - 0.075, 0.012]], 14)
  body.sweep('waffle', [[sx + 0.012, 3.1, sz, 0.285], [sx + 0.022, 3.155, sz, 0.285]], 16)
  body.oval('red', [sx + 0.12, 3.72, sz - 0.08], [0.062, 0.062, 0.062])
  body.oval('red', build.nose, [0.145, 0.14, 0.12], 0, 0, 0, 20)
  for (const s of [-1, 1]) {
    body.sweep('lip', along.map(t => [...grin(t, s * 0.088, 0.006), 0.012 + 0.017 * (1 - abs(2 * t - 1) ** 3)]), 8)
    // Fenders, a pipe along the bottom between them, and a red line.
    for (const axle of axles) body.sweep('blue', Array.from({ length: 11 }, (_, i) => {
      const a = PI * (0.07 + 0.086 * i)
      return [s * (wide - 0.005), 0.36 + 0.5 * sin(a), axle + 0.5 * cos(a), 0.047]
    }), 8)
    body.sweep('blue', [[s * 0.995, 0.5, 0.5, 0.034], [s * 0.995, 0.5, 2.6, 0.034]], 8)
    body.sweep('blue', [[s * 0.985, 0.51, -1.2, 0.034], [s * 0.99, 0.5, -0.5, 0.034]], 8)
    body.sweep('red', [[s * 1.026, 1.27, -1.19, 0.017], [s * 1.034, 1.27, 1.2, 0.017], [s * 1.034, 1.27, 2.7, 0.017], [s * 1.03, 1.18, 3.4, 0.017], [s, 1.1, 3.95, 0.017]], 6)
  }
  // The horn the tune comes out of, a mirror, the wheel and the exhaust.
  const [hx, hy, hz] = build.horn
  body.sweep('steel', [[hx + 0.12, 2.72, hz - 0.2, 0.03], [hx + 0.1, hy, hz - 0.2, 0.03]], 7)
  body.sweep('chrome', [[hx + 0.13, hy, hz - 0.3, 0.05], [hx + 0.06, hy, hz - 0.13, 0.055], [hx, hy, hz, 0.1], [hx - 0.05, hy, hz + 0.09, 0.185]], 14)
  body.sweep('steel', [[-1, 1.95, 2.86, 0.014], [-1.3, 2, 2.98, 0.014], [-1.33, 1.86, 2.98, 0.012]], 6)
  body.oval('chrome', [-1.33, 1.75, 2.98], [0.095, 0.13, 0.022], 0, 0, 0.3)
  body.sweep('black', Array.from({ length: 13 }, (_, i) => {
    const a = i * PI / 6
    return [-0.52 + 0.19 * cos(a), 1.5 + 0.16 * sin(a), 2.86 - 0.11 * sin(a), 0.016]
  }), 6)
  body.sweep('steel', [[0.42, 0.4, 0.4, 0.035], [0.5, 0.38, -0.9, 0.035], [0.62, 0.36, -1.42, 0.038]], 8)
  await pause()
  put('body', carved.finish().body.flesh, 'white')
  await pause()

  // The step at the back.
  box('body', 'steel', 1.86, 0.07, 0.28, 0, 0.44, -1.4)
  for (let i = 0; i < 9; i++) box('body', 'chrome', 0.05, 0.012, 0.2, -0.76 + 0.19 * i, 0.48, -1.4, { bevel: 0.005 })

  // The doors, each hung on its outer side, with a round window and a bar.
  for (const [part, s] of [['doorL', 1], ['doorR', -1]]) {
    const x = s * (doors.wide / 2 + 0.006), tall = doors.high - doors.low, y = (doors.high + doors.low) / 2
    box(part, 'white', doors.wide - 0.012, tall, 0.045, x, y, doors.z, { bevel: 0.015 })
    board(part, part, doors.wide - 0.03, tall - 0.02, x, y, doors.z - 0.026, PI)
    put(part, new CylinderGeometry(0.17, 0.17, 0.02, 24).rotateX(PI / 2).translate(x, 1.96, doors.z - 0.022), '#10151c', stuff.gloss)
    put(part, turned([[0.165, 0], [0.205, 0], [0.205, 0.02], [0.185, 0.035], [0.165, 0.03]], 28).rotateX(-PI / 2).translate(x, 1.96, doors.z - 0.024), 'chrome')
    put(part, new CylinderGeometry(0.014, 0.014, 0.62, 8).translate(s * 0.07, 1.36, doors.z - 0.07), 'chrome')
    for (const at of [1.07, 1.65]) box(part, 'chrome', 0.03, 0.03, 0.06, s * 0.07, at, doors.z - 0.045, { bevel: 0.006 })
    for (const at of [0.85, 2.05]) box(part, 'steel', 0.07, 0.1, 0.05, s * (doors.wide + 0.005), at, doors.z - 0.02)
  }

  // The key that winds it up.
  const [kx, ky, kz] = build.key, winder = sculpt(tones), key = winder.joint('key', [0, 0, 0])
  key.sweep('brass', [[kx, ky - 0.06, kz, 0.05], [kx, ky + 0.3, kz, 0.045]], 10)
  key.oval('brass', [kx, ky + 0.02, kz], [0.11, 0.05, 0.11])
  key.oval('brass', [kx, ky + 0.36, kz], [0.1, 0.1, 0.055])
  for (const s of [-1, 1]) key.sweep('brass', Array.from({ length: 17 }, (_, i) => {
    const a = -PI + i / 16 * 2 * PI * 0.97
    return [kx + s * (0.27 + 0.2 * cos(a)), ky + 0.44 + 0.21 * sin(a), kz, 0.043]
  }), 8)
  put('key', winder.finish().key.flesh, 'brass')

  // One wheel, with its outer side to -X.
  put('wheel', turned([[0.2, -0.085], [0.3, -0.1], [0.345, -0.082], [0.36, -0.05], [0.36, 0.05], [0.345, 0.082], [0.3, 0.1], [0.2, 0.085]], 30).rotateZ(PI / 2), 'tire', stuff.rubber)
  const cap = new SphereGeometry(0.215, 24, 6, 0, 2 * PI, 0, PI / 2), { uv, position } = cap.attributes
  for (let i = 0; i < uv.count; i++) uv.setXY(i, position.getX(i) / 0.43 + 0.5, position.getZ(i) / 0.43 + 0.5)
  put('wheel', cap.scale(1, 0.24, 1).rotateZ(PI / 2).translate(-0.07, 0, 0), 'white', stuff.swirl)

  await pause()
  const parts = Object.fromEntries(Object.entries(made).map(([name, pieces]) => [name, mergeGeometries(pieces)]))
  return { parts, pivots, lamps, bulbs, hull }
}
