// Plan-view geometry for the worlds: axis-aligned boxes { x, z, w, d, h },
// a navigation grid over the floor, paths around cover and sight lines.

// Push a circle out of the boxes and keep it inside the square floor.
export function collide(p, radius, boxes, half) {
  const edge = half - radius
  p.x = Math.min(edge, Math.max(-edge, p.x))
  p.z = Math.min(edge, Math.max(-edge, p.z))
  let touched = false
  for (const box of boxes) {
    const dx = p.x - Math.min(box.x + box.w / 2, Math.max(box.x - box.w / 2, p.x))
    const dz = p.z - Math.min(box.z + box.d / 2, Math.max(box.z - box.d / 2, p.z))
    const length = Math.hypot(dx, dz)
    if (length >= radius) continue
    touched = true
    if (length > 1e-9) {
      p.x += dx * (radius / length - 1)
      p.z += dz * (radius / length - 1)
    } else {
      // The centre is inside: leave by the nearest face.
      const gaps = [
        [box.x - box.w / 2 - radius - p.x, 0], [box.x + box.w / 2 + radius - p.x, 0],
        [0, box.z - box.d / 2 - radius - p.z], [0, box.z + box.d / 2 + radius - p.z],
      ].sort((a, b) => Math.abs(a[0] + a[1]) - Math.abs(b[0] + b[1]))
      p.x += gaps[0][0]
      p.z += gaps[0][1]
    }
  }
  return touched
}

// Whether the segment from a to b misses every box grown by pad. Boxes
// lower than minHeight (low cover, for sight lines) are ignored.
export function segmentClear(boxes, ax, az, bx, bz, pad = 0, minHeight = 0) {
  const dx = bx - ax, dz = bz - az
  for (const box of boxes) {
    if (box.h < minHeight) continue
    let near = 0, far = 1
    const lows = [box.x - box.w / 2 - pad, box.z - box.d / 2 - pad]
    const highs = [box.x + box.w / 2 + pad, box.z + box.d / 2 + pad]
    const from = [ax, az], along = [dx, dz]
    let hit = true
    for (let i = 0; i < 2 && hit; i++) {
      if (Math.abs(along[i]) < 1e-12) {
        if (from[i] < lows[i] || from[i] > highs[i]) hit = false
        continue
      }
      const a = (lows[i] - from[i]) / along[i], b = (highs[i] - from[i]) / along[i]
      near = Math.max(near, Math.min(a, b))
      far = Math.min(far, Math.max(a, b))
      if (near > far) hit = false
    }
    if (hit) return false
  }
  return true
}

// Distance along a 3D ray to the first box, or Infinity. For the camera
// boom and aiming: boxes stand on the floor up to their height h.
export function rayBoxes(boxes, origin, direction, maxDistance = Infinity) {
  let best = maxDistance
  for (const box of boxes) {
    let near = 0, far = best
    const lows = [box.x - box.w / 2, box.y ?? 0, box.z - box.d / 2]
    const highs = [box.x + box.w / 2, (box.y ?? 0) + box.h, box.z + box.d / 2]
    const from = [origin.x, origin.y, origin.z], along = [direction.x, direction.y, direction.z]
    let hit = true
    for (let i = 0; i < 3 && hit; i++) {
      if (Math.abs(along[i]) < 1e-12) {
        if (from[i] < lows[i] || from[i] > highs[i]) hit = false
        continue
      }
      const a = (lows[i] - from[i]) / along[i], b = (highs[i] - from[i]) / along[i]
      near = Math.max(near, Math.min(a, b))
      far = Math.min(far, Math.max(a, b))
      if (near > far) hit = false
    }
    if (hit && near < best) best = near
  }
  return best
}

// Distance along a ray to a rod with round ends, from a to b, or Infinity.
export function rayCapsule(origin, direction, a, b, radius) {
  const bx = b.x - a.x, by = b.y - a.y, bz = b.z - a.z, ox = origin.x - a.x, oy = origin.y - a.y, oz = origin.z - a.z
  const { x: dx, y: dy, z: dz } = direction
  const bb = bx * bx + by * by + bz * bz, bd = bx * dx + by * dy + bz * dz, bo = bx * ox + by * oy + bz * oz
  const from = dx * ox + dy * oy + dz * oz, oo = ox * ox + oy * oy + oz * oz
  const A = bb - bd * bd, B = bb * from - bo * bd, C = bb * oo - bo * bo - radius * radius * bb
  let end = bo <= 0 ? 0 : 1
  if (A > 1e-9) {
    const under = B * B - A * C
    if (under < 0) return Infinity
    const t = (-B - Math.sqrt(under)) / A, along = bo + t * bd
    if (along > 0 && along < bb) return t >= 0 ? t : Infinity
    end = along <= 0 ? 0 : 1
  }
  // One of its ends.
  const px = ox - end * bx, py = oy - end * by, pz = oz - end * bz
  const b2 = dx * px + dy * py + dz * pz, h = b2 * b2 - (px * px + py * py + pz * pz - radius * radius)
  const t = -b2 - Math.sqrt(h)
  return h >= 0 && t >= 0 ? t : Infinity
}

// Cells whose centre lies within pad of a box are blocked.
export function createGrid(boxes, size, cell, pad) {
  const n = Math.round(size / cell)
  const half = size / 2
  const blocked = new Uint8Array(n * n)
  const centre = i => ({ x: -half + (i % n + 0.5) * cell, z: -half + (Math.floor(i / n) + 0.5) * cell })
  for (let i = 0; i < n * n; i++) {
    const { x, z } = centre(i)
    const edge = Math.abs(x) > half - pad || Math.abs(z) > half - pad
    blocked[i] = edge || boxes.some(box =>
      Math.abs(x - box.x) < box.w / 2 + pad && Math.abs(z - box.z) < box.d / 2 + pad) ? 1 : 0
  }
  const index = (x, z) => {
    const col = Math.min(n - 1, Math.max(0, Math.floor((x + half) / cell)))
    const row = Math.min(n - 1, Math.max(0, Math.floor((z + half) / cell)))
    return row * n + col
  }
  return { n, cell, half, blocked, index, centre }
}

const steps = [[1, 0, 1], [-1, 0, 1], [0, 1, 1], [0, -1, 1],
  [1, 1, Math.SQRT2], [1, -1, Math.SQRT2], [-1, 1, Math.SQRT2], [-1, -1, Math.SQRT2]]

// Walking distance from every cell to (x, z), around blocked cells. A
// diagonal step may not cut the corner of a blocked cell.
export function flowField(grid, x, z) {
  const { n, blocked } = grid
  const distance = new Float64Array(n * n).fill(Infinity)
  const start = nearestOpen(grid, grid.index(x, z))
  if (start < 0) return distance
  distance[start] = 0
  // Binary heap of [distance, cell].
  const heap = [[0, start]]
  const push = item => {
    heap.push(item)
    let i = heap.length - 1
    while (i > 0) {
      const parent = (i - 1) >> 1
      if (heap[parent][0] <= heap[i][0]) break;
      [heap[parent], heap[i]] = [heap[i], heap[parent]]
      i = parent
    }
  }
  const pop = () => {
    const top = heap[0], last = heap.pop()
    if (heap.length) {
      heap[0] = last
      let i = 0
      for (;;) {
        const l = 2 * i + 1, r = l + 1
        let m = i
        if (l < heap.length && heap[l][0] < heap[m][0]) m = l
        if (r < heap.length && heap[r][0] < heap[m][0]) m = r
        if (m === i) break;
        [heap[m], heap[i]] = [heap[i], heap[m]]
        i = m
      }
    }
    return top
  }
  while (heap.length) {
    const [d, i] = pop()
    if (d > distance[i]) continue
    const col = i % n, row = Math.floor(i / n)
    for (const [dc, dr, cost] of steps) {
      const c = col + dc, r = row + dr
      if (c < 0 || r < 0 || c >= n || r >= n) continue
      const j = r * n + c
      if (blocked[j]) continue
      if (dc && dr && (blocked[row * n + c] || blocked[r * n + col])) continue
      const next = d + cost
      if (next < distance[j]) {
        distance[j] = next
        push([next, j])
      }
    }
  }
  return distance
}

export function nearestOpen(grid, start) {
  const { n, blocked } = grid
  if (!blocked[start]) return start
  const col = start % n, row = Math.floor(start / n)
  for (let ring = 1; ring < n; ring++) {
    for (let dr = -ring; dr <= ring; dr++) {
      for (let dc = -ring; dc <= ring; dc++) {
        if (Math.max(Math.abs(dc), Math.abs(dr)) !== ring) continue
        const c = col + dc, r = row + dr
        if (c >= 0 && r >= 0 && c < n && r < n && !blocked[r * n + c]) return r * n + c
      }
    }
  }
  return -1
}

// The centre of the neighbouring cell that is closest to the goal.
export function nextStep(grid, distance, x, z) {
  const { n, blocked } = grid
  const i = nearestOpen(grid, grid.index(x, z))
  if (i < 0) return null
  const col = i % n, row = Math.floor(i / n)
  let best = i, bestDistance = distance[i]
  for (const [dc, dr] of steps) {
    const c = col + dc, r = row + dr
    if (c < 0 || r < 0 || c >= n || r >= n) continue
    const j = r * n + c
    if (blocked[j] || (dc && dr && (blocked[row * n + c] || blocked[r * n + col]))) continue
    if (distance[j] < bestDistance) { best = j; bestDistance = distance[j] }
  }
  return grid.centre(best)
}
