import { MathUtils, Vector3 } from 'three'
import { bay, escape, world } from '../config.js'
import { local } from './link.js'

const anchor = new Vector3()

// Project with the active lens, but measure from Cipe even in shoulder view.
export function homeMarker(view, player, door, width, height) {
  const { waypoint: spec, door: frame } = world
  const { ahead, across } = local(door, player)
  const distance = Math.hypot(ahead, across)
  if (ahead >= 0 && distance < spec.hide && Math.abs(across) < frame.width / 2) return null

  view.updateMatrixWorld()
  anchor.set(door.x, frame.height + frame.frame + spec.lift, door.z).applyMatrix4(view.matrixWorldInverse)
  const side = Math.sign(anchor.x) || 1
  const depth = -anchor.z
  const cx = width / 2, cy = height / 2
  const right = Math.max(0, cx - spec.inset)
  const top = Math.min(spec.top, cy)
  const bottom = Math.max(cy, height - spec.bottom)
  const around = ahead < 0 && distance < spec.approach
  const label = around ? 'Other side' : 'Home'
  const metres = Math.max(1, Math.round(distance))

  // Behind the lens, continue around the bottom instead of mirroring
  // the projection or snapping from one edge to the other.
  if (depth <= 0) {
    const turn = Math.atan2(anchor.x, -depth)
    return { label, metres, x: cx + right * Math.sin(turn),
      y: cy + (bottom - cy) * Math.cos(turn), angle: Math.PI - turn }
  }
  anchor.applyMatrix4(view.projectionMatrix)
  const x = cx * (1 + anchor.x)
  const y = cy * (1 - anchor.y) - spec.offset
  const edge = Math.abs(x - cx) > right
  const angle = edge ? side * Math.PI / 2 : y < 0 ? 0 : y > bottom ? Math.PI : null
  const blend = MathUtils.smoothstep(Math.abs(anchor.x), 1, 2)
  return { label, metres, angle, x: MathUtils.clamp(x, cx-right, cx+right),
    y: MathUtils.lerp(MathUtils.clamp(y, top, bottom), cy, blend) }
}

// During the first escape the instruction stays put, even on the threshold.
// Rotate the arrow in the horizontal plane so pitch and shoulder offset
// don't change which way he needs to run.
export function escapeMarker(elapsed, view, player, door, width) {
  const rain = elapsed - bay.corruption.rain[0]
  if (rain < 0) return null
  if (rain < escape.headline) return { headline: true }
  const dx = door.x - player.x, dz = door.z - player.z
  const { x, z } = view.getWorldDirection(anchor)
  return {
    label: 'Get back to the door', metres: Math.ceil(Math.hypot(dx, dz)),
    x: width / 2, y: escape.compassTop,
    angle: Math.atan2(x * dz - z * dx, x * dx + z * dz),
  }
}
