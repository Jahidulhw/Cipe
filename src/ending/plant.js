import { distance } from './memories.js'

const near = 1.9, takes = 2.4 // how close he has to be, and how long he holds E

// The bare patch where she died, and the flower he brought back. He holds E to
// kneel and plant it. Letting go gets him back up with it.
export function createPlanting({ site, body, spot }) {
  const knees = { ...site.at(-0.62), yaw: site.yaw }
  let held = 0
  function stand() {
    held = 0
    Object.assign(body, { kneel: null, hands: null, look: null, still: false, round: 0 })
  }
  return {
    // Returns whether it is in the ground.
    update(dt, cipe) {
      const close = held > 0 || distance(cipe, spot) < near
      if (close && body.down) {
        held += dt
        Object.assign(body, { kneel: knees, hands: 'flower', still: true, round: 1, look: { ...spot, ease: 3 } })
      } else if (held) stand()
      Object.assign(body, { ask: close ? 'Plant her flower' : '', share: close ? held / takes : null })
      if (held < takes) return false
      Object.assign(body, { ask: '', share: null, hands: null })
      return true
    },
  }
}
