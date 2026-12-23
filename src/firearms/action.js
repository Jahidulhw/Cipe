// One persistent action per firearm, independent of the PC, camera and input device.
export function createAction(spec) {
  let loaded, spare, cooldown, remaining, reloadTime, down, age
  function reset() {
    loaded = spec.capacity
    spare = spec.capacity * 3
    cooldown = 0
    age = Infinity
    cancel()
  }
  function cancel() {
    down = false
    remaining = reloadTime = 0
  }
  function press() {
    if (down || remaining || (reloadTime && (!spec.singleLoad || !loaded))) return
    down = true
    reloadTime = 0
    if (!loaded) return 'empty'
    if (cooldown > 0) return
    remaining = spec.mode === '3-round burst' ? 3 : 1
  }
  function reload() {
    if (!spare || loaded === spec.capacity || remaining || reloadTime) return false
    down = false
    // Accept R during a manual cycle, but finish the cycle before loading.
    const manual = spec.singleLoad || spec.mode === 'Bolt'
    reloadTime = spec.reload + (manual ? cooldown : 0)
    return true
  }
  function update(dt) {
    age += dt
    const overshoot = cooldown > 0 ? Math.max(0, dt - cooldown) : 0
    cooldown = Math.max(0, cooldown - dt)
    if (reloadTime > 0) {
      reloadTime -= dt
      while (reloadTime <= 1e-8) {
        const count = Math.min(spec.singleLoad ? 1 : spec.capacity - loaded, spare)
        loaded += count
        spare -= count
        if (!spec.singleLoad || !spare || loaded === spec.capacity) {
          reloadTime = 0
          break
        }
        reloadTime += spec.reload
      }
      return 0
    }
    if (!remaining && !(down && spec.mode === 'Auto')) return 0
    if (cooldown || !loaded) return 0
    age = 0
    loaded--
    remaining = loaded ? Math.max(0, remaining - 1) : 0
    cooldown = spec.mode === '3-round burst' && !remaining ? 0.33 : spec.interval - overshoot
    return spec.pellets ?? 1
  }
  reset()
  return {
    spec,
    reset,
    cancel,
    press,
    release() {
      down = false
    },
    reload,
    update,
    get loaded() {
      return loaded
    },
    get spare() {
      return spare
    },
    get age() {
      return age
    },
    get reloading() {
      return reloadTime > 0
    },
    get progress() {
      return reloadTime > 0 ? Math.max(0, 1 - reloadTime / spec.reload) : 0
    },
  }
}
