import aeroBay from './aero-bay/index.js'

// Only descriptors and layout data load at startup. Each map loads its
// renderer in the background once it has been chosen.
export const worlds = [aeroBay]
export const lowGraphics = new URLSearchParams(globalThis.location?.search).get('graphics') === 'low'
