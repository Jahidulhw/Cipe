import { room, windowCover } from './config.js'

// Each orthographic projection is shared between the offline light transport
// pass and the second set of texture coordinates on the live meshes.
const { width: w, height: h, depth: d } = room
const horizontal = [1, 0, 0]
const vertical = [0, 1, 0]
const back = [0, 0, -1]
const front = [0, 0, 1]

export const views = {
  floor:   { center: [0, 0, 0], right: horizontal, up: back, width: w, height: d },
  ceiling: { center: [0, h, 0], right: horizontal, up: front, width: w, height: d },
  left:    { center: [-w / 2, h / 2, 0], right: back, up: vertical, width: d, height: h },
  right:   { center: [w / 2, h / 2, 0], right: front, up: vertical, width: d, height: h },
  back:    { center: [0, h / 2, -d / 2], right: horizontal, up: vertical, width: w, height: h },
  desk:    { center: [0, h / 2, d / 2], right: [-1, 0, 0], up: vertical, width: w, height: h },
  curtain: {
    center: [w / 2, h / 2, windowCover.z], right: front, up: vertical,
    width: windowCover.width + 2 * windowCover.overlap + 0.02, height: h,
  },
}

export function projectionFor(object) {
  for (let node = object; node; node = node.parent) {
    // The door leaf moves, so the wall's baked light (with its shadows) can't stay on it.
    if (['hardware', 'fixture', 'hall', 'doorLeaf', 'doorCasing'].includes(node.name)) return null
    if (Object.hasOwn(views, node.name)) return node.name
  }
  return null
}
