const { atan2, cos, floor, hypot, min, PI, sin } = Math

// The street around the park as a loop, measured in metres along it. It
// starts in the south, just past the corner by the school, and goes west,
// north, east and back, with the park always on the right. yaw 0 faces +Z.
export function createLoop({ west, east, north, south, corner }) {
  const quarter = PI / 2 * corner, across = east - west - 2 * corner, down = south - north - 2 * corner
  // Each side, and the corner after it: where it starts, which way it goes,
  // and the middle of the corner.
  const sides = [
    { x: east - corner, z: south, yaw: -PI / 2, long: across, turn: [west + corner, south - corner] },
    { x: west, z: south - corner, yaw: -PI, long: down, turn: [west + corner, north + corner] },
    { x: west + corner, z: north, yaw: -1.5 * PI, long: across, turn: [east - corner, north + corner] },
    { x: east, z: north + corner, yaw: -2 * PI, long: down, turn: [east - corner, south - corner] },
  ]
  let from = 0
  for (const side of sides) {
    side.from = from
    from += side.long + quarter
  }
  const length = from
  return {
    length,
    // Where that is, which way it points, and how far it turns with each
    // metre: none on a straight side.
    at(s) {
      s -= floor(s / length) * length
      const side = sides.findLast(({ from }) => s >= from), on = s - side.from
      if (on < side.long) return { x: side.x + sin(side.yaw) * on, z: side.z + cos(side.yaw) * on, yaw: side.yaw, bend: 0 }
      const yaw = side.yaw - (on - side.long) / corner, [x, z] = side.turn
      return { x: x - cos(yaw) * -corner, z: z + sin(yaw) * -corner, yaw, bend: -1 / corner }
    },
    // The place on the southern side that is this far east, and the one on
    // the eastern side that is this far south.
    south: x => east - corner - x,
    east: z => sides[3].from + z - north - corner,
    // Behind the school, on the eastern side, nobody sees it.
    hidden: s => (s % length + length) % length > sides[3].from,
  }
}

// A curve from one place to another, each { x, z, yaw }, measured in metres
// along it. pull is how far it keeps going straight at each end. back is for
// going backwards, so it leaves and arrives tail first.
export function createCurve(from, to, { pull = [2, 2], back = false } = {}) {
  const way = back ? -1 : 1, ahead = ({ x, z, yaw }, far) => ({ x: x + sin(yaw) * way * far, z: z + cos(yaw) * way * far })
  const points = [from, ahead(from, pull[0]), ahead(to, -pull[1]), to], steps = 80, table = []
  const mix = (a, b, c, d, t) => (1 - t) ** 3 * a + 3 * (1 - t) ** 2 * t * b + 3 * (1 - t) * t * t * c + t ** 3 * d
  const slope = (a, b, c, d, t) => 3 * (1 - t) ** 2 * (b - a) + 6 * (1 - t) * t * (c - b) + 3 * t * t * (d - c)
  let length = 0
  for (let i = 0; i <= steps; i++) {
    const t = i / steps, [x, z] = ['x', 'z'].map(k => mix(...points.map(p => p[k]), t)), [dx, dz] = ['x', 'z'].map(k => slope(...points.map(p => p[k]), t))
    let yaw = atan2(dx * way, dz * way)
    const last = table.at(-1)
    if (last) {
      length += hypot(x - last.x, z - last.z)
      while (yaw - last.yaw > PI) yaw -= 2 * PI
      while (yaw - last.yaw < -PI) yaw += 2 * PI
    }
    table.push({ x, z, yaw, at: length })
  }
  return {
    length,
    at(s) {
      s = Math.max(0, min(length, s))
      const i = min(steps - 1, Math.max(0, table.findLastIndex(({ at }) => at <= s))), a = table[i], b = table[i + 1], t = (s - a.at) / (b.at - a.at || 1)
      return { x: a.x + (b.x - a.x) * t, z: a.z + (b.z - a.z) * t, yaw: a.yaw + (b.yaw - a.yaw) * t, bend: (b.yaw - a.yaw) / (b.at - a.at || 1) * way }
    },
  }
}
