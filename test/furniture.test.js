import test from 'node:test'
import assert from 'node:assert/strict'
import { Scene, Vector3 } from 'three'
import { door, furniture } from '../src/config.js'
import { addCoats } from '../src/models/coats.js'
import { addDesk } from '../src/models/desk.js'
import { woodFinishes } from '../src/models/finishes.js'

test('the three coats stay on the door and overlap without passing through each other', () => {
  const scene = new Scene()
  addCoats(scene)
  scene.updateMatrixWorld(true)
  const face = scene.children[0]
  const coats = face.children.filter(child => child.isGroup)
  assert.equal(coats.length, 3)
  // Door-face coordinates: x across the door, z out of the wall.
  const local = coats.map(coat => {
    const points = []
    coat.traverse(mesh => {
      if (!mesh.isMesh) return
      const position = mesh.geometry.attributes.position
      for (let i = 0; i < position.count; i++) {
        points.push(face.worldToLocal(mesh.localToWorld(new Vector3().fromBufferAttribute(position, i))))
      }
    })
    return points
  }).sort((a, b) => Math.min(...a.map(p => p.x)) - Math.min(...b.map(p => p.x)))
  for (const points of local) {
    for (const p of points) {
      assert.ok(Math.abs(p.x) < door.width / 2, 'coat hangs past the door edge')
      assert.ok(p.z > door.thickness / 2, 'coat passes into the door')
    }
  }
  // Where two coats share a patch of the door, the one on the right is in front.
  const cell = 0.015
  const key = p => Math.round(p.x / cell) + ',' + Math.round(p.y / cell)
  for (let i = 1; i < local.length; i++) {
    const back = new Map()
    for (const p of local[i - 1]) back.set(key(p), Math.max(back.get(key(p)) ?? -Infinity, p.z))
    let shared = 0
    for (const p of local[i]) {
      if (!back.has(key(p))) continue
      shared++
      assert.ok(p.z > back.get(key(p)) - 0.004, `coat ${i} cuts into coat ${i - 1}`)
    }
    assert.ok(shared > 0, 'neighbouring coats should overlap a little')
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
