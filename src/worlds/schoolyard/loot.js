import { yard } from '../../config.js'

const { west, east, north, fence, track } = yard

export const loot = {
  allowed(x, z) {
    if (z > fence - 1 || z < north + 1 || x < west + 1 || x > east - 1) return false
    // Leave the entire track and turf open, including the bend runoffs.
    return Math.abs(x - track.x) > track.w / 2 + 0.5 || Math.abs(z - track.z) > track.d / 2 + 0.5
  },
  coinHeight: () => 0.01,
}
