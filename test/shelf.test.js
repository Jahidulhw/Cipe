import test from 'node:test'
import { readFileSync } from 'node:fs'
import { shelfParts } from '../src/models/shelfLight.js'
import assert from 'node:assert/strict'
import { Box3, Scene } from 'three'
import { furniture, room } from '../src/config.js'
import { addShelf } from '../src/models/shelf.js'
import { batch } from '../src/models/kit.js'

test('the 4–3–4 shelf layout fits all eleven displays and the three top plushies', () => {
  const scene = new Scene()
  const data = readFileSync(new URL('../public/light/shelf.bin', import.meta.url))
  const shelfLight = data.buffer.slice(data.byteOffset, data.byteOffset + data.byteLength)
  addShelf(scene, { shelfLight })
  const unit = scene.children[0]
  const { count, stamp } = shelfParts(unit)
  assert.equal(data.readUInt32LE(0), stamp, 'The shelf lighting needs to be rebaked')
  assert.equal(data.length, count + 4)
  const rows = unit.children.filter((o) => o.name === 'cubby')
  const panels = unit.children.filter((o) => o.geometry?.type === 'PlaneGeometry' && !o.material.transparent)
  const columns = [-1, 0, 1].map((sign) => rows.filter((row) => Math.sign(row.position.x) === sign))
  assert.deepEqual(
    columns.map((column) => column.length),
    [4, 3, 4],
  )
  assert.equal(panels.length, rows.length)
  const top = unit.getObjectByName('shelfTop')
  assert.equal(top.children.filter((o) => o.isGroup).length, 3)
  const pikachu = top.getObjectByName('Pikachu')
  assert.ok(pikachu?.userData.plush && pikachu.position.x > 0)
  const pair = columns[0][2]
  const marios = pair.children.filter((item) => item.name === 'Mario' && item.userData.plush)
  assert.equal(marios.length, 2)
  assert.ok(pair.getObjectByName('Steve').position.x < marios[0].position.x)
  assert.ok(pair.getObjectByName('Redstone Ore').position.x > marios[1].position.x)
  const [lowerBooks, , upperBooks] = columns[2]
  for (let i = 1; i <= 3; i++) assert.ok(lowerBooks.getObjectByName('Death Note ' + i))
  for (let i = 1; i <= 8; i++) assert.ok(lowerBooks.getObjectByName('Chainsaw Man ' + i))
  for (let i = 10; i <= 12; i++) assert.ok(upperBooks.getObjectByName('Chainsaw Man ' + i))
  unit.updateMatrixWorld()
  assert.ok(new Box3().setFromObject(top, true).max.y < room.height)

  // Compare the opaque contents to the openings in cabinet coordinates.
  unit.position.set(0, 0, 0)
  unit.rotation.y = 0
  unit.updateMatrixWorld()
  for (const row of rows) {
    const panel = panels.find(
      (o) =>
        o.position.x === row.position.x &&
        Math.abs(o.position.y - o.geometry.parameters.height / 2 - row.position.y) < 1e-6,
    )
    const { width, height } = panel.geometry.parameters
    const contents = new Box3()
    row.traverse((o) => {
      if (!o.isMesh || o.material.transparent) return
      contents.expandByObject(o, true)
    })
    const { min, max } = contents
    assert.ok(!contents.isEmpty())
    assert.ok(min.x >= row.position.x - width / 2 && max.x <= row.position.x + width / 2)
    assert.ok(Math.abs(min.y - row.position.y) < 0.001 && max.y <= row.position.y + height)
    assert.ok(min.z >= panel.position.z - 0.001 && max.z <= furniture.shelves.d / 2)
  }
  batch(scene)
  for (const mesh of scene.children) {
    assert.ok(mesh.geometry.attributes.color?.array.every(Number.isFinite) ?? !mesh.material.vertexColors)
  }
})
