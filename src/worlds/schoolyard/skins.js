import { BoxGeometry, Mesh, MeshBasicMaterial, TorusGeometry } from 'three'

// Reflective bands pick up the floodlights. Nothing here changes hit boxes.
function bands(runner, color) {
  return (root, r, h) => {
    const paint = new MeshBasicMaterial({ color })
    const shape = runner ? new TorusGeometry(r * 0.85, 0.026, 6, 18) : new BoxGeometry(r * 1.81, 0.07, r * 1.31)
    for (const offset of [-0.08, 0.08]) {
      const mesh = new Mesh(shape, paint)
      mesh.position.y = h / 2 + offset
      if (runner) {
        mesh.rotation.x = Math.PI / 2 + 0.25
        mesh.position.z = offset * Math.tan(0.25)
      }
      root.add(mesh)
    }
    return { dispose() { shape.dispose(); paint.dispose() } }
  }
}

export const skins = {
  runner: { color: '#e85118', decorate: bands(true, '#ffeebc') },
  brute: { color: '#193058', decorate: bands(false, '#75d9ff') },
}
