import { Group, Vector3 } from 'three'
import { furniture } from '../config.js'
import { batch, block, cylinder, metal, oval, paint, printed, turned } from './kit.js'
import { nickel, rim } from './deskFinish.js'

// An unopened can with an original citrus print. Keep it out of the cabinet
// batch and its baked shadows so it can leave the dresser with the player.
function wrap(ctx, w, h) {
  const cream = '#fff1cf', leaf = '#184942'
  ctx.fillStyle = '#c12428'
  ctx.fillRect(0, 0, w, h)
  for (const y of [16, h - 52]) {
    for (let i = 0; i < 48; i++) {
      ctx.fillStyle = i % 2 ? cream : leaf
      ctx.fillRect(i * 16, y, 16, 16)
      ctx.fillRect((i * 16 + 16) % w, y + 16, 16, 16)
    }
  }
  ctx.translate(w / 2, h / 2)
  ctx.textAlign = 'center'
  ctx.fillStyle = cream
  ctx.font = 'bold 68px Georgia'
  ctx.fillText('ICED TEA', 0, -112)
  ctx.font = 'italic 31px Georgia'
  ctx.fillText('Blood orange', 0, 190)
  for (const s of [-1, 1]) {
    for (let i = 0; i < 4; i++) {
      ctx.beginPath()
      ctx.fillStyle = i % 2 ? leaf : '#619145'
      ctx.ellipse(s * (101 + i * 9), 105 - i * 36, 16, 55, s * (0.9 - 0.23 * i), 0, 2 * Math.PI)
      ctx.fill()
    }
  }
  ctx.translate(0, 22)
  for (const [radius, color] of [[114, '#ffac2e'], [102, cream]]) {
    ctx.fillStyle = color
    ctx.beginPath()
    ctx.arc(0, 0, radius, 0, Math.PI * 2)
    ctx.fill()
  }
  for (let i = 0; i < 10; i++) {
    ctx.rotate(Math.PI / 5)
    ctx.fillStyle = i % 2 ? '#ee6032' : '#ff833c'
    ctx.beginPath()
    ctx.arc(0, 0, 93, 0.03, 0.58)
    ctx.arc(0, 0, 12, 0.58, 0.03, true)
    ctx.fill()
  }
}

export function addDecoy(items) {
  const can = new Group()
  const label = paint('#fff', { map: printed(768, 576, wrap), roughness: 0.34, metalness: 0.23 })
  turned(can, label, [[0.0365, 0.01], [0.0365, 0.183]], 0, 0, 0, 48).rotation.y = Math.PI
  const red = paint('#b22227', { roughness: 0.35 })
  turned(can, red, [[0, 0.003], [0.029, 0.002], [0.0365, 0.01]], 0, 0, 0, 48)
  turned(can, red, [[0.0365, 0.183], [0.029, 0.192]], 0, 0, 0, 48)
  rim(can, metal, 0, 0.0015, 0, 0.028, 0.0015, 48)
  cylinder(can, nickel, 0, 0.192, 0, 0.03, 0.002, 0.03, 48)
  rim(can, metal, 0, 0.194, 0, 0.029, 0.002, 48)
  oval(can, metal, 0, 0.193, 0.012, 0.02, 0.001, 0.015)
  rim(can, nickel, 0, 0.1945, -0.009, 0.0056, 0.0015).scale.y = 1.4
  block(can, nickel, 0, 0.1945, 0.002, 0.014, 0.002, 0.01, 0.001)
  cylinder(can, metal, 0, 0.195, 0, 0.002, 0.002)
  const { x, h, z, yaw, decoy } = furniture.dresser
  const spot = new Vector3(decoy.x, 0, decoy.z).applyAxisAngle(new Vector3(0, 1, 0), yaw)
  return items.add({
    id: 'decoy', name: 'Decoy can', object: batch(can), rigid: true,
    spot: { x: x + spot.x, z: z + spot.z, yaw: yaw + decoy.yaw, on: 'dresser', top: h + 0.01 },
    hold: { size: 0.29, turn: [0.15, -0.19, 0.21], offset: [0.6, -0.57, 0.6] },
  })
}
