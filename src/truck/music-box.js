import {
  AdditiveBlending, BoxGeometry, CircleGeometry, Color, Float32BufferAttribute,
  Mesh, MeshBasicMaterial, TorusGeometry,
} from 'three'
import { mergeGeometries } from 'three/addons/utils/BufferGeometryUtils.js'
import { truckChase } from '../config.js'

// Painted tin, brass binding, a winding key and light leaking through splits.
// Bake the colours and the little pieces into one shared mesh.
export function musicBoxModel() {
  const parts = []
  function part(shape, tint, x, y, z, tilt = 0) {
    shape.rotateZ(tilt).translate(x, y, z)
    const rgb = new Color(tint), colors = []
    for (let i = 0; i < shape.attributes.position.count; i++) {
      const shade = .78 + .2 * shape.attributes.normal.getY(i) + .1 * shape.attributes.normal.getZ(i)
      colors.push(rgb.r * shade, rgb.g * shade, rgb.b * shade)
    }
    shape.setAttribute('color', new Float32BufferAttribute(colors, 3))
    parts.push(shape)
  }
  const brass = 0xffbb64, light = 0xfff6bd, blue = 0x306682
  part(new BoxGeometry(.86, .51, .66), blue, 0, -.1, 0)
  for (const y of [-.34, .12]) part(new BoxGeometry(.91, .07, .7), brass, 0, y, 0)
  part(new BoxGeometry(.88, .11, .69), 0xd04965, 0, .22, 0, -.055)
  part(new BoxGeometry(.07, .21, .07), brass, 0, .32, 0)
  for (const side of [-1, 1]) {
    part(new TorusGeometry(.098, .028, 5, 14), brass, .1 * side, .47, 0)
    part(new BoxGeometry(.035, .46, .69), brass, .37 * side, -.1, 0)
    part(new BoxGeometry(.16, .16, .025), brass, 0, .065, side * .36, Math.PI / 4)
    for (const [x, y, tilt] of [[.23, .12, -.46], [.236, -.034, .55], [.24, -.20, -.54]]) {
      part(new BoxGeometry(.033, .205, .022), light, side * x, y, side * .352, tilt * side)
    }
  }
  const mesh = new Mesh(mergeGeometries(parts), new MeshBasicMaterial({ vertexColors: true }))
  for (const piece of parts) piece.dispose()
  const disc = new CircleGeometry(truckChase.boxes.glowRadius, 16), colors = []
  for (let i = 0; i < disc.attributes.position.count; i++) colors.push(1, .54, .15, i ? 0 : 1)
  disc.setAttribute('color', new Float32BufferAttribute(colors, 4))
  const glow = new Mesh(disc, new MeshBasicMaterial({
    vertexColors: true, transparent: true, depthWrite: false, blending: AdditiveBlending,
  }))
  return {
    mesh, glow,
    dispose() {
      for (const object of [mesh, glow]) {
        object.geometry.dispose()
        object.material.dispose()
      }
    },
  }
}
