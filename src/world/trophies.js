import { Raycaster, Vector3 } from 'three'
import { furniture, trophies } from '../config.js'
import { createFigure } from './scene.js'

// The saved figures stand in a row on the bare top of the wall shelves,
// in the gaps between whatever is already up there, from the -Z corner.
export function createTrophies(scene, count = 0) {
  const ray = new Raycaster()
  const shown = []
  const { x, z, w, d, top } = furniture.shelves
  // The shelf turns a quarter, so its width runs along Z. Stand near the front edge.
  const front = x + d * 0.22
  const half = 0.035 // half the base of a figure, plus a little space
  function topAt(px, pz) {
    ray.set(new Vector3(px, top + 0.6, pz), new Vector3(0, -1, 0))
    const hit = ray.intersectObjects(scene.children, true).find(hit => {
      if (!hit.object.visible) return false
      for (let node = hit.object; node; node = node.parent) if (node.name === 'figure' || node.name === 'playerBody') return false
      return true
    })
    return hit ? hit.point.y : top
  }
  // Free spots: bare shelf top under the whole base, clear of the figures placed so far.
  let spots = null
  function findSpots() {
    spots = []
    const step = 0.01
    for (let pz = z - w / 2 + half + 0.02; pz < z + w / 2 - half - 0.02; pz += step) {
      const bare = [-half, 0, half].every(o => topAt(front, pz + o) < top + 0.012)
      if (bare && (!spots.length || pz - spots.at(-1) >= 2 * half + 0.012)) spots.push(pz)
    }
  }
  function show(n) {
    if (!spots) findSpots()
    while (shown.length < n && shown.length < spots.length) {
      const i = shown.length
      const figure = createFigure(trophies.colors[i % trophies.colors.length])
      figure.position.set(front, topAt(front, spots[i]), spots[i])
      figure.rotation.y = Math.PI / 2 // facing into the room
      scene.add(figure)
      shown.push(figure)
    }
  }
  show(count)
  return { show, get count() { return shown.length }, get room() { return spots?.length ?? 0 } }
}
