// The last visit is due once the truck chase is over and Cipe has come home.
// The game says when it ends, so the chase can be on any map.
export function createDue({ events, save }) {
  let finished = false
  events.addEventListener('chaseFinished', () => { finished = true })
  return {
    // Home through the door. Returns whether that made the last visit due.
    home() {
      const due = finished && save.returnFromTruck()
      finished = false
      return due
    },
    // Out of the world any other way: he has to finish it again.
    lost() { finished = false },
  }
}
