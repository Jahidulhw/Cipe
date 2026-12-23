// Only crossing the threshold counts as a visit. Previewing a map and
// closing the door leaves the same map waiting on the other side.
export function createRotation(maps, random = Math.random) {
  const ready = maps.filter(map => map.finished)
  if (!ready.length) throw new Error('At least one playable world is required')
  if (new Set(maps.map(map => map.id)).size !== maps.length) throw new Error('Duplicate world ID')
  let last = null
  return {
    next() {
      const choices = ready.length === 1 ? ready : ready.filter(map => map.id !== last)
      return choices.length === 1 ? choices[0] : choices[Math.floor(random() * choices.length)]
    },
    entered(map) { last = map.id },
  }
}
