import test from 'node:test'
import assert from 'node:assert/strict'
import { Box3, Scene } from 'three'
import { door, furniture } from '../src/config.js'
import { addCoats } from '../src/models/coats.js'
import { addDesk } from '../src/models/desk.js'
import { woodFinishes } from '../src/models/finishes.js'

test('the three garments, including sleeves and cuffs, hang clear of each other', () => {
  const scene = new Scene()
  addCoats(scene)
  scene.updateMatrixWorld(true)
  const face = scene.children[0]
  const coats = face.children.filter(child => child.isGroup)
    .map(coat => new Box3().setFromObject(coat, true))
    .sort((a, b) => a.min.z - b.min.z)
  assert.equal(coats.length, 3)
  assert.ok(coats[0].min.z > door.z - door.width / 2)
  assert.ok(coats[2].max.z < door.z + door.width / 2)
  for (let i = 1; i < coats.length; i++) {
    assert.ok(coats[i - 1].max.z < coats[i].min.z)
  }
})

test('each desk lead runs from a device to its own plug below the desktop', () => {
  const scene = new Scene()
  addDesk(scene, woodFinishes(null))
  scene.updateMatrixWorld(true)
  const solids = []
  const leads = []
  scene.traverse(mesh => {
    if (!mesh.isMesh) return
    const { geometry } = mesh
    if (geometry.type === 'TubeGeometry') {
      const { path } = geometry.parameters
      const start = mesh.localToWorld(path.getPoint(0))
      const end = mesh.localToWorld(path.getPoint(1))
      if (start.y > furniture.desk.h && end.y < furniture.desk.h) leads.push({ start, end })
    } else {
      geometry.computeBoundingBox()
      solids.push(mesh)
    }
  })

  const contact = point => solids.find(mesh =>
    mesh.geometry.boundingBox.containsPoint(mesh.worldToLocal(point.clone())))
  assert.equal(leads.length, 5) // headset, keyboard, mouse and two displays
  const plugs = new Set()
  for (const { start, end } of leads) {
    assert.ok(contact(start), 'device end is floating')
    const plug = contact(end)
    assert.ok(plug, 'tower end is floating')
    plugs.add(plug)
  }
  assert.equal(plugs.size, leads.length)
})
