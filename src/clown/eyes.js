import { Vector3 } from 'three'
import { segmentClear } from '../world/space.js'

const { abs, hypot } = Math

// What a camera can see of someone standing in this world.
export function createEyes({ terrain, boxes, trees = [], opaque = () => true }) {
  const point = new Vector3(), way = new Vector3()
  const crowns = trees.map(({ x, y, z, s }) => ({ x, y: y + 5 * s, z, r: 2.5 * s }))
  // Is any of him inside the picture? more widens it, as a share of its half.
  function framed(view, { x, z }, tall = 2.9, more = 0.04) {
    view.updateMatrixWorld()
    const floor = terrain.elevation(x, z)
    return [0.1, 0.5, 1].some(up => {
      point.set(x, floor + up * tall, z).applyMatrix4(view.matrixWorldInverse)
      if (point.z > -0.1) return false
      point.applyMatrix4(view.projectionMatrix)
      return abs(point.x) < 1 + more && abs(point.y) < 1 + more
    })
  }
  // Does the ground, a wall or a tree hide this much of him from there?
  function covered(from, { x, z }, tall = 2.9, up = 0.75) {
    point.set(x, terrain.elevation(x, z) + up * tall, z)
    way.subVectors(point, from)
    const far = way.length()
    way.divideScalar(far)
    if (terrain.groundRay(from, way, far) < far - 0.6) return true
    // Tall solid things, by where the line passes over them.
    for (const box of boxes) {
      if (box.kind === 'seal' || !opaque(box) || segmentClear([box], from.x, from.z, x, z)) continue
      const t = hypot(box.x - from.x, box.z - from.z) / far
      if (t < 1 && from.y + way.y * far * t < (box.y ?? 0) + box.h) return true
    }
    return crowns.some(c => {
      const along = (c.x - from.x) * way.x + (c.y - from.y) * way.y + (c.z - from.z) * way.z
      if (along < 1 || along > far) return false
      return hypot(from.x + way.x * along - c.x, from.y + way.y * along - c.y, from.z + way.z * along - c.z) < c.r
    })
  }
  // How far he is from the middle of the view, in radians.
  function aside(view, { x, z }, tall = 2.9) {
    view.getWorldDirection(way)
    view.getWorldPosition(point)
    const dx = x - point.x, dy = terrain.elevation(x, z) + 0.7 * tall - point.y, dz = z - point.z
    return Math.acos(Math.min(1, (dx * way.x + dy * way.y + dz * way.z) / (hypot(dx, dy, dz) || 1)))
  }
  return { framed, covered, aside }
}
