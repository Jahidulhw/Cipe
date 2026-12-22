// Run from the project root before tools/bake.py. The game itself does not
// require Blender. All source geometry comes directly from the Three.js scene.
import { Scene } from 'three'
import { writeFileSync, mkdirSync } from 'node:fs'
import { createRoom } from '../src/room.js'
import { projectionFor, views } from '../src/projections.js'
import { room, windowCover } from '../src/config.js'

const scene = new Scene()
createRoom(scene)
scene.updateMatrixWorld(true)
const meshes = []
scene.traverse(object => {
  // The fan blades spin, so they leave no baked shadow on the ceiling.
  if (!object.isMesh || object.parent?.parent?.name === 'rotor') return
  const g = object.geometry.clone().applyMatrix4(object.matrixWorld)
  const values = attr => Array.from(attr.array, n => +n.toFixed(6))
  meshes.push({
    name: object.name,
    projection: projectionFor(object),
    positions: values(g.attributes.position),
    normals: values(g.attributes.normal),
    indices: g.index ? Array.from(g.index.array) : null,
    color: object.material.color.toArray(),
  })
})
mkdirSync('node_modules/.cache', { recursive: true })
writeFileSync('node_modules/.cache/room.json', JSON.stringify({ room, windowCover, views, meshes }))
