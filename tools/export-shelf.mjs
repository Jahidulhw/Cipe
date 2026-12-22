// Write furniture-local positions, normals and indices to the Blender baker.
import { Scene } from 'three'
import { addShelf } from '../src/models/shelf.js'
import { addDesk } from '../src/models/desk.js'
import { addStorage } from '../src/models/storage.js'
import { woodFinishes } from '../src/models/finishes.js'
import { staticParts } from '../src/models/staticLight.js'

const scene = new Scene()
let cabinet
if (process.argv[2] === 'dresser') cabinet = addStorage(scene, woodFinishes(null)).cabinet
else if (process.argv[2] === 'desk') addDesk(scene, woodFinishes(null))
else addShelf(scene)
const { parts, count, stamp } = staticParts(cabinet ?? scene.children[0])
const points = new Float32Array(3 * count)
const normals = new Float32Array(3 * count)
const triangles = []
let start = 0
for (const { mesh, matrix } of parts) {
  const geo = mesh.geometry.applyMatrix4(matrix)
  const { position, normal } = geo.attributes
  points.set(position.array, start * 3)
  normals.set(normal.array, start * 3)
  if (geo.index) {
    for (const index of geo.index.array) triangles.push(index + start)
  } else {
    for (let i = 0; i < position.count; i++) triangles.push(i + start)
  }
  start += position.count
}
for (const data of [Uint32Array.of(stamp, count), points, normals, Uint32Array.from(triangles)]) {
  process.stdout.write(Buffer.from(data.buffer))
}
