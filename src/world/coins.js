import { CylinderGeometry, InstancedMesh, MeshBasicMaterial, Object3D, SRGBColorSpace, TextureLoader } from 'three'
import { coins } from '../config.js'

// The same stamp as the HUD and shop. Both faces read upright. The
// little strip of gold outside the circle supplies the reeded edge.
function coinShape() {
  const shape = new CylinderGeometry(coins.radius, coins.radius, coins.depth, 48)
  const { position, normal, uv } = shape.attributes
  for (let i = 0; i < position.count; i++) {
    if (normal.getY(i)) {
      uv.setXY(i, 0.5 + position.getX(i) / (2 * coins.radius), 0.5 - position.getZ(i) / (2 * coins.radius))
    } else {
      uv.setXY(i, 0.04, i % 2 ? 0.92 : 0.98)
    }
  }
  return shape.rotateX(Math.PI / 2)
}

// One draw for all the coins, including those moving towards the player.
let stamp
export function createCoinField(scene, layout) {
  if (!stamp) {
    stamp = new TextureLoader().load(new URL('./coin.svg', import.meta.url).href)
    stamp.colorSpace = SRGBColorSpace
  }
  const { coinHeight } = layout.map.loot
  const loot = layout.loot.map(({ x, z, value }, phase) => ({ x, z, value, phase, y: coinHeight(x, z) }))
  const material = new MeshBasicMaterial({ map: stamp, toneMapped: false })
  const mesh = new InstancedMesh(coinShape(), material, loot.length)
  mesh.name = 'coins'
  mesh.frustumCulled = false
  scene.add(mesh)
  const pose = new Object3D()
  let time = 0
  function animate(dt) {
    time += dt
    mesh.count = loot.length
    for (let i = 0; i < loot.length; i++) {
      const { x, y, z, phase } = loot[i]
      pose.position.set(x, y + coins.hover + coins.bob * Math.sin(time * coins.frequency + phase), z)
      pose.rotation.y = time * coins.spin + phase
      pose.updateMatrix()
      mesh.setMatrixAt(i, pose.matrix)
    }
    mesh.instanceMatrix.needsUpdate = true
  }
  animate(0)
  return { loot, animate }
}

// Work backwards so taking several coins in one frame can't skip one.
export function collectCoins(loot, player, dt, coinHeight) {
  let total = 0
  for (let i = loot.length - 1; i >= 0; i--) {
    const coin = loot[i]
    const dx = player.x - coin.x, dz = player.z - coin.z
    const d = Math.hypot(dx, dz)
    if (d < coins.pickup) {
      total += coin.value
      loot.splice(i, 1)
    } else if (d < coins.magnet) {
      const step = Math.min(d, coins.magnetSpeed * dt * (1 + coins.edgePull - d / coins.magnet))
      coin.x += dx / d * step
      coin.z += dz / d * step
      coin.y = coinHeight(coin.x, coin.z)
    }
  }
  return total
}
