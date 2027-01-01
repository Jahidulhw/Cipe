import { clownHunt as h } from '../config.js'
import { segmentClear } from '../world/space.js'

// The grid already excludes solid ground and disconnected islands. Pick a
// random bearing first, then fill the widest gaps, even at a fence corner.
export function sites(layout, origin, count, [near, far], random) {
  const { grid, reach, terrain, boxes } = layout
  const candidates = []
  for (let i = 0; i < reach.length; i++) {
    if (!Number.isFinite(reach[i])) continue
    const p = grid.centre(i), dx = p.x - origin.x, dz = p.z - origin.z
    const d = Math.hypot(dx, dz)
    if (d < near || d > far || terrain.edge(p.x, p.z) < h.edge) continue
    if (!segmentClear(boxes, p.x, p.z, p.x, p.z, h.radius)) continue
    candidates.push({ p, x: dx / d, z: dz / d, score: Infinity })
  }
  const result = []
  let chosen = candidates[Math.floor(random() * candidates.length)]
  while (result.length < count) {
    result.push(chosen.p)
    if (result.length === count) break
    let best
    for (const c of candidates) {
      c.score = Math.min(c.score, 1 - c.x * chosen.x - c.z * chosen.z)
      if (!best || c.score > best.score) best = c
    }
    chosen = best
  }
  return result
}
