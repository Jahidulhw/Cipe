import test from 'node:test'
import assert from 'node:assert/strict'
import { Scene, Vector3 } from 'three'
import { door, furniture } from '../src/config.js'
import { addCoats } from '../src/models/coats.js'
import { addDesk } from '../src/models/desk.js'
import { woodFinishes } from '../src/models/finishes.js'

test('the coat pile covers most of the door in layers that never pass through each other', () => {
  const scene = new Scene()
  addCoats(scene)
  scene.updateMatrixWorld(true)
  const face = scene.children[0]
  const coats = face.children.filter(child => child.name === 'coat')
  assert.ok(coats.length >= 4)
  // Door-face coordinates: x across the door, z out of the wall.
  const piles = coats.map(coat => {
    const points = []
    coat.traverse(mesh => {
      if (!mesh.isMesh) return
      const position = mesh.geometry.attributes.position
      for (let i = 0; i < position.count; i++) {
        points.push(face.worldToLocal(mesh.localToWorld(new Vector3().fromBufferAttribute(position, i))))
      }
    })
    const xs = points.map(p => p.x)
    return { tier: coat.userData.tier, points, left: Math.min(...xs), right: Math.max(...xs),
      hem: Math.min(...points.map(p => p.y)) }
  })
  const all = piles.flatMap(pile => pile.points)
  for (const p of all) {
    assert.ok(Math.abs(p.x) < door.width / 2, 'coat hangs past the door edge')
    assert.ok(p.z > door.thickness / 2, 'coat passes into the door')
    assert.ok(p.y < door.height, 'coat rises above the door')
  }
  const out = Math.max(...all.map(p => p.z)) - door.thickness / 2
  assert.ok(out > 0.2 && out < 0.33, `pile sticks out ${out}`)
  assert.ok(Math.max(...piles.map(p => p.right)) - Math.min(...piles.map(p => p.left)) > 0.85 * door.width)
  // Most of the pile ends in uneven hems roughly 0.5 to 0.7 off the floor.
  const hems = piles.map(p => p.hem).filter(y => y < 1)
  assert.ok(hems.length >= piles.length - 1)
  assert.ok(Math.min(...hems) > 0.45 && Math.max(...hems) < 0.75, hems.join())
  assert.ok(Math.max(...hems) - Math.min(...hems) > 0.03)

  const cell = 0.015
  const key = p => Math.round(p.x / cell) + ',' + Math.round(p.y / cell)
  for (const a of piles) {
    for (const b of piles) {
      if (a === b) continue
      if (a.tier === b.tier) {
        if (a.left < b.left) assert.ok(a.right < b.left, 'coats in one tier overlap')
        continue
      }
      if (a.tier > b.tier) continue
      // b hangs in front of a wherever they share a patch of the door.
      const behind = new Map()
      for (const p of a.points) behind.set(key(p), Math.max(behind.get(key(p)) ?? -Infinity, p.z))
      for (const p of b.points) {
        if (behind.has(key(p))) assert.ok(p.z > behind.get(key(p)) - 0.004, 'a front coat cuts into one behind it')
      }
    }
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
