import { coast } from './terrain.js'

// Keep the hidden figure on dry land.
export const loot = {
  allowed: (x, z) => z >= coast(x) + 1,
}
