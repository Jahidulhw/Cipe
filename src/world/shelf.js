import { trophies } from '../config.js'

// Which figures are on the shelf. Kept in the browser's storage, so dying
// or reloading never loses them.
export function createShelfRecord(storage = globalThis.localStorage) {
  let count = 0
  try {
    count = Math.min(trophies.total, Math.max(0, Number(storage?.getItem(trophies.storageKey)) || 0))
  } catch {
    // Storage can be blocked. The shelf then lasts for this visit only.
  }
  return {
    get count() { return count },
    get full() { return count >= trophies.total },
    // Save one more figure. Returns its slot, or -1 when the shelf is full.
    add() {
      if (count >= trophies.total) return -1
      count++
      try { storage?.setItem(trophies.storageKey, String(count)) } catch { /* see above */ }
      return count - 1
    },
  }
}
