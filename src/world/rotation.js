// Only crossing the threshold counts as a visit. Previewing a map and
// closing the door leaves the same map waiting on the other side.
export function createRotation(maps, random = Math.random) {
  const ready = maps.filter(map => map.finished)
  if (!ready.length) throw new Error('At least one playable world is required')
  if (new Set(maps.map(map => map.id)).size !== maps.length) throw new Error('Duplicate world ID')
  let last = null
  let pending = null
  return {
    next() {
      if (pending) return pending
      const choices = ready.length === 1 ? ready : ready.filter(map => map.id !== last)
      pending = choices.length === 1 ? choices[0] : choices[Math.floor(random() * choices.length)]
      return pending
    },
    entered(map) {
      last = map.id
      pending = null
    },
    // Put one map next, such as the one with the tour.
    choose(map) {
      if (ready.includes(map)) pending = map
    },
    // A deliberate developer selection can repeat the previous destination.
    cycle() {
      pending = ready[(ready.indexOf(this.next()) + 1) % ready.length]
      return pending
    },
  }
}
