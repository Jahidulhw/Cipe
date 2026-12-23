import { guns } from '../config.js'

// One gun's magazine, fire rate and reload. Rounds come out of the save;
// the magazine holds up to its size of the rounds owned.
export function createGunState(id, save, random = Math.random) {
  const spec = guns[id]
  let loaded = Math.min(spec.magazine, save.ammo(id))
  let wait = 0, reloading = 0
  const gun = {
    id, spec,
    get loaded() { return loaded },
    get reserve() { return Math.max(0, save.ammo(id) - loaded) },
    get reloading() { return reloading > 0 },
    get reloadShare() { return reloading > 0 ? 1 - reloading / spec.reload : 0 },
    update(dt) {
      wait = Math.max(0, wait - dt)
      if (reloading > 0 && (reloading -= dt) <= 0) {
        reloading = 0
        loaded = Math.min(spec.magazine, save.ammo(id))
      }
    },
    reload() {
      if (reloading > 0 || loaded >= spec.magazine || save.ammo(id) <= loaded) return false
      reloading = spec.reload
      return true
    },
    // A trigger pull. Returns null when it can't fire yet, { empty: true }
    // for a dry click (which starts a reload if there are rounds), or the
    // pellets as offsets from the aim in radians: { yaw, pitch }.
    fire(aiming = false) {
      if (reloading > 0 || wait > 0) return null
      if (loaded <= 0) {
        wait = 0.25
        gun.reload()
        return { empty: true }
      }
      loaded--
      save.useAmmo(id, 1)
      wait = 1 / spec.rate
      const cone = (aiming ? spec.aimSpread : spec.spread) * Math.PI / 180
      const pellets = []
      for (let i = 0; i < spec.pellets; i++) {
        // Even spread over the disc of the cone.
        const r = cone * Math.sqrt(random()), a = random() * Math.PI * 2
        pellets.push({ yaw: r * Math.cos(a), pitch: r * Math.sin(a) })
      }
      if (loaded === 0) gun.reload()
      return { pellets }
    },
  }
  return gun
}
