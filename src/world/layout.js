import { coins, journey, portal, world } from '../config.js'
import { worlds } from '../worlds/index.js'
import { createRandom } from './random.js'
import { createGrid, flowField, segmentClear } from './space.js'

// Cover at least this tall hides things from a standing player.
export const sightHeight = 1.6
// Grid cells within this of a box are blocked for walking.
export const navPad = 0.5

function rectDistance(box, x, z) {
  const dx = Math.max(0, Math.abs(x - box.x) - box.w / 2)
  const dz = Math.max(0, Math.abs(z - box.z) - box.d / 2)
  return Math.hypot(dx, dz)
}

// The map provides its collision footprint and surface rules. All pickups
// use the same reachability field as the horde.
export function createLayout(seed, level = 0, map = worlds[0]) {
  const rng = createRandom(seed)
  const site = map.layout(seed)
  const { size, cell, boxes, door, terrain, opaque } = site
  const half = size / 2
  const { yaw } = door
  // The door faces -Z at yaw 0, like Cipe's camera. Arrive just in front.
  const facing = { x: -Math.sin(yaw), z: -Math.cos(yaw) }
  const spawn = { x: door.x + facing.x * world.arrive, z: door.z + facing.z * world.arrive, yaw }

  const grid = createGrid(boxes, size, cell, navPad)
  for (let i = 0; i < grid.blocked.length; i++) {
    const { x, z } = grid.centre(i)
    if (terrain.edge(x, z) < navPad) grid.blocked[i] = 1
  }
  const fromDoor = flowField(grid, spawn.x, spawn.z)
  // Hide the figure far away, right behind tall cover, out of sight of the door.
  const tall = boxes.filter(box => box.h >= sightHeight && opaque(box))
  const candidates = []
  const coinSites = []
  let farthest = -1
  for (let i = 0; i < fromDoor.length; i++) {
    if (!Number.isFinite(fromDoor[i])) continue
    const { x, z } = grid.centre(i)
    if (!map.loot.allowed(x, z)) continue
    const distance = Math.hypot(x - door.x, z - door.z)
    if (distance >= coins.lootDistance) coinSites.push(i)
    if (farthest < 0 || fromDoor[i] > fromDoor[farthest]) farthest = i
    if (distance < world.figureDistance) continue
    if (!tall.some(box => rectDistance(box, x, z) < 1.3)) continue
    if (segmentClear(tall, spawn.x, spawn.z, x, z, 0, sightHeight)) continue
    candidates.push(i)
  }
  if (farthest < 0) throw new Error(`No reachable loot sites in ${map.id}`)
  const figure = grid.centre(candidates.length ? rng.pick(candidates) : farthest)
  // Lead away from the entrance, then scatter the rest across reachable ground.
  const loot = []
  function placeCoin(i) {
    const { x, z } = grid.centre(i)
    if (Math.hypot(x - figure.x, z - figure.z) < coins.spacing) return
    if (loot.some(pile => Math.hypot(pile.x - x, pile.z - z) < coins.spacing)) return
    loot.push({ x, z, value: Math.round(rng.range(...coins.pile)) })
  }
  const stride = Math.ceil(coins.spacing / cell) * cell
  const across = { x: -facing.z, z: facing.x }
  for (let n = 0; n < Math.min(coins.trail, coins.piles); n++) {
    const d = coins.lootDistance + cell + stride * n
    const offset = map.loot.trailOffset?.(d) ?? 0
    const i = grid.index(door.x + facing.x * d + across.x * offset, door.z + facing.z * d + across.z * offset)
    if (coinSites.includes(i)) placeCoin(i)
  }
  while (coinSites.length && loot.length < coins.piles) {
    const index = Math.floor(rng() * coinSites.length)
    const site = coinSites[index]
    coinSites[index] = coinSites[coinSites.length - 1]
    coinSites.pop()
    placeCoin(site)
  }
  // The door's posts are solid. Monsters keep clear of the opening.
  const flat = Math.abs(across.x) > 0.5
  const { width, height, frame } = world.door
  for (const side of [-1, 1]) {
    const offset = side * (width + frame) / 2
    boxes.push({ x: door.x + across.x * offset, z: door.z + across.z * offset,
      w: flat ? frame : 0.24, d: flat ? 0.24 : frame, h: height + frame, kind: 'door' })
  }
  // Either side of the opening, so nothing stands in it from behind either.
  const reachOut = 2 * portal.keepOut
  const keepOut = { x: door.x, z: door.z,
    w: flat ? width + 2 * frame : reachOut, d: flat ? reachOut : width + 2 * frame, h: height }
  // One removable solid for movement, the camera, shots and thrown cans.
  const panel = { kind: 'seal', x: door.x, z: door.z, h: height,
    w: flat ? width : world.door.depth, d: flat ? world.door.depth : width }
  function seal(locked) {
    const i = boxes.indexOf(panel)
    if (locked && i < 0) boxes.push(panel)
    if (!locked && i >= 0) boxes.splice(i, 1)
  }
  return { ...site, map, seed, level, half, spawn, figure, loot, keepOut, grid, reach: fromDoor, seal }
}

// The settings for the nth door, counting from 0: each is a little harder.
export function difficulty(level) {
  const { harder } = journey
  level = Math.min(level, harder.cap)
  return {
    quiet: Math.max(harder.minQuiet, journey.quiet + harder.quiet * level),
    health: 1 + harder.health * level,
    speed: 1 + harder.speed * level,
    spawn: harder.spawn ** level,
  }
}
