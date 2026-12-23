import { coins, journey, portal, world } from '../config.js'
import { createRandom } from './random.js'
import { createGrid, flowField, segmentClear } from './space.js'

// Gaps between pieces of cover are at least twice this, so the biggest
// monster still fits through every corridor.
const gap = 1.1
// Cover at least this tall hides things from a standing player.
export const sightHeight = 1.6
// Grid cells within this of a box are blocked for walking.
export const navPad = 0.5

function overlaps(a, b, margin) {
  return Math.abs(a.x - b.x) < (a.w + b.w) / 2 + margin && Math.abs(a.z - b.z) < (a.d + b.d) / 2 + margin
}

function rectDistance(box, x, z) {
  const dx = Math.max(0, Math.abs(x - box.x) - box.w / 2)
  const dz = Math.max(0, Math.abs(z - box.z) - box.d / 2)
  return Math.hypot(dx, dz)
}

// A random test world: outer walls, long walls, blocks and low cover around
// a clearing with the door, and one figure hidden behind tall cover.
export function createLayout(seed, level = 0) {
  const rng = createRandom(seed)
  const half = world.size / 2
  const t = world.boundary
  const boxes = [
    { x: 0, z: -half + t / 2, w: world.size, d: t, h: world.wallHeight, kind: 'wall' },
    { x: 0, z: half - t / 2, w: world.size, d: t, h: world.wallHeight, kind: 'wall' },
    { x: -half + t / 2, z: 0, w: t, d: world.size - 2 * t, h: world.wallHeight, kind: 'wall' },
    { x: half - t / 2, z: 0, w: t, d: world.size - 2 * t, h: world.wallHeight, kind: 'wall' },
  ]
  const yaw = Math.floor(rng() * 4) * Math.PI / 2
  const inner = half - 12
  const door = { x: rng.range(-inner, inner), z: rng.range(-inner, inner), yaw }
  // The door faces -Z at yaw 0, like Cipe's camera. Arrive just in front.
  const facing = { x: -Math.sin(yaw), z: -Math.cos(yaw) }
  const spawn = { x: door.x + facing.x * world.arrive, z: door.z + facing.z * world.arrive, yaw }

  function place(kind, count, size) {
    for (let tries = 0, placed = 0; placed < count && tries < count * 30; tries++) {
      const [w, d, h] = size()
      const box = { x: rng.range(-half + t + w / 2 + gap, half - t - w / 2 - gap),
        z: rng.range(-half + t + d / 2 + gap, half - t - d / 2 - gap), w, d, h, kind }
      if (rectDistance(box, door.x, door.z) < world.clear || rectDistance(box, spawn.x, spawn.z) < world.clear) continue
      if (boxes.slice(4).some(other => overlaps(box, other, 2 * gap))) continue
      boxes.push(box)
      placed++
    }
  }
  const { walls, blocks, low } = world
  place('wall', walls.count, () => {
    const length = rng.range(...walls.length)
    return rng() < 0.5 ? [length, walls.thickness, walls.height] : [walls.thickness, length, walls.height]
  })
  place('block', blocks.count, () => [rng.range(...blocks.size), rng.range(...blocks.size), rng.range(...blocks.height)])
  place('low', low.count, () => [rng.range(...low.size), rng.range(...low.size), rng.range(...low.height)])

  const grid = createGrid(boxes, world.size, world.cell, navPad)
  const fromDoor = flowField(grid, spawn.x, spawn.z)
  // Hide the figure far away, right behind tall cover, out of sight of the door.
  const tall = boxes.slice(4).filter(box => box.h >= sightHeight)
  const candidates = []
  let farthest = -1
  for (let i = 0; i < fromDoor.length; i++) {
    if (!Number.isFinite(fromDoor[i])) continue
    const { x, z } = grid.centre(i)
    if (farthest < 0 || fromDoor[i] > fromDoor[farthest]) farthest = i
    if (Math.hypot(x - door.x, z - door.z) < world.figureDistance) continue
    if (!tall.some(box => rectDistance(box, x, z) < 1.3)) continue
    if (segmentClear(boxes, spawn.x, spawn.z, x, z, 0, sightHeight)) continue
    candidates.push(i)
  }
  const figure = grid.centre(candidates.length ? rng.pick(candidates) : farthest)
  // Coins lying about, on open ground away from the door.
  const loot = []
  for (let tries = 0; loot.length < coins.piles && tries < 2000; tries++) {
    const i = Math.floor(rng() * fromDoor.length)
    if (!Number.isFinite(fromDoor[i])) continue
    const { x, z } = grid.centre(i)
    if (Math.hypot(x - door.x, z - door.z) < coins.lootDistance) continue
    if (loot.some(pile => Math.hypot(pile.x - x, pile.z - z) < 4)) continue
    loot.push({ x, z, value: Math.round(rng.range(...coins.pile)) })
  }
  // The door's posts are solid. Monsters keep clear of the opening.
  const across = { x: -facing.z, z: facing.x }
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
  return { seed, level, half, boxes, door, spawn, figure, loot, keepOut, grid, reach: fromDoor }
}

// The settings for the nth door, counting from 0: each is a little harder.
export function difficulty(level) {
  const { harder } = journey
  return {
    quiet: Math.max(harder.minQuiet, journey.quiet + harder.quiet * level),
    health: 1 + harder.health * level,
    speed: 1 + harder.speed * level,
    spawn: harder.spawn ** level,
  }
}
