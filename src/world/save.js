import { coins, retiredGuns, truckChase } from '../config.js'
import { gunIds, gunSpec } from './guns.js'

export const starterFunds = coins.starterGuns.reduce((sum, id) => {
  const gun = gunSpec(id)
  return sum + gun.price + gun.ammo.price
}, 0)
const cheapest = Math.min(...gunIds.map(id => gunSpec(id).price))
const blank = () => ({ opened: false, inspected: [], armory: false, installAt: null, coins: 0, owned: [], equipped: [], ammo: {}, story: '', finale: '' })
export { gunIds }
// The world hotbar holds fists and up to this many guns.
export const carryLimit = 4

// Coins in the bank, guns bought for good, which are on the hotbar, the
// rounds owned for each, and how her story ended. Kept in the browser's storage.
export function createSave(storage = null) {
  let data = blank()
  try {
    const stored = JSON.parse(storage?.getItem(coins.storageKey) ?? 'null')
    if (stored) {
      data = { ...data, opened: true, ...stored, ammo: { ...stored.ammo } }
      // Legacy saves that already left Eco install on the first frame at home.
      if (stored.armory === undefined && (stored.story || stored.finale)) data.installAt = 0
    }
  } catch { /* storage blocked or corrupt: start fresh */ }
  if (!Number.isSafeInteger(data.coins) || data.coins < 0) data.coins = 0
  // Guns from the old Gun Shop are gone: their price comes back as coins.
  const refund = data.owned.reduce((sum, id) => sum + (retiredGuns[id] ?? 0), 0)
  data.coins += refund
  if (!['told', 'skipped'].includes(data.story)) data.story = ''
  if (!['ready', 'complete'].includes(data.finale)) data.finale = ''
  if (!data.story && !data.finale) {
    data.armory = false
    data.installAt = null
  }
  data.owned = data.owned.filter(id => gunSpec(id))
  data.equipped = data.equipped.filter(id => data.owned.includes(id)).slice(0, carryLimit)
  for (const id of Object.keys(data.ammo)) if (!gunSpec(id)) delete data.ammo[id]
  const stranded = data.armory && !data.finale && !data.owned.length && data.coins < cheapest
  if (stranded) data.coins = cheapest
  const listeners = new Set()
  function changed() {
    try { storage?.setItem(coins.storageKey, JSON.stringify(data)) } catch { /* see above */ }
    for (const listener of listeners) listener()
  }
  const save = {
    // A missing opening flag in an existing save predates the prologue.
    get opened() { return data.opened || Boolean(data.story || data.finale) },
    get inspected() { return data.inspected },
    inspect(ids) { data.inspected = ids; changed() },
    finishOpening() { data.opened = true; changed() },
    get coins() { return data.coins },
    get armory() { return data.armory },
    // The story can finish while still in Eco. Only the bedroom starts the clock.
    updateArmory(now) {
      if (data.armory || save.chapter === 'tour') return false
      if (data.installAt === null) {
        data.installAt = now + coins.installDelay * 1000
        changed()
      }
      if (now < data.installAt) return false
      data.armory = true
      data.installAt = null
      data.coins += starterFunds
      changed()
      return true
    },
    get needsGun() {
      return save.chapter === 'truck' && !save.loadout.some(id => save.ammo(id) > 0)
    },
    owns: id => data.armory && data.owned.includes(id),
    isEquipped: id => data.armory && data.equipped.includes(id),
    // Equipped guns in the shop's order, for hotbar slots 2 to 5.
    get loadout() { return data.armory ? gunIds.filter(id => data.equipped.includes(id)) : [] },
    ammo: id => save.owns(id) ? data.ammo[id] ?? 0 : 0,
    get refunded() { return refund },
    // Her story is told once: '' until then, and 'told' or 'skipped' after.
    get story() { return data.story },
    // Earlier saves already record Pip's tour. The last door is earned by
    // crossing home after the truck, never by previewing or entering a map.
    get chapter() {
      if (data.finale === 'complete') return 'free'
      if (data.finale === 'ready') return 'finale'
      return data.story ? 'truck' : 'tour'
    },
    // Pip's flower is on him from her story until the credits. After that it
    // grows where he planted it.
    get carries() { return !save.planted && Boolean(data.story || data.finale) },
    get planted() { return data.finale === 'complete' },
    // A retry starts back on lap one. Keep later laps' counts until beaten.
    truckDeaths: lap => data.truckDeaths?.[lap] ?? 0,
    lostTruckLap(lap) {
      data.truckDeaths ??= {}
      data.truckDeaths[lap] = Math.min(truckChase.deaths, save.truckDeaths(lap) + 1)
      changed()
    },
    clearTruckLap(lap) {
      if (!save.truckDeaths(lap)) return
      delete data.truckDeaths[lap]
      changed()
    },
    returnFromTruck() {
      if (data.finale) return false
      data.finale = 'ready'
      changed()
      return true
    },
    finishStory() {
      if (data.finale !== 'ready') return
      data.finale = 'complete'
      changed()
    },
    // For testing: the last visit is 'ready', 'complete', or '' and still to be earned.
    rewind(finale = '') {
      data.finale = finale
      changed()
    },
    tell(how) {
      if (data.story === 'told') return // nothing takes that back
      data.story = how
      changed()
    },
    // Returns 'ok', or why not: 'owned', 'coins', 'unknown'. A bought gun
    // goes on the hotbar if there is room.
    buy(id) {
      if (!data.armory) return 'locked'
      const gun = gunSpec(id)
      if (!gun) return 'unknown'
      if (save.owns(id)) return 'owned'
      if (data.coins < gun.price) return 'coins'
      data.coins -= gun.price
      data.owned.push(id)
      if (data.equipped.length < carryLimit) data.equipped.push(id)
      data.ammo[id] = (data.ammo[id] ?? 0) + gun.start
      changed()
      return 'ok'
    },
    // Returns false if it isn't owned, or the hotbar is full.
    toggleEquip(id) {
      if (!save.owns(id)) return false
      if (!save.isEquipped(id) && data.equipped.length >= carryLimit) return false
      data.equipped = save.isEquipped(id) ? data.equipped.filter(other => other !== id) : [...data.equipped, id]
      changed()
      return true
    },
    // When every gun is dry and no pack is affordable, offer a rescue refill.
    ammoPrice(id) {
      if (save.owns(id) && data.owned.every(other => !save.ammo(other) && data.coins < gunSpec(other).ammo.price)) return 0
      return gunSpec(id).ammo.price
    },
    buyAmmo(id) {
      const gun = gunSpec(id)
      if (!gun || !save.owns(id)) return 'owned'
      const price = save.ammoPrice(id)
      if (data.coins < price) return 'coins'
      data.coins -= price
      data.ammo[id] = save.ammo(id) + gun.ammo.rounds
      changed()
      return 'ok'
    },
    deposit(amount) {
      if (!Number.isFinite(amount) || amount <= 0) return
      data.coins += Math.floor(amount)
      changed()
    },
    useAmmo(id, rounds = 1) {
      if (!save.owns(id)) return
      data.ammo[id] = Math.max(0, save.ammo(id) - rounds)
      changed()
    },
    subscribe(listener) {
      listeners.add(listener)
      return () => listeners.delete(listener)
    },
  }
  if (refund || stranded) changed()
  return save
}

// The one save the game and the PC's shop share.
// For testing: ?opening plays a new game kept only in this tab, so it survives
// a reload and leaves the real save alone.
function storage() {
  if (typeof window === 'undefined') return null
  const trial = import.meta.env?.DEV && new URLSearchParams(window.location?.search).has('opening')
  return trial ? window.sessionStorage : window.localStorage
}
export const save = createSave(storage())
