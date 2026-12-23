import assert from 'node:assert/strict'
import { readFileSync } from 'node:fs'
import test from 'node:test'

const file = readFileSync(new URL('../public/models/cipe.glb', import.meta.url))
const jsonEnd = 20 + file.readUInt32LE(12)
const gltf = JSON.parse(file.toString('utf8', 20, jsonEnd))
const primitives = gltf.meshes.flatMap(mesh => mesh.primitives)

test('standing Cipe is a self-contained static GLB under 150k triangles', () => {
  assert.equal(file.toString('ascii', 0, 4), 'glTF')
  assert.equal(file.readUInt32LE(8), file.length)
  assert.equal(gltf.animations?.length ?? 0, 0)
  assert.ok(gltf.buffers.every(buffer => !buffer.uri))
  assert.ok(gltf.images.every(image => !image.uri && Number.isInteger(image.bufferView)))
  assert.deepEqual(gltf.images.map(image => image.name).sort(),
    ['brown', 'flame', 'hair', 'knit', 'pores', 'rough', 'skin', 'strand'])
  let triangles = 0
  for (const primitive of primitives) {
    assert.equal(primitive.mode ?? 4, 4)
    triangles += gltf.accessors[primitive.indices].count / 3
  }
  assert.ok(triangles > 0 && triangles < 150000, String(triangles))
  const meshes = gltf.nodes.filter(node => node.mesh !== undefined)
  for (const name of ['Headset', 'Brown eyes', 'Corneas', 'Layered hair cards']) {
    assert.equal(meshes.filter(node => node.name === name).length, 1)
  }
  assert.equal(gltf.materials.find(mat => mat.name === 'Black strands').alphaMode, 'MASK')
  assert.equal(gltf.materials.find(mat => mat.name === 'Tear film').alphaMode, 'BLEND')
})

test('all meshes use the full Default rig with normalized four-weight skinning', () => {
  assert.equal(gltf.skins.length, 1)
  const names = gltf.skins[0].joints.map(index => gltf.nodes[index].name)
  assert.equal(new Set(names).size, 163)
  for (const name of ['head', 'jaw', 'eye.L', 'eye.R', 'finger5-3.L', 'finger1-3.R']) {
    assert.ok(names.includes(name), name)
  }
  assert.ok(gltf.nodes.every(node => node.mesh === undefined || node.skin === 0))
  for (const { attributes } of primitives) {
    const weights = gltf.accessors[attributes.WEIGHTS_0]
    const joints = gltf.accessors[attributes.JOINTS_0]
    assert.equal(weights.count, gltf.accessors[attributes.POSITION].count)
    assert.equal(weights.count, joints.count)
    assert.equal(weights.componentType, 5126)
    assert.equal(weights.type, 'VEC4')
    const view = gltf.bufferViews[weights.bufferView]
    const offset = jsonEnd + 8 + (view.byteOffset ?? 0) + (weights.byteOffset ?? 0)
    for (let i = 0; i < weights.count; i++) {
      let sum = 0
      for (let j = 0; j < 4; j++) {
        const value = file.readFloatLE(offset + i * (view.byteStride ?? 16) + j * 4)
        assert.ok(value >= 0 && value <= 1)
        sum += value
      }
      assert.ok(Math.abs(sum - 1) < 1e-5, 'Unnormalized skin weights')
    }
  }
})
