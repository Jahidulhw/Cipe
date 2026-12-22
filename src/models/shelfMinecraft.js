import { NearestFilter } from 'three'
import { block, group, noise, paint, printed, stand } from './kit.js'

// Each of the six sides gets a separate print, with a gutter around it so
// neighbouring colours don't bleed across the toy's rounded edges.
const size = 96,
  pad = 8,
  tile = size + 2 * pad
const parts = ['head', 'shirt', 'arm', 'leg', 'ore']
const atlas = printed(6 * tile, parts.length * tile, (ctx) => {
  const random = noise(37)
  const hair = ['#271a12', '#37251a', '#442f24', '#302015']
  const skin = ['#bc805e', '#b87c5a', '#c68e6a', '#ac7252']
  const teal = ['#10bbc0', '#14b5b6', '#13adaf', '#0ba7ac']
  const denim = ['#4844ab', '#4643a3', '#423f9b', '#4542a5']
  const stone = ['#88898b', '#a9abaa', '#b4b5b4', '#a7a8a6', '#949896', '#acaeae', '#bcbdbd', '#999a9c']
  const ore = ['#980d17', '#f61b22', '#d70919', '#ff5342']
  const pick = (colors) => colors[Math.floor(random() * colors.length)]
  const veins = [
    [2, 2, 1],
    [11, 2, 2],
    [6, 6, 2],
    [13, 9, 1],
    [2, 11, 1],
    [8, 13, 2],
  ]
  const face = ['hhhhhhhh', 'hhhhhhhh', 'hssssssh', 'ssssssss', 'swissiws', 'sssnnsss', 'ssbrrbss', 'ssbbbbss']
  const dyes = {
    h: hair,
    s: skin,
    b: ['#49271f', '#391f19'],
    w: ['#fffdfd'],
    i: ['#504798'],
    n: ['#8c4d38'],
    r: ['#ad6453'],
  }
  function pixel(part, side, x, y) {
    const front = side === 4,
      top = side === 2,
      bottom = side === 3
    if (part === 'head') {
      if (front) return pick(dyes[face[y][x]])
      if (bottom) return pick(skin)
      if (top || side === 5) return pick(hair)
      const col = side === 0 ? x : 7 - x
      return pick(y < 2 || (y < 6 && col >= 2 && !(col === 3 && y >= 4)) || col >= 6 ? hair : skin)
    }
    if (part === 'shirt') {
      if (front && ((y === 0 && x >= 2 && x <= 5) || (y === 1 && (x === 3 || x === 4)))) return pick(skin)
      if (bottom || (y === 11 && x < 5)) return pick(denim)
      if (front && y > 4 && y < 10 && [2, 5].includes(x)) return '#099da8'
      return pick(teal)
    }
    if (part === 'arm') return pick(top || (!bottom && y < 4) ? teal : skin)
    if (part === 'leg') {
      if (bottom || y >= 10) return pick(['#393c47', '#4b4e54', '#454854'])
      if (y === 7 && x < 3) return '#393987'
      return pick(denim)
    }
    // Irregular redstone veins in the stone, with a darker lip above each inset.
    if (side % 2) x = 15 - x
    if (side === 2 || side === 5) [x, y] = [y, x]
    for (const [cx, cy, r] of veins) {
      const distance = Math.abs(x - cx) + Math.abs(y - cy)
      const offset = ((cx + cy) % 3) - 1
      const vein = distance <= r && !(y === cy + r && offset === 0)
      if (vein || (x === cx + offset * r && y === cy + 1) || (x === cx + r && y === cy - 1 && offset === 0)) {
        return y < cy ? ore[0] : pick(ore)
      }
      if (distance === r + 1 && y < cy) return '#78797b'
    }
    return pick(stone)
  }
  for (const [row, part] of parts.entries()) {
    for (let side = 0; side < 6; side++) {
      const end = side === 2 || side === 3
      const width = part === 'ore' ? 16 : part === 'head' || (part === 'shirt' && side >= 2) ? 8 : 4
      const height = part === 'ore' ? 16 : part === 'head' ? 8 : end ? 4 : 12
      const dx = size / width,
        dy = size / height
      for (let y = 0; y < height; y++)
        for (let x = 0; x < width; x++) {
          const x0 = side * tile + (x === 0 ? 0 : pad + x * dx)
          const y0 = row * tile + (y === 0 ? 0 : pad + y * dy)
          ctx.fillStyle = pixel(part, side, x, y)
          ctx.fillRect(
            x0,
            y0,
            dx + (x === 0 || x === width - 1 ? pad : 0),
            dy + (y === 0 || y === height - 1 ? pad : 0),
          )
        }
    }
  }
})
if (atlas) atlas.magFilter = NearestFilter
const printedPlastic = paint('#fff', { map: atlas, roughness: 0.41 })

function piece(parent, id, x, y, z, w, h, d, bevel) {
  const mesh = block(parent, printedPlastic, x, y, z, w, h, d, bevel)
  const uv = mesh.geometry.attributes.uv
  const row = parts.indexOf(id)
  for (let i = 0; i < uv.count; i++) {
    const face = Math.floor((6 * i) / uv.count)
    uv.setXY(
      i,
      (face + (pad + size * uv.getX(i)) / tile) / 6,
      1 - (row + (pad + size * (1 - uv.getY(i))) / tile) / parts.length,
    )
  }
}

// The action figure is 32 pixels high, including the eight-pixel cube head.
export function steve(row) {
  const toy = stand(row, -0.127, 0, 0.101, 0.093, 0.134)
  toy.name = 'Steve'
  const body = group(toy, 0, 0, 0)
  body.scale.setScalar(1 / 32)
  piece(body, 'shirt', 0, 18, 0, 8, 12, 4, 0.13)
  for (const s of [-1, 1]) {
    piece(body, 'leg', 2 * s, 6, 0, 3.98, 12, 4, 0.12)
    const shoulder = group(body, s * 6, 22, 0)
    shoulder.rotation.x = -0.115 + s * 0.094
    shoulder.rotation.z = s * 0.064
    piece(shoulder, 'arm', 0, -4, 0, 4, 12, 4, 0.15)
  }
  const head = group(body, 0, 28, 0)
  head.rotation.set(0.032, 0.133, -0.134)
  piece(head, 'head', 0, 0, 0, 8, 8, 8, 0.16)
}

export function redstoneOre(row) {
  const toy = stand(row, 0.129, 0, 0.085, 0.095, -0.202)
  toy.name = 'Redstone Ore'
  piece(toy, 'ore', 0, 0.344, 0, 0.688, 0.688, 0.688, 0.012)
  return toy
}
