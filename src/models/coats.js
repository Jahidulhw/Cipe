import { MathUtils } from 'three'
import { door, room } from '../config.js'
import { block, brass, fabric, group, oval, sheet, wire } from './kit.js'
import { contact } from './finishes.js'

const top = 1.9

// Charcoal nylon and cotton with a soft sheen, not flat black.
function coat(color) {
  const m = fabric(color)
  m.roughness = 0.72
  return m
}

// One layer of the pile: a length of heavy cloth gathered at a hook, falling
// in uneven vertical folds to a ragged hem. Door-face coordinates: X runs
// across the door, Z comes out of the wall. The layer never dips behind
// z0 or bulges past z0 + depth + 0.024, so the layers stack without
// passing through each other.
function drape(wall, layer) {
  const { x0, x1, hook, hem, z0, depth, folds, seed, quilted, m, tier } = layer
  const root = group(wall)
  root.name = 'coat'
  root.userData.tier = tier
  const hemAt = u => MathUtils.lerp(hem[0], hem[1], u) +
    0.04*Math.sin(u*7 + seed) + 0.025*Math.sin(u*17 + 2*seed)
  sheet(root, m, 64, 96, (u, v) => {
    // Gathered tight on the hook, spreading out over the first 20 percent.
    const spread = 0.45 + 0.55*MathUtils.smoothstep(v, 0, 0.2)
    const x = hook + (MathUtils.lerp(x0, x1, u) - hook)*spread + 0.008*Math.sin(v*9 + u*5 + seed)
    const bottom = hemAt(u)
    const y = top - v*(top - bottom) + 0.015*Math.sin(u*23 + seed)*v**8
    const across = Math.sin(Math.PI*u) ** 0.6
    const fold = 0.5 + 0.5*Math.sin(2*Math.PI*folds*u + seed + 3*v)
    const body = 0.6 + 0.4*MathUtils.smoothstep(v, 0, 0.25)
    const length = top - bottom
    const quilt = quilted ? 0.012*Math.abs(Math.sin(v*length/0.09*Math.PI)) ** 0.4 : 0
    const lumps = 0.004*(1 + Math.sin(u*11 + v*13 + seed)) + 0.002*(1 + Math.sin(u*29 - v*7 + 2*seed))
    return [x, y, z0 + across*(depth*(0.35 + 0.65*fold)*body + quilt + lumps)]
  })
}

export function addCoats(scene) {
  const doorFace = group(scene, -room.width/2, 0, door.z)
  doorFace.rotation.y = Math.PI/2
  const span = door.width/2 - 0.08
  block(doorFace, brass, 0, 1.904, 0.049, 2*span, 0.024, 0.02, 0.004)
  for (const x of [-span + 0.05, -span/3, span/3, span - 0.05]) {
    wire(doorFace, brass, 0.006, [[x,1.916,0.051],[x,1.882,0.079],[x,1.875,0.113],[x,1.919,0.136]], 12)
    oval(doorFace, brass, x, 1.921, 0.137, 0.022, 0.022, 0.022)
  }
  // The coats' shade stays on the leaf, inside its edges, so it swings with the door.
  const shadeTop = door.height - 0.01, shadeBottom = 0.5
  contact(doorFace, 0, (shadeTop + shadeBottom) / 2, 0.026, (door.width - 0.02) / 1.36, (shadeTop - shadeBottom) / 1.36, 0.45, true)
  // A messy, mostly black pile over most of the door. Only a sliver of
  // the blue puffer shows near the hooks. Hems end about 0.55 to 0.7 off the floor.
  const edge = door.width/2 - 0.012
  // Front coats are narrower and offset, so the layers behind show between
  // them and the pile reads as separate garments rather than a curtain.
  const layers = [
    { tier: 0, x0: -edge, x1: edge, hook: 0, hem: [0.66, 0.6], z0: 0.03, depth: 0.05,
      folds: 5, seed: 0.4, quilted: true, m: coat('#3d3e45') },
    { tier: 1, x0: -edge + 0.01, x1: 0.04, hook: -0.18, hem: [0.63, 0.7], z0: 0.107, depth: 0.05,
      folds: 3, seed: 2.1, quilted: false, m: coat('#55565e') },
    { tier: 1, x0: 0.08, x1: 0.22, hook: 0.14, hem: [1.45, 1.4], z0: 0.107, depth: 0.04,
      folds: 1.5, seed: 1.2, quilted: true, m: coat('#1f8ad8') },
    { tier: 2, x0: 0.04, x1: edge - 0.02, hook: 0.22, hem: [0.58, 0.66], z0: 0.184, depth: 0.045,
      folds: 3.5, seed: 4.3, quilted: true, m: coat('#5a5b63') },
    { tier: 3, x0: -edge + 0.03, x1: -0.07, hook: -0.2, hem: [0.7, 0.6], z0: 0.255, depth: 0.04,
      folds: 2.5, seed: 5.7, quilted: true, m: coat('#35363d') },
  ]
  for (const layer of layers) drape(doorFace, layer)
}
