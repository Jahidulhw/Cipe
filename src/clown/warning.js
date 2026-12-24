import { BufferAttribute, BufferGeometry, DoubleSide, Mesh, MeshBasicMaterial } from 'three'

const { cos, max, min, PI, sin } = Math
const around = 72, rows = [0, 0.34, 0.67, 1]

// Where his next blow will land, drawn on the ground: a line as far out as it
// goes, and a red that fills up to it while he winds up. ground(x, z) is the
// height of the floor.
export function createWarning({ scene, ground }) {
  const lines = rows.length + 2, count = (around + 1) * lines
  const place = new BufferAttribute(new Float32Array(count * 3), 3), tint = new BufferAttribute(new Float32Array(count * 4), 4)
  const index = []
  for (let row = 0; row < lines - 1; row++) {
    if (row === rows.length - 1) continue // the filling, and then the line
    for (let i = 0; i < around; i++) {
      const a = row * (around + 1) + i, b = a + around + 1
      index.push(a, b, a + 1, a + 1, b, b + 1)
    }
  }
  const geometry = new BufferGeometry()
  geometry.setAttribute('position', place)
  geometry.setAttribute('color', tint)
  geometry.setIndex(index)
  const mesh = new Mesh(geometry, new MeshBasicMaterial({ vertexColors: true, transparent: true, depthWrite: false, side: DoubleSide, toneMapped: false }))
  mesh.frustumCulled = false
  mesh.renderOrder = 1
  scene.add(mesh)
  let frames = 0

  return {
    mesh,
    // wind goes from 0 to 1 as he gets ready, and strike from 1 to 0 after.
    show({ x, z, yaw, reach, arc = PI, wind = 0, strike = 0 }) {
      mesh.visible = wind > 0 || strike > 0
      if (!mesh.visible) return
      const y = ground(x, z), full = strike > 0 ? 1 : min(1, wind * 1.04)
      mesh.position.set(x, y, z)
      const radii = [...rows.map(row => row * reach * full), reach - 0.13, reach]
      const alpha = [...rows.map(row => (strike > 0 ? 0.5 * strike : 0.1 + 0.32 * wind) * (0.35 + 0.65 * row)), ...[0, 1].map(() => (strike > 0 ? strike : 0.55 + 0.45 * wind))]
      radii.forEach((r, row) => {
        for (let i = 0; i <= around; i++) {
          const a = yaw - arc + 2 * arc * i / around, k = row * (around + 1) + i, px = r * sin(a), pz = r * cos(a)
          place.setXYZ(k, px, ground(x + px, z + pz) - y + 0.07 + 0.01 * (row >= rows.length), pz)
          tint.setXYZW(k, strike > 0 ? 1 : 0.92, 0.03 + 0.1 * strike, 0.02 + 0.05 * strike, max(0, alpha[row]))
        }
      })
      place.needsUpdate = tint.needsUpdate = true
    },
    // Drawn a few times before it is needed, with nothing to see.
    update() {
      if (frames > 3) return
      mesh.visible = ++frames <= 3
    },
    hide() { mesh.visible = false },
    dispose() {
      mesh.removeFromParent()
      geometry.dispose()
      mesh.material.dispose()
    },
  }
}
