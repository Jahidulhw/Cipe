import { MathUtils } from 'three'
import { door, room } from '../config.js'
import { block, brass, fabric, group, oval, printed, sheet, wire } from './kit.js'
import { contact, woven } from './finishes.js'

function check(ctx,w,h) {
  ctx.fillStyle='#a44242'
  ctx.fillRect(0,0,w,h)
  for (let i=0;i<2;i++) {
    for(let x=0;x<w;x+=128) {
      ctx.fillStyle='#211e3388'
      ctx.fillRect(x,0,56,h)
      ctx.fillStyle='#fff7e4ce'
      ctx.fillRect(x+61,0,15,h)
      ctx.fillStyle='#463849'
      ctx.fillRect(x+82,0,6,h)
      ctx.fillRect(x+94,0,5,h)
    }
    ctx.translate(w,0)
    ctx.rotate(Math.PI/2)
  }
  woven(ctx,w,h,832)
}

// Door-face coordinates: X runs across the door and Z comes out into the
// room from the wall plane. Each coat is a rounded body with shoulders that
// spread out from its hook, and two sleeves hanging down its sides.
// The pile hangs in depth tiers. Coats in the back tiers are pressed flat
// against the door, and coats in the same tier sit side by side.
function garment(wall, coat) {
  const { x, hook, z, width, depth, length, m, style, lean, hide, tier, seed = 0, slant = 0 } = coat
  const root = group(wall, x, 1.893, 0)
  root.name = 'coat'
  root.userData.tier = tier
  root.rotation.z = lean
  const quilted = style !== 'shirt'
  const W = width / 2
  // Bunched on the hook, the collar is only a little narrower than the
  // shoulders, which round out over the first 10 cm. The body flares
  // slightly towards the hem.
  const half = t => W * (0.45 + 0.55*Math.sqrt(MathUtils.smoothstep(t, 0, 0.1))) * (1 + 0.07*t/length)
  const bulk = t => depth * (0.4 + 0.6*MathUtils.smoothstep(t, 0, 0.14)) * (1 - 0.3*t/length)
  const centre = t => hook + (z - hook) * MathUtils.smoothstep(t, 0, 0.16)
  function surface(a, t) {
    const c = Math.cos(a), s = Math.sin(a)
    const quilt = quilted ? 1 + 0.07*Math.abs(Math.sin(t*Math.PI*(length/0.095)))**0.35 : 1
    // Each coat hangs a little differently: its own folds, an uneven
    // flare, and a hem that slants to one side.
    const low = MathUtils.smoothstep(t, 0.2, length)
    const fold = (0.006*Math.sin(a*5 + t*9 + seed) + 0.006*Math.sin(a*3 - t*5 + 2*seed)) * low
    const px = half(t) * c * (1 + 0.03*Math.sin(t*7 + a) + 0.07*Math.sin(2*a + 3*t + seed)*low)
    const pz = s > 0 ? s * bulk(t) * quilt : s * bulk(t) * 0.45
    const hem = slant * c * (t / length) ** 4 + 0.02 * Math.sin(3*a + seed) * (t / length) ** 6
    return [px, -t - 0.03*c*c*MathUtils.smoothstep(t, 0, 0.12) + hem, centre(t) + pz + fold]
  }
  sheet(root, m, 56, 96, (u, v) => surface(u * Math.PI * 2, 0.004 + v * length))
  // Close the hem so it reads as a solid coat from below.
  oval(root, m, 0, -length, centre(length), 2*half(length)*0.98, 0.018, 2*bulk(length)*0.72, 24)

  for (const sideSign of [-1, 1]) {
    // Sleeves on a side covered by other coats ride inside the body.
    // Outside sleeves hang down the side of the coat.
    const hidden = sideSign < 0 ? hide[0] : hide[1]
    const inset = hidden ? 0.085 : 0.042
    const full = quilted ? 0.05 : 0.043
    // A covered sleeve stays inside its own body and off the door.
    const radius = hidden ? Math.min(0.8*full, z - door.thickness/2 - 0.006, 0.9*depth) : full
    const drop = 0.6 * length
    const arm = t => [
      sideSign * (W - inset - 0.012*Math.sin(Math.PI*t)),
      -0.135 - (drop - 0.065)*t,
      hidden ? z : Math.max(z + depth*(0.25 + 0.15*t), door.thickness/2 + 0.008 + radius),
    ]
    sheet(root, m, 20, 48, (u, v) => {
      const a = u * Math.PI * 2
      const t = v
      const [cx, cy, cz] = arm(t)
      const seam = quilted ? 0.08*Math.abs(Math.sin(t*drop/0.075*Math.PI))**0.4 : 0
      const r = radius * (1 - 0.22*t) * (1 + seam) * (0.55 + 0.45*Math.sqrt(Math.min(1, 8*t)))
      return [cx + r*Math.cos(a), cy, cz + r*Math.sin(a)]
    })
    const [cx, cy, cz] = arm(1)
    oval(root, m, cx, cy - 0.012, cz, radius*1.5, 0.05, radius*1.5, 14)
    // Round the joint where the sleeve meets the shoulder line.
    oval(root, m, cx, -0.145, arm(0)[2], radius*2.1, radius*1.5, radius*(hidden ? 1.3 : 2), 14)
  }

  const front = t => surface(Math.PI / 2, t)
  if (style === 'shirt') {
    for (let i = 0; i < 7; i++) {
      const [px, py, pz] = front(0.15 + i * 0.112)
      oval(root, '#f9eac9', px, py, pz + 0.002, 0.014, 0.014, 0.005, 8)
    }
  } else {
    wire(root, '#334651', 0.005, Array.from({ length: 41 }, (_, i) => {
      const [px, py, pz] = front(0.1 + (length - 0.12) * i / 40)
      return [px, py, pz + 0.004]
    }), 80)
  }
}

export function addCoats(scene) {
  const doorFace=group(scene,-room.width/2,0,door.z)
  doorFace.rotation.y=Math.PI/2
  block(doorFace,brass,0,1.904,0.049,0.8,0.024,0.02,0.004)
  for(const x of [-0.3,-0.1,0.1,0.3]) {
    wire(doorFace,brass,0.006,[[x,1.916,0.051],[x,1.882,0.079],[x,1.875,0.113],[x,1.919,0.136]],12)
    oval(doorFace,brass,x,1.921,0.137,0.022,0.022,0.022)
  }
  contact(doorFace,0,1.42,0.026,0.86,1.0,0.4,true)
  // A bulky pile over nearly the whole door. Flattened jackets at the back,
  // a black puffer in the middle, and the bright blue and black puffers in
  // front. The patterned hoodie hangs at the back on the hinge side, its
  // outside sleeve showing. Hems end at uneven heights above the bottom panels.
  const back = { tier: 0, z: 0.055, hook: 0.07, depth: 0.03 }
  const middle = { tier: 1, z: 0.12, hook: 0.1, depth: 0.05 }
  const front = { tier: 2, z: 0.215, hook: 0.145, depth: 0.06 }
  const black = fabric('#1d1e26')
  const coats = [
    { ...back, x: -0.3, width: 0.27, length: 0.93, lean: 0, hide: [false, true],
      m: fabric('#ffffff', printed(512, 512, check)), style: 'shirt' },
    { ...back, x: 0, width: 0.27, length: 0.96, lean: 0, hide: [true, true], m: fabric('#262630'), style: 'shirt' },
    { ...back, x: 0.3, width: 0.26, length: 0.88, lean: 0, hide: [true, true], m: black, style: 'shirt' },
    { ...middle, x: 0.17, width: 0.3, length: 0.93, lean: 0.012, hide: [true, true], m: black, style: 'puffer' },
    { ...front, x: -0.14, width: 0.34, length: 0.8, lean: 0.015, hide: [false, false], m: fabric('#1f8ad8'), style: 'puffer' },
    { ...front, x: 0.26, width: 0.35, length: 0.94, lean: -0.01, hide: [false, false], m: fabric('#22232b'), style: 'puffer' },
  ]
  coats.forEach((coat, i) => garment(doorFace, { ...coat, seed: i * 1.7, slant: [0.03, -0.04, 0.05, -0.03, 0.06, -0.05][i] }))
}
