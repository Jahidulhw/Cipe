import { sculpt } from '../world/creatures/sculpt.js'

const { cos, sin, PI } = Math

// What each part is made of, for the paint shader, and how soon blood gets on
// it: [material, 0 to 1].
export const stuff = { plain: 0, face: 1, stripes: 2, cloth: 3, glove: 4, leather: 5, tooth: 6, metal: 7, dark: 8, hair: 9 }
const skin = {
  color: '#ffffff',
  white: '#e2dccb', lip: '#4d0c12', tooth: '#d3c08c', pit: '#030203', nose: '#33587f',
  yellow: '#b98f26', blue: '#2b4b73', stripe: '#ffffff', sleeveL: '#b98f26', sleeveR: '#2b4b73', upperL: '#b98f26', upperR: '#2b4b73',
  cuff: '#bfb69f', puff: '#bfb69f', glove: '#cfc8b6', shoe: '#5b3a1b', toe: '#2b4b73', sole: '#1b1410',
  brass: '#96722c', hair: '#15161f', eye: '#fff3d0',
  tags: {
    white: [stuff.face, 0.24], lip: [stuff.tooth, 1], tooth: [stuff.tooth, 0.92], pit: [stuff.dark, 0], nose: [stuff.leather, 0.4],
    yellow: [stuff.cloth, 0.4], blue: [stuff.cloth, 0.36], stripe: [stuff.stripes, 0.26], sleeveL: [stuff.cloth, 0.86], sleeveR: [stuff.cloth, 0.86],
    cuff: [stuff.glove, 0.96], puff: [stuff.glove, 0.3], upperL: [stuff.cloth, 0.86], upperR: [stuff.cloth, 0.86], glove: [stuff.glove, 1], shoe: [stuff.leather, 0.5], toe: [stuff.leather, 0.5], sole: [stuff.leather, 0.3],
    brass: [stuff.metal, 0.1], hair: [stuff.hair, 0.12], eye: [stuff.plain, 0],
  },
}

// A wind-up clown, standing with his arms down and facing +Z. The same few
// lengths make him very tall and thin, small, or stout.
export function sculptClown(p) {
  const { joint, finish } = sculpt(skin)
  const hip = p.leg, shoulder = hip + p.torso, collar = shoulder + 0.03, g = p.girth, l = p.limb
  const k = p.torso / 0.8 // the length of things along his body

  // The jacket, tight at the waist, on narrow sloping shoulders.
  const chest = joint('chest', [0, hip, 0])
  const y = t => hip + p.torso * t
  const w = p.shoulder, b = p.belly
  chest.loft('yellow', [
    [y(-0.13), 0.122 * g + b * 0.5, 0.104 * g + b * 0.5, -0.01 + b * 0.2], [y(-0.02), 0.132 * g + b * 0.8, 0.11 * g + b * 0.85, -0.005 + b * 0.35], [y(0.2), 0.106 * g + b, 0.091 * g + b * 1.1, 0.004 + b * 0.45],
    [y(0.42), 0.117 * g + b * 0.8, 0.097 * g + b * 0.8, 0.006 + b * 0.3], [y(0.66), 0.148 * g, 0.112 * g + b * 0.2, 0.002], [y(0.86), Math.max(0.94 * w, 0.14 * g), 0.108 * g, -0.012],
    [y(0.96), 0.8 * w, 0.084 * g, -0.012], [y(1.03), 0.05 + 0.014 * g, 0.05 + 0.01 * g, 0],
  ], 22)
  // Blue lapels, a row of loose buttons and a patch over the heart.
  for (const s of [-1, 1]) {
    chest.sweep('blue', [[s * 0.03 * g, y(0.36), 0.1 * g + b * 1.1, 0], [s * 0.055 * g, y(0.52), 0.104 * g + b * 0.6, 0.022 * g], [s * 0.088 * g, y(0.74), 0.102 * g, 0.03 * g],
      [s * 0.092 * g, y(0.9), 0.07 * g, 0.022 * g], [s * 0.06 * g, y(1.0), 0.035 * g, 0]], 8)
    // Coat tails, hanging down behind.
    chest.sweep('yellow', [[s * 0.055 * g, y(0.06), -0.085 * g, 0.03 * g], [s * 0.075 * g, y(-0.2), -0.115 * g, 0.045 * g], [s * 0.082 * g, y(-0.46), -0.125 * g, 0.036 * g],
      [s * 0.078 * g, y(-0.72), -0.115 * g, 0]], 10)
  }
  for (const [i, t] of [0.16, 0.31, 0.46].entries()) chest.oval('blue', [0.004 * (i - 1), y(t), (0.1 + 0.004 * i) * g + b * (1.5 - 0.3 * i)], [0.024, 0.024, 0.012], 0.3 * i)
  chest.oval('blue', [-0.074 * g, y(0.62), 0.094 * g + b * 0.25], [0.03 * Math.sqrt(g), 0.036 * Math.sqrt(g), 0.012], 0.2, 0, -0.55)
  // A bow tie that has given up, on a stiff torn collar.
  for (const s of [-1, 1]) {
    chest.oval('blue', [s * 0.068, collar - 0.035, 0.085 + 0.035 * g], [0.062, 0.034, 0.02], s * -0.42)
    for (let i = 0; i < 4; i++) {
      const a = (0.35 + i * 0.75) * s, r = 0.062 + 0.012 * g
      chest.sweep('cuff', [[r * sin(a), collar - 0.02, r * cos(a), 0.03], [1.25 * r * sin(a), collar + 0.04, 1.25 * r * cos(a), 0.022], [1.62 * r * sin(a * 1.03), collar + 0.085 - 0.02 * (i % 2), 1.62 * r * cos(a * 1.03), 0]], 7)
    }
  }
  chest.oval('yellow', [0, collar - 0.03, 0.1 + 0.035 * g], [0.022, 0.024, 0.018])

  // The key in his back, still turning.
  const back = -0.1 * g, ky = y(0.6), size = p.key
  const key = joint('key', [0, ky, back], 'chest')
  key.sweep('brass', [[0, ky, back + 0.03, 0.014 * size], [0, ky, back - 0.15 * size, 0.014 * size]], 8)
  for (const s of [-1, 1]) {
    const loop = []
    for (let i = 0; i <= 10; i++) {
      const a = -PI / 2 + (i / 10) * 2 * PI * 0.94
      loop.push([s * (0.075 + 0.055 * sin(a)) * size, ky + 0.058 * cos(a) * size, back - 0.17 * size, 0.0125 * size])
    }
    key.sweep('brass', loop, 7)
  }
  key.oval('brass', [0, ky, back - 0.165 * size], [0.028 * size, 0.028 * size, 0.02 * size])

  // Head: a long egg of white paint with a grin that runs up to his ears.
  const h = p.head, base = shoulder + p.neck, hy = base + 0.2 * h
  const head = joint('head', [0, shoulder + p.neck * 0.35, 0.005], 'chest')
  head.sweep('white', [[0, shoulder - 0.06, -0.008, 0.05 + 0.01 * g], [0, shoulder + p.neck * 0.5, 0, 0.043 + 0.006 * g], [0, base + 0.06 * h, 0.012, 0.05 * h]], 12)
  const at = (x, up, out) => [x * h, hy + up * h, out * h]
  const o = (tone, x, up, out, a, b, c, ...turn) => head.oval(tone, at(x, up, out), [a * h, b * h, c * h], ...turn)
  head.loft('white', [
    [hy - 0.225 * h, 0.03 * h, 0.032 * h, 0.07 * h], [hy - 0.2 * h, 0.064 * h, 0.066 * h, 0.06 * h], [hy - 0.14 * h, 0.1 * h, 0.11 * h, 0.036 * h], [hy - 0.06 * h, 0.128 * h, 0.142 * h, 0.018 * h],
    [hy + 0.03 * h, 0.14 * h, 0.152 * h, 0.006 * h], [hy + 0.11 * h, 0.137 * h, 0.15 * h, -0.004 * h], [hy + 0.18 * h, 0.112 * h, 0.124 * h, -0.012 * h], [hy + 0.225 * h, 0.064 * h, 0.07 * h, -0.016 * h],
    [hy + 0.24 * h, 0.012 * h, 0.012 * h, -0.016 * h],
  ], 26)
  for (const s of [-1, 1]) {
    o('white', s * 0.08, -0.02, 0.083, 0.056, 0.04, 0.054, s * 0.5, 0, 0, 16) // cheekbones, pushed up by the grin
    o('white', s * 0.14, 0.0, -0.005, 0.02, 0.04, 0.028, s * -0.25) // ears
    o('pit', s * 0.057, 0.05, 0.123, 0.037, 0.051, 0.026, s * -0.22, -0.05, s * 0.36, 22)
    o('eye', s * 0.053, 0.041, 0.1475, 0.0062, 0.0062, 0.004)
    // Brows drawn far too high, one of them crooked.
    head.sweep('hair', [at(s * 0.022, 0.127, 0.139), at(s * 0.056, s > 0 ? 0.156 : 0.141, 0.126), at(s * 0.094, s > 0 ? 0.134 : 0.127, 0.103)].map((q, i) => [...q, (i === 1 ? 0.0052 : 0.002) * h]), 6)
    // Thin wet hair, down past his ears.
    for (let i = 0; i < 7; i++) {
      const a = s * (1.42 + i * 0.24), long = 0.2 + 0.055 * ((i * 7) % 3), r = 0.137
      const node = (q, up, rad) => [q * r * sin(a) * h, hy + up * h, (q * r * cos(a) - 0.012) * h, rad * h]
      head.sweep('hair', [node(0.72, 0.165, 0), node(0.98, 0.1, 0.011), node(1.05, 0, 0.009), node(1.02, -0.08, 0.007), node(1 + 0.02 * (i % 3), -long, 0)], 6)
    }
  }
  o('nose', 0, 0.0, 0.172, 0.027, 0.027, 0.026, 0, 0, 0, 18)
  // The grin. t runs from one ear to the other.
  const grin = (t, lift = 0, out = 0) => {
    const a = (t - 0.5) * 2.36, x = 0.124 * sin(a) * 1.02
    const up = -0.128 + 0.104 * Math.abs(2 * t - 1) ** 2.2 + lift * (1 - Math.abs(2 * t - 1) ** 3)
    return at(x, up, 0.016 + 0.132 * cos(a * 0.93) + out)
  }
  const along = (n, f) => Array.from({ length: n }, (_, i) => f(i / (n - 1)))
  const swell = t => 1 - Math.abs(2 * t - 1) ** 3
  head.sweep('pit', along(15, t => [...grin(t, 0, -0.004), (0.005 + 0.023 * swell(t)) * h]), 10)
  for (const s of [-1, 1]) head.sweep('lip', along(17, t => [...grin(t, s * 0.028, 0.002), (0.003 + 0.0062 * swell(t)) * h]), 8)
  for (const s of [-1, 1]) {
    // Long flat teeth, meeting in the middle, and too many of them.
    const n = 21
    for (let i = 0; i < n; i++) {
      const t = 0.07 + 0.86 * (i + (s > 0 ? 0.1 : 0.5)) / n, tall = 0.0118 * swell(t) * (1 + 0.12 * sin(i * 4.3)) + 0.002
      const [tx, ty, tz] = grin(t, s * 0.0165, 0.0125 + 0.0012 * sin(i * 5)), r = 0.0066 * h * (0.55 + 0.45 * swell(t)) * (1 + 0.1 * sin(i * 3)), lean = 0.1 * sin(i * 7) * tall
      head.sweep('tooth', [[tx, ty + s * tall * h, tz, r * 0.9], [tx + lean * 0.4 * h, ty - s * tall * 0.2 * h, tz + 0.001 * h, r], [tx + lean * h, ty - s * tall * 0.98 * h, tz, r * 0.82], [tx + lean * h, ty - s * tall * 1.08 * h, tz, 0]], 7)
    }
  }
  // A paper hat, pinned on crooked.
  const hat = p.hat * h, tip = [0.075 * hat, hy + 0.225 * h + 0.2 * hat, -0.045 * hat]
  head.sweep('stripe', [[0.022 * h, hy + 0.19 * h, -0.012 * h, 0.079 * hat], [0.04 * h, hy + 0.225 * h + 0.07 * hat, -0.024 * h, 0.05 * hat], [...tip, 0.004]], 14)
  head.oval('puff', tip, [0.024 * hat, 0.024 * hat, 0.024 * hat])

  for (const s of [-1, 1]) {
    const sleeve = s < 0 ? 'sleeveR' : 'sleeveL', cloth = s < 0 ? 'upperR' : 'upperL'
    // Arms that reach past his knees.
    const x = s * (p.shoulder + 0.012), top = shoulder - 0.055 * k, upper = p.arm * 0.5, lower = p.arm * 0.5
    const elbow = [x + s * 0.03 * g, top - upper, -0.012], wrist = [x + s * 0.038 * g, top - upper - lower, 0.012]
    const arm = joint('arm' + s, [x, top, -0.01], 'chest')
    arm.sweep(cloth, [[x - s * 0.05 * l, top + 0.03 * l, -0.01, 0.028 * l], [x - s * 0.012 * l, top + 0.012 * l, -0.01, 0.055 * l], [x + s * 0.01, top - 0.05 * l, -0.01, 0.057 * l], [x + s * 0.018, top - upper * 0.42, -0.012, 0.046 * l], [...elbow, 0.041 * l]], 12)
    arm.oval(cloth, [x + s * 0.004, top - 0.006 * l, -0.01], [0.066 * l, 0.074 * l, 0.07 * l], s * 0.35, 0, 0, 16)
    const fore = joint('fore' + s, elbow, 'arm' + s)
    fore.sweep(sleeve, [[elbow[0], elbow[1] + 0.03, elbow[2], 0.036 * l], [elbow[0], elbow[1] - 0.02, elbow[2], 0.044 * l], [elbow[0] + s * 0.004, elbow[1] - lower * 0.5, 0, 0.037 * l], [wrist[0], wrist[1] + 0.03, wrist[2], 0.048 * l]], 12)
    // A torn frill at each wrist.
    for (let i = 0; i < 7; i++) {
      const a = i * 2 * PI / 7, r = 0.045 * l
      fore.sweep('cuff', [[wrist[0] + 0.7 * r * cos(a), wrist[1] + 0.05, wrist[2] + 0.7 * r * sin(a), 0.016 * l], [wrist[0] + 1.25 * r * cos(a), wrist[1] + 0.012, wrist[2] + 1.25 * r * sin(a), 0.019 * l],
        [wrist[0] + 1.62 * r * cos(a), wrist[1] - 0.022 - 0.008 * (i % 2), wrist[2] + 1.62 * r * sin(a), 0]], 6)
    }
    // Gloves with fingers a joint too long.
    const q = p.hand, [hx, hyy, hz] = wrist
    const hand = joint('hand' + s, wrist, 'fore' + s)
    hand.sweep('glove', [[hx, hyy + 0.03, hz, 0.026 * l], [hx, hyy - 0.03 * q, hz + 0.004, 0.027 * q]], 10)
    hand.oval('glove', [hx, hyy - 0.07 * q, hz + 0.006], [0.021 * q, 0.052 * q, 0.042 * q])
    hand.sweep('glove', [[hx, hyy - 0.045 * q, hz + 0.03 * q, 0.017 * q], [hx - s * 0.012 * q, hyy - 0.085 * q, hz + 0.066 * q, 0.0135 * q], [hx - s * 0.02 * q, hyy - 0.132 * q, hz + 0.074 * q, 0.0105 * q], [hx - s * 0.022 * q, hyy - 0.15 * q, hz + 0.072 * q, 0]], 8)
    const fingers = joint('fingers' + s, [hx, hyy - 0.112 * q, hz + 0.004], 'hand' + s)
    for (let i = 0; i < 4; i++) {
      const fz = hz + (0.036 - 0.0235 * i) * q, long = (0.185 + 0.022 * sin(1 + i * 1.4)) * q, spread = (1.5 - i) * 0.008 * q
      fingers.sweep('glove', [[hx, hyy - 0.1 * q, fz, 0.0125 * q], [hx - s * 0.002, hyy - 0.112 * q - long * 0.36, fz + spread * 0.5, 0.0118 * q], [hx - s * 0.012 * q, hyy - 0.112 * q - long * 0.7, fz + spread, 0.0098 * q],
        [hx - s * 0.03 * q, hyy - 0.112 * q - long, fz + spread * 1.2, 0]], 8)
    }

    // Legs like stilts, in striped trousers, and shoes made for someone else.
    const lx = s * (0.062 * g + 0.012), knee = p.leg * 0.53, ankle = 0.105 * p.foot, f = p.foot
    const leg = joint('leg' + s, [lx, hip, 0])
    leg.sweep('stripe', [[lx, hip + 0.05 * k, -0.004, 0.066 * l], [lx + s * 0.006, hip - 0.1 * k, 0, 0.074 * l], [lx + s * 0.008, (hip + knee) / 2, 0.004, 0.056 * l], [lx + s * 0.004, knee, 0.006, 0.047 * l]], 14)
    const shin = joint('shin' + s, [lx + s * 0.004, knee, 0.006], 'leg' + s)
    const hem = ankle + 0.1 * p.leg
    shin.oval('stripe', [lx + s * 0.004, knee, 0.012], [0.05 * l, 0.056 * l, 0.054 * l])
    shin.sweep('stripe', [[lx + s * 0.004, knee, 0.006, 0.048 * l], [lx + s * 0.004, (knee + hem) / 2, 0, 0.045 * l], [lx + s * 0.004, hem + 0.02, 0, 0.06 * l], [lx + s * 0.004, hem - 0.02, 0, 0.066 * l]], 14)
    shin.sweep('blue', [[lx + s * 0.004, hem + 0.02, 0, 0.034 * l], [lx + s * 0.004, ankle * 0.8, -0.002, 0.032 * l]], 10)
    const foot = joint('foot' + s, [lx + s * 0.004, ankle, 0], 'shin' + s)
    const fx = lx + s * 0.012, toe = s * 0.05 * f // turned out
    foot.sweep('shoe', [[fx, ankle + 0.03 * f, -0.02 * f, 0.044 * f], [fx, 0.074 * f, 0, 0.062 * f], [fx + toe * 0.3, 0.06 * f, 0.1 * f, 0.056 * f], [fx + toe * 0.7, 0.062 * f, 0.21 * f, 0.057 * f]], 14)
    foot.oval('shoe', [fx, 0.058 * f, -0.028 * f], [0.052 * f, 0.056 * f, 0.062 * f])
    foot.oval('toe', [fx + toe, 0.071 * f, 0.29 * f], [0.082 * f, 0.069 * f, 0.1 * f], 0, 0, s * 0.18)
    foot.sweep('sole', [[fx, 0.012 * f, -0.08 * f, 0.02 * f], [fx, 0.0125 * f, 0.02 * f, 0.044 * f], [fx + toe * 0.7, 0.0125 * f, 0.2 * f, 0.044 * f], [fx + toe, 0.0125 * f, 0.34 * f, 0.05 * f]], 8)
    foot.sweep('cuff', [[fx - 0.05 * f, 0.118 * f, 0.07 * f, 0], [fx, 0.112 * f, 0.075 * f, 0.009 * f], [fx + 0.05 * f, 0.125 * f, 0.08 * f, 0]], 6)
  }
  return { parts: finish(), knee: p.leg * 0.53, ankle: 0.105 * p.foot, hip, shoulder, eyes: hy + 0.045 * h, height: hy + 0.24 * h, upper: p.arm * 0.5, lower: p.arm * 0.5, scale: h, sleeve: [shoulder - 0.055 * k - p.arm, shoulder - 0.055 * k] }
}
