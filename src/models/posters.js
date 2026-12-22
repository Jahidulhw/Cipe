import { ClampToEdgeWrapping, MeshBasicMaterial } from 'three'
import { posterWall } from '../config.js'
import { group, paint, plane, printed } from './kit.js'

// Source rectangles in posters.png, plus the paper tint and ink coverage.
const prints = {
  duo: { rect: [0, 0, 768, 1024], paper: '#f7ffd2', ink: 0.80 },
  sunset: { rect: [768, 0, 768, 512], paper: '#dfc3ed', ink: 0.88 },
  rider: { rect: [768, 512, 768, 512], paper: '#e5d7ca', ink: 0.90 },
}

function artwork(image, design, aspect) {
  const { rect: [x, y, w, h], paper, ink } = prints[design]
  // Isolate each print before mipmapping so the next design never bleeds in.
  const map = printed(w, h, ctx => {
    ctx.fillStyle = paper
    ctx.fillRect(0, 0, w, h)
    ctx.globalAlpha = ink
    ctx.drawImage(image, x, y, w, h, 0, 0, w, h)
  })
  if (!map) return null
  // Centre-crop in texture space to preserve even fractional pixel boundaries.
  const ratio = aspect / (w / h)
  map.repeat.set(Math.min(1, ratio), Math.min(1, 1 / ratio))
  map.offset.set((1 - map.repeat.x) / 2, (1 - map.repeat.y) / 2)
  map.wrapS = map.wrapT = ClampToEdgeWrapping
  return map
}

export function hangPoster(wall, image, { design, x, y, w, h }) {
  // The +Z wall is rotated by pi, so its local right points along world -X.
  const mount = group(wall, -x, y, 0)
  mount.name = design
  const paper = paint('#ffffff', {
    map: artwork(image, design, w / h), roughness: 0.72,
    // The trim is also 1 cm deep. Resolve depth ties without moving the print.
    polygonOffset: true, polygonOffsetFactor: -1, polygonOffsetUnits: -2,
  })
  plane(mount, paper, w, h, 0, 0, posterWall.offset).name = 'poster'

  const shade = printed(Math.round(w * 512) + 16, Math.round(h * 512) + 16, (ctx, a, b) => {
    ctx.filter = 'blur(3px)'
    ctx.fillRect(8, 8, a - 16, b - 16)
  })
  const shadow = new MeshBasicMaterial({ map: shade, transparent: true, opacity: 0.28, depthWrite: false })
  plane(mount, shadow, w + 16 / 512, h + 16 / 512, 0, -0.008, 0.0006)
}
