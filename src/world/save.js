import { coins, guns } from '../config.js'

const blank = () => ({ coins: 0, owned: [], equipped: [], ammo: {} })
export const gunIds = Object.keys(guns)

// Coins in the bank, guns bought for good, which are on the hotbar and the
// rounds owned for each. Kept in the browser's storage.
export function createSave(storage = null) {
  let data = blank()
  try {
    const stored = JSON.parse(storage?.getItem(coins.storageKey) ?? 'null')
    if (stored) data = { ...data, ...stored, ammo: { ...stored.ammo } }
  } catch { /* storage blocked or corrupt: start fresh */ }
  data.owned = data.owned.filter(id => guns[id])
  data.equipped = data.equipped.filter(id => data.owned.includes(id))
  const listeners = new Set()
  function changed() {
    try { storage?.setItem(coins.storageKey, JSON.stringify(data)) } catch { /* see above */ }
    for (const listener of listeners) listener()
  }
  const save = {
    get coins() { return data.coins },
    owns: id => data.owned.includes(id),
    isEquipped: id => data.equipped.includes(id),
    // Equipped guns in the shop's order, for hotbar slots 2 to 5.
    get loadout() { return gunIds.filter(id => data.equipped.includes(id)) },
    ammo: id => data.ammo[id] ?? 0,
    // Returns 'ok', or why not: 'owned', 'coins', 'unknown'.
    buy(id) {
      const gun = guns[id]
      if (!gun) return 'unknown'
      if (save.owns(id)) return 'owned'
      if (data.coins < gun.price) return 'coins'
      data.coins -= gun.price
      data.owned.push(id)
      data.equipped.push(id)
      data.ammo[id] = (data.ammo[id] ?? 0) + gun.start
      changed()
      return 'ok'
    },
    toggleEquip(id) {
      if (!save.owns(id)) return false
      data.equipped = save.isEquipped(id) ? data.equipped.filter(other => other !== id) : [...data.equipped, id]
      changed()
      return true
    },
    buyAmmo(id) {
      const gun = guns[id]
      if (!gun || !save.owns(id)) return 'owned'
      if (data.coins < gun.ammo.price) return 'coins'
      data.coins -= gun.ammo.price
      data.ammo[id] = save.ammo(id) + gun.ammo.rounds
      changed()
      return 'ok'
    },
    deposit(amount) {
      if (amount <= 0) return
      data.coins += Math.floor(amount)
      changed()
    },
    useAmmo(id, rounds = 1) {
      data.ammo[id] = Math.max(0, save.ammo(id) - rounds)
      changed()
    },
    subscribe(listener) {
      listeners.add(listener)
      return () => listeners.delete(listener)
    },
  }
  return save
}

// The one save the game and the PC's shop share.
export const save = createSave(typeof window === 'undefined' ? null : window.localStorage)

// Coins picked up on this trip: banked when he gets home, lost if he dies.
export function createPurse(target = save) {
  let carried = 0
  return {
    get carried() { return carried },
    add(amount) { carried += amount },
    bank() {
      const amount = carried
      target.deposit(amount)
      carried = 0
      return amount
    },
    lose() {
      const amount = carried
      carried = 0
      return amount
    },
  }
}
