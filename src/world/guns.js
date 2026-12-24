import { gunHandling, guns } from '../config.js'
import { catalog } from '../firearms/catalog.js'

// The armory's guns in shop order.
export const gunIds = catalog.map(spec => spec.id).filter(id => guns[id])

// Everything the world needs about a gun: the armory's catalog entry for
// its name, magazine and rhythm, plus the price and damage from config.
const specs = new Map()
export function gunSpec(id) {
  if (specs.has(id)) return specs.get(id)
  const model = catalog.find(spec => spec.id === id)
  if (!model || !guns[id]) return null
  const pellets = model.pellets ?? 1
  const spread = model.spread * gunHandling.spread
  const spec = {
    ...model, ...guns[id],
    pellets,
    magazine: model.capacity,
    rate: 1 / model.interval,
    auto: model.mode === 'Auto',
    burst: model.mode === '3-round burst' ? 3 : 1,
    spread,
    aimSpread: spread * (pellets > 1 ? gunHandling.aimPellets : gunHandling.aim),
    recoil: model.kick * gunHandling.recoil,
    start: model.capacity * 3,
  }
  specs.set(id, spec)
  return spec
}

// One gun's magazine, fire rate and reload. Rounds come out of the save;
// the magazine holds up to its size of the rounds owned.
export function createGunState(id, save, random = Math.random) {
  const spec = gunSpec(id)
  let loaded = Math.min(spec.magazine, save.ammo(id))
  let wait = 0, reloading = 0, reloadTime = 0, burstLeft = 0, age = Infinity
  const gun = {
    id, spec,
    get loaded() { return loaded },
    get reserve() { return Math.max(0, save.ammo(id) - loaded) },
    get reloading() { return reloading > 0 },
    get reloadShare() { return reloading > 0 ? 1 - reloading / reloadTime : 0 },
    // For the Armory's hands: seconds since the last shot, and reload progress.
    get age() { return age },
    get progress() { return gun.reloadShare },
    // The rest of a burst fires on its own once the trigger has been pulled.
    get bursting() { return burstLeft > 0 },
    cancelBurst() { burstLeft = 0 },
    update(dt) {
      age += dt
      wait = Math.max(0, wait - dt)
      if (reloading > 0 && (reloading -= dt) <= 0) {
        reloading = 0
        loaded = Math.min(spec.magazine, save.ammo(id))
      }
    },
    reload() {
      if (reloading > 0 || loaded >= spec.magazine || save.ammo(id) <= loaded) return false
      burstLeft = 0
      // Tube-fed guns load a round at a time.
      const rounds = Math.min(spec.magazine, save.ammo(id)) - loaded
      reloadTime = reloading = spec.singleLoad ? spec.reload * rounds : spec.reload
      return true
    },
    // A trigger pull. Returns null when it can't fire yet, { empty: true }
    // for a dry click (which starts a reload if there are rounds), or the
    // pellets as offsets from the aim in radians: { yaw, pitch }.
    fire(aiming = false) {
      if (reloading > 0 || wait > 0) return null
      if (loaded <= 0) {
        wait = 0.25
        burstLeft = 0
        gun.reload()
        return { empty: true }
      }
      loaded--
      age = 0
      save.useAmmo(id, 1)
      if (spec.burst > 1) {
        burstLeft = burstLeft > 0 ? burstLeft - 1 : spec.burst - 1
        wait = burstLeft > 0 ? 1 / spec.rate : gunHandling.burstPause
      } else wait = 1 / spec.rate
      const cone = (aiming ? spec.aimSpread : spec.spread) * Math.PI / 180
      const pellets = []
      for (let i = 0; i < spec.pellets; i++) {
        // Even spread over the disc of the cone.
        const r = cone * Math.sqrt(random()), a = random() * Math.PI * 2
        pellets.push({ yaw: r * Math.cos(a), pitch: r * Math.sin(a) })
      }
      if (loaded === 0) {
        burstLeft = 0
        gun.reload()
      }
      return { pellets }
    },
  }
  return gun
}
