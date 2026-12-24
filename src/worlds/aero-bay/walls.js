import { bay } from '../../config.js'
import { elevation } from './terrain.js'

const { abs, atan2, cos, hypot, max, min, sin, sqrt } = Math

// What blood can land on, as it is drawn: the glass of the hall, the painted
// wall, the domes, the cottage, tree trunks and masts. Returns a function
// that finds where a ray first meets one within limit: how far, the point,
// the way it faces, and bend, one over the radius it curves with. Bend is
// under zero on the inside of a curve.
export function createWalls({ boxes, trees }) {
  const { plaza, mural, cottage, domes, turbines } = bay
  const flat = boxes.filter(({ kind }) => kind === 'pane' || kind === 'door')
  // Upright posts that get thinner towards the top.
  const posts = [
    ...trees.map(({ x, y, z, s }) => ({ x, z, low: y - 0.44 * s, tall: 4.52 * s, wide: 0.31 * s, thin: 0.205 * s })),
    ...turbines.map(([x, z, h]) => ({ x, z, low: elevation(x, z), tall: h, wide: 0.7, thin: 0.29 })),
  ]
  const balls = [
    ...domes.map(([x, z, r]) => ({ x, y: elevation(x, z) + 1, z, r })),
    { x: cottage.x, y: elevation(cottage.x, cottage.z) + 0.2, z: cottage.z, r: cottage.radius },
  ]
  // How far along the ray to an upright cylinder, near side or far, or null.
  function round(o, d, x, z, r, far = false) {
    const ox = o.x - x, oz = o.z - z, a = d.x * d.x + d.z * d.z
    if (a < 1e-9) return null
    const b = ox * d.x + oz * d.z, under = b * b - a * (ox * ox + oz * oz - r * r)
    if (under < 0) return null
    const t = (-b + (far ? 1 : -1) * sqrt(under)) / a
    return t > 0 ? t : null
  }

  return function wall(o, d, limit) {
    let best = null
    const take = (t, nx, ny, nz, bend = 0) => {
      if (t === null || t <= 0 || t > (best?.distance ?? limit)) return
      best = { distance: t, x: o.x + d.x * t, y: o.y + d.y * t, z: o.z + d.z * t, nx, ny, nz, bend }
    }
    for (const box of flat) {
      const near = [box.x - box.w / 2, box.y ?? 0, box.z - box.d / 2], ends = [box.x + box.w / 2, (box.y ?? 0) + box.h, box.z + box.d / 2]
      let enter = 0, leave = limit, side = -1
      const from = [o.x, o.y, o.z], along = [d.x, d.y, d.z]
      for (let i = 0; i < 3 && enter <= leave; i++) {
        if (abs(along[i]) < 1e-9) {
          if (from[i] < near[i] || from[i] > ends[i]) leave = -1
          continue
        }
        const a = (near[i] - from[i]) / along[i], b = (ends[i] - from[i]) / along[i]
        if (min(a, b) > enter) { enter = min(a, b); side = i }
        leave = min(leave, max(a, b))
      }
      if (side < 0 || side === 1 || enter > leave) continue
      take(enter, side === 0 ? -Math.sign(d.x) : 0, 0, side === 2 ? -Math.sign(d.z) : 0)
    }
    for (const { x, z, low, tall, wide, thin } of posts) {
      if (hypot(x - o.x, z - o.z) > limit + 1) continue
      // Once for about how high, and again for how thick it is there.
      let r = (wide + thin) / 2, t = round(o, d, x, z, r)
      if (t === null) continue
      const up = (o.y + d.y * t - low) / tall
      if (up < 0 || up > 1) continue
      r = wide + (thin - wide) * up
      t = round(o, d, x, z, r)
      if (t !== null) take(t, (o.x + d.x * t - x) / r, 0, (o.z + d.z * t - z) / r, 1 / r)
    }
    for (const { x, y, z, r } of balls) {
      const ox = o.x - x, oy = o.y - y, oz = o.z - z, b = ox * d.x + oy * d.y + oz * d.z, under = b * b - (ox * ox + oy * oy + oz * oz - r * r)
      if (under < 0) continue
      const t = -b - sqrt(under)
      if (o.y + d.y * t > y) take(t, (ox + d.x * t) / r, (oy + d.y * t) / r, (oz + d.z * t) / r, 1 / r)
    }
    // Its inside, facing the plaza, and its back.
    for (const [r, far, facing] of [[mural.radius - mural.thick / 2, true, -1], [mural.radius + mural.thick / 2, false, 1]]) {
      const t = round(o, d, plaza.x, plaza.z, r, far)
      if (t === null) continue
      const x = o.x + d.x * t - plaza.x, z = o.z + d.z * t - plaza.z, up = o.y + d.y * t - plaza.y
      const off = atan2(z, x) - mural.angle
      if (up < 0 || up > mural.height - 0.12 || abs(atan2(sin(off), cos(off))) > mural.arc / 2) continue
      take(t, facing * x / r, 0, facing * z / r, facing / r)
    }
    return best
  }
}
