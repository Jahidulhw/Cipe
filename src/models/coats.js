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
// Neighbours overlap a little at the edges, so each coat hangs slightly in
// front of the one to its left (in door coordinates) and the coat behind
// flattens where the next one lies over it.
function garment(wall, coat) {
  const { x, hook, z, width, depth, length, m, style, lean, under, over } = coat
  const root = group(wall, x, 1.893, 0)
  root.rotation.z = lean
  const quilted = style !== 'shirt'
  const W = width / 2
  // Under a hook the collar is pinched. Shoulders round out over the first
  // 12 cm, then the body flares slightly towards the hem.
  const half = t => W * (0.22 + 0.78*Math.sqrt(MathUtils.smoothstep(t, 0, 0.12))) * (1 + 0.07*t/length)
  const bulk = t => depth * (0.4 + 0.6*MathUtils.smoothstep(t, 0, 0.14)) * (1 - 0.3*t/length)
  const centre = t => hook + (z - hook) * MathUtils.smoothstep(t, 0, 0.16)
  function surface(a, t) {
    const c = Math.cos(a), s = Math.sin(a)
    const quilt = quilted ? 1 + 0.07*Math.abs(Math.sin(t*Math.PI*(length/0.095)))**0.35 : 1
    const fold = 0.006*Math.sin(a*5 + t*9) * MathUtils.smoothstep(t, 0.2, length)
    const px = half(t) * c * (1 + 0.03*Math.sin(t*7 + a))
    // Ease the front off the edge that disappears under the next coat.
    const side = c < 0 ? under[0] : under[1]
    const tuck = side ? 1 - 0.85*MathUtils.smoothstep(Math.abs(c), 0.25, 0.95) : 1
    const pz = s > 0 ? s * bulk(t) * quilt * tuck : s * bulk(t) * 0.45
    return [px, -t - 0.03*c*c*MathUtils.smoothstep(t, 0, 0.12), centre(t) + pz + fold]
  }
  sheet(root, m, 56, 96, (u, v) => surface(u * Math.PI * 2, 0.004 + v * length))
  // Close the hem so it reads as a solid coat from below.
  oval(root, m, 0, -length, centre(length), 2*half(length)*0.98, 0.018, 2*bulk(length)*0.72, 24)

  for (const sideSign of [-1, 1]) {
    // Sleeves on an edge that tucks under a neighbour ride further in and
    // back. Outside sleeves hang down the side of the coat.
    const hidden = sideSign < 0 ? under[0] : under[1]
    const inset = hidden ? 0.085 : 0.042
    const radius = (quilted ? 0.05 : 0.043) * (hidden ? 0.8 : 1)
    const drop = 0.6 * length
    const arm = t => [
      sideSign * (W - inset - 0.012*Math.sin(Math.PI*t)),
      -0.135 - (drop - 0.065)*t,
      z + depth * (hidden ? 0 : 0.25 + 0.15*t),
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
    oval(root, m, cx, -0.145, z + depth*(hidden ? 0 : 0.1), radius*2.1, radius*1.5, radius*(hidden ? 1.6 : 2), 14)
  }

  // Hood bunched up over the hook.
  if (style !== 'puffer') {
    oval(root, m, 0, -0.06, centre(0.06) + 0.012, 0.19, 0.17, 0.11, 20)
  } else {
    // Stand collar on the short puffer.
    oval(root, m, 0, -0.035, centre(0.035), 0.15, 0.07, 0.085, 18)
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
  if (over) {
    // Hanging loop running back from the collar to the hook.
    wire(root, m, 0.007, [[0, 0.012, hook - 0.01], [0, 0.024, hook - 0.03],
      [0, 0.005, hook - 0.04], [0, -0.02, centre(0.02) - 0.01]], 12)
  }
}

export function addCoats(scene) {
  const doorFace=group(scene,-room.width/2,0,door.z)
  doorFace.rotation.y=Math.PI/2
  block(doorFace,brass,0,1.904,0.049,0.702,0.024,0.02,0.004)
  for(const x of [-0.26,-0.083,0.083,0.26]) {
    wire(doorFace,brass,0.006,[[x,1.916,0.051],[x,1.882,0.079],[x,1.875,0.113],[x,1.919,0.136]],12)
    oval(doorFace,brass,x,1.921,0.137,0.022,0.022,0.022)
  }
  contact(doorFace,0.036,1.319,0.026,0.618,1.076,0.4,true)
  // From the hinge side: patterned hoodie at the back, then the blue puffer,
  // with the long black puffer hanging in front of both.
  const coats = [
    { x: -0.26, hook: 0.083, z: 0.07, width: 0.3, depth: 0.065, length: 0.944,
      m: fabric('#ffffff', printed(512, 512, check)), style: 'shirt', lean: 0.015 },
    { x: 0.011, hook: 0.112, z: 0.127, width: 0.31, depth: 0.085, length: 0.887,
      m: fabric('#236485'), style: 'puffer', lean: 0.009 },
    { x: 0.259, hook: 0.136, z: 0.194, width: 0.3, depth: 0.072, length: 1.203,
      m: fabric('#242532'), style: 'long', lean: -0.006 },
  ]
  coats.forEach((coat, i) => {
    // A coat whose edge lies under its neighbour flattens on that side.
    coat.under = [false, i < coats.length - 1]
    coat.over = true
    garment(doorFace, coat)
  })
}
