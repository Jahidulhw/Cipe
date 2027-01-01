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
  // Missing checkpoints in old saves mean the next chapter is already
  // playable. Never insert a scene in front of a previously earned door.
  if (data.story !== 'told' || data.finale || !['rain', 'run', 'scared'].includes(data.escape)) data.escape = ''
  if (data.finale !== 'ready' || !['quiet', 'feed', 'mirror', 'balloon', 'door'].includes(data.homecoming)) data.homecoming = ''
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
      return data.story && !data.escape ? 'truck' : 'tour'
    },
    // The day has broken but he hasn't made it out of Eco yet.
    get escape() { return data.escape },
    escapeAt(step) {
      if (step === data.escape) return
      data.story = 'told'
      data.escape = step
      changed()
    },
    get heardSong() { return Boolean(data.heardSong || data.enteredTruck) },
    hearSong() { data.heardSong = true; changed() },
    get enteredTruck() { return Boolean(data.enteredTruck) },
    enterTruck() {
      if (save.chapter !== 'truck' || data.enteredTruck) return
      data.enteredTruck = true
      changed()
    },
    get homecoming() { return data.homecoming },
    homeAt(step) {
      if (data.finale !== 'ready' || step === data.homecoming) return
      data.homecoming = step
      changed()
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
      data.homecoming = 'quiet'
      changed()
      return true
    },
    finishStory() {
      if (data.finale !== 'ready') return
      data.finale = 'complete'
      data.homecoming = ''
      changed()
    },
    // For testing: the last visit is 'ready', 'complete', or '' and still to be earned.
    rewind(finale = '') {
      data.finale = finale
      data.homecoming = data.escape = ''
      data.heardSong = data.enteredTruck = false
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
    addAmmo(id, rounds) {
      if (!save.owns(id) || !Number.isInteger(rounds) || rounds <= 0) return false
      data.ammo[id] = save.ammo(id) + rounds
      changed()
      return true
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

// Development jumps each get a private tab save. Navigating to the link
// starts a new trial. Reloading it exercises the normal resume path.
export let testJump = ''
export function trialStorage(tab, part, reload) {
  const key = coins.storageKey + '.jump.' + part
  const storage = { getItem: () => tab.getItem(key), setItem: (_, value) => tab.setItem(key, value) }
  if (reload && storage.getItem()) return storage
  const trial = blank()
  if (part === 'video') trial.inspected = ['light', 'mirror', 'pillow']
  else trial.opened = true
  if (!['video', 'rain'].includes(part)) {
    const [id] = coins.starterGuns
    Object.assign(trial, { story: 'told', armory: true, owned: [id], equipped: [id], ammo: { [id]: gunSpec(id).start } })
    if (!['song', 'truck'].includes(part)) {
      trial.finale = 'ready'
      trial.homecoming = { home: 'quiet', mirror: 'mirror', balloon: 'balloon' }[part] ?? ''
    }
  }
  storage.setItem(null, JSON.stringify(trial))
  return storage
}

// The one save the game and PC share. ?opening still starts at the alarm.
function storage() {
  if (typeof window === 'undefined') return null
  try {
    if (import.meta.env?.DEV) {
      const query = new URLSearchParams(window.location.search)
      const part = query.get('jump')
      if (['video', 'rain', 'song', 'truck', 'home', 'mirror', 'balloon', 'finale'].includes(part)) {
        const reload = performance.getEntriesByType('navigation')[0]?.type === 'reload'
        const trial = trialStorage(window.sessionStorage, part, reload)
        if (!reload) testJump = part
        return trial
      }
      if (query.has('opening')) return window.sessionStorage
    }
    return window.localStorage
  } catch { return null }
}
export const save = createSave(storage())
