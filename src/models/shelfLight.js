import { Float32BufferAttribute, MeshPhysicalMaterial } from 'three'
import { noise, paint, printed } from './kit.js'
import { staticParts, bakedVisibility } from './staticLight.js'
export { staticParts as shelfParts }

// Fine brushed fleece, tiled on the soft toys only.
const pile = printed(512, 512, (ctx, w, h) => {
  const rand = noise(97)
  const image = ctx.createImageData(w, h)
  for (let i = 0; i < image.data.length; i += 4) {
    const value = 181 + rand() * 74
    image.data.set([value, value, value, 255], i)
  }
  ctx.putImageData(image, 0, 0)
})
if (pile) pile.repeat.set(2, 1)

export function shadeShelf(unit, bake) {
  const data = staticParts(unit)
  const { parts } = data
  const visibility = bakedVisibility(data, bake)
  if (bake && !visibility)
    console.warn('Shelf geometry changed. Regenerate public/light/shelf.bin with tools/bake-shelf.py.')
  let offset = 0
  const vinyl = paint('#fff', { vertexColors: true, roughness: 0.36 })
  const felt = new MeshPhysicalMaterial({
    vertexColors: true,
    map: pile,
    bumpMap: pile,
    bumpScale: 0.00048,
    roughness: 0.94,
    sheen: 0.39,
    sheenColor: 0xffebda,
    sheenRoughness: 0.82,
  })
  const finishes = new Map()
  for (const { mesh, plush } of parts) {
    const { position } = mesh.geometry.attributes
    const m = mesh.material
    const solid = m.roughness === 0.8 && !m.map && !m.metalness
    if (solid) mesh.material = plush ? felt : vinyl
    else {
      if (!finishes.has(m)) {
        const finish = m.clone()
        finish.color.set(0xffffff)
        finish.vertexColors = true
        finishes.set(m, finish)
      }
      mesh.material = finishes.get(m)
    }
    const board = m.name === 'shelf enamel'
    const rgb = new Float32Array(position.count * 3)
    for (let i = 0; i < position.count; i++) {
      const openness = visibility ? visibility[offset++] / 255 : 0.79
      // Cut the red floor reflection on the undersides inside each white cubby.
      const below = board ? Math.max(0, -mesh.geometry.attributes.normal.getY(i)) : 0
      const light = (mesh.material === felt ? 1.79 : 1.33) * (0.104 + 1.04 * openness + 0.25 * below)
      rgb[3 * i] = m.color.r * light
      rgb[3 * i + 1] = m.color.g * light * (1.06 + 0.32 * below)
      rgb[3 * i + 2] = m.color.b * light * (1.02 + 0.42 * below)
    }
    mesh.geometry.setAttribute('color', new Float32BufferAttribute(rgb, 3))
  }
}
