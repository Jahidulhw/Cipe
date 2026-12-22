import assert from 'node:assert/strict'
import { readFileSync } from 'node:fs'
import test from 'node:test'
import { Box3, Scene } from 'three'
import { furniture } from '../src/config.js'
import { addDesk } from '../src/models/desk.js'
import { woodFinishes } from '../src/models/finishes.js'
import { batch } from '../src/models/kit.js'
import { staticParts, bakedVisibility } from '../src/models/staticLight.js'

const { desk, chair } = furniture
const bounds = object => new Box3().setFromObject(object, true)

test('the extended tray holds both input devices and clears the chair and desk fascia', () => {
  const scene = new Scene()
  addDesk(scene, woodFinishes(null))
  const tray = scene.getObjectByName('pull-out tray')
  const surface = desk.h - desk.tray.drop
  const extent = bounds(tray)
  const front = desk.x - desk.d * desk.depthScale / 2
  assert.ok(Math.abs(extent.min.x - (front - desk.tray.extension)) < 0.001)
  assert.ok(extent.min.x > chair.x + chair.d / 2)
  assert.ok(extent.max.y < desk.h - 0.039)
  for (const name of ['keyboard', 'wrist rest']) {
    const device = bounds(tray.getObjectByName(name))
    assert.ok(Math.abs(device.min.y - surface) < 0.003, name)
    // The rear of the mat is tucked under the lip, as in the side view.
    assert.ok(device.max.x <= extent.max.x && device.min.x < front, name)
    assert.ok(device.min.x >= extent.min.x && device.min.z >= extent.min.z && device.max.z <= extent.max.z)
  }
})

test('the two displays fit below the shelf and the front row sits on the worn desktop', () => {
  const scene = new Scene()
  addDesk(scene, woodFinishes(null))
  const top = scene.getObjectByName('desktop')
  const [main, angled] = ['curved display', 'angled display'].map(name => top.getObjectByName(name))
  assert.ok(angled.rotation.y < -0.45)
  assert.ok(bounds(main).max.z < bounds(angled).min.z)
  assert.ok(bounds(main).max.y < desk.h + desk.shelf.height - 0.026)
  let left = -Infinity
  for (const name of ['green bottle', 'iced tea', 'noodle bowl', 'red controller', 'white handheld']) {
    const box = bounds(top.getObjectByName(name))
    assert.ok(Math.abs(box.min.y - desk.h) < 0.004, name)
    assert.ok(box.min.x >= desk.x - desk.d * desk.depthScale / 2, name)
    assert.ok(box.min.z > left, name)
    left = box.max.z
  }
})

test('desk visibility matches the current geometry and survives batching', () => {
  const data = readFileSync(new URL('../public/light/desk.bin', import.meta.url))
  const deskLight = data.buffer.slice(data.byteOffset, data.byteOffset + data.byteLength)
  const scene = new Scene()
  addDesk(scene, { ...woodFinishes(null), deskLight })
  const light = bakedVisibility(staticParts(scene.children[0]), deskLight)
  assert.ok(light, 'rebake public/light/desk.bin')
  assert.ok(light.some(value => value < 32) && light.some(value => value > 220))
  batch(scene)
  for (const { geometry, material } of scene.children) {
    if (material.vertexColors) assert.ok(geometry.attributes.color.array.every(Number.isFinite))
  }
})
