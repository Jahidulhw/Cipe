import assert from 'node:assert/strict'
import test from 'node:test'
import { Box3, PerspectiveCamera, Scene, Vector3 } from 'three'
import { computer, player } from '../src/config.js'
import { computerKey, createComputerView } from '../src/computer.js'
import { addDesk } from '../src/models/desk.js'
import { woodFinishes } from '../src/models/finishes.js'
import { batch } from '../src/models/kit.js'
import { parts } from '../src/story/replay.js'

const desk = new Scene()
addDesk(desk, woodFinishes(null))
batch(desk)
const screen = desk.children.find(obj => obj.material.name === 'PC screen')
const box = new Box3().setFromObject(screen)
const centre = box.getCenter(new Vector3())
centre.x = box.max.x

function setup(distance = 1.6) {
  const camera = new PerspectiveCamera(player.fov, 16 / 9, 0.02, 15)
  camera.rotation.order = 'YXZ'
  camera.position.copy(centre)
  camera.position.x -= distance
  camera.lookAt(centre)
  return { camera, view: createComputerView(camera, screen) }
}

test('the 2 m prompt targets the curved panel itself, not the frame or second display', () => {
  const { camera, view } = setup(2)
  assert.ok(view.inView())
  camera.position.x -= 0.001
  assert.equal(view.enter(), false)
  camera.position.x += 0.5
  for (const target of [
    new Vector3(centre.x, box.max.y + 0.005, centre.z),
    new Vector3(centre.x, centre.y, box.max.z + 0.02),
    new Vector3(centre.x - 0.2, centre.y, centre.z + 0.58),
  ]) {
    camera.lookAt(target)
    assert.equal(view.inView(), false)
  }
})

test('focus eases, fits the existing panel on resize and restores the original pose', () => {
  const { camera, view } = setup()
  camera.position.y = player.eyeHeight
  camera.position.z += 0.62
  camera.lookAt(centre)
  const before = camera.clone()
  assert.ok(view.enter())
  assert.equal(view.enter(), false)
  view.update(computer.ease / 2)
  assert.equal(view.focused, false)
  const middle = camera.position.clone()
  view.update(computer.ease)
  assert.ok(view.focused)
  assert.ok(middle.distanceTo(before.position.clone().lerp(camera.position, 0.5)) < 1e-6)
  for (const aspect of [4 / 3, 16 / 9, 21 / 9]) {
    camera.aspect = aspect
    const size = view.update(0)
    camera.updateMatrixWorld()
    const panel = new Box3()
    const points = screen.geometry.attributes.position
    for (let i = 0; i < points.count; i++) panel.expandByPoint(new Vector3().fromBufferAttribute(points, i).project(camera))
    assert.ok(Math.abs(panel.max.z) <= 1)
    assert.ok(Math.abs(Math.max(panel.max.x, panel.max.y) - computer.frame) < 1e-5)
    assert.ok(Math.abs(size.width - panel.max.x) < 1e-5)
    assert.ok(size.height < panel.max.y)
  }
  view.leave()
  view.update(computer.ease)
  assert.equal(view.active, false)
  assert.deepEqual(camera.position, before.position)
  assert.deepEqual(camera.quaternion.toArray(), before.quaternion.toArray())
  assert.equal(camera.zoom, before.zoom)
})

test('leaving during entry reverses smoothly from the current position', () => {
  const { camera, view } = setup()
  const start = camera.position.clone()
  view.enter()
  view.update(0.2)
  view.leave()
  const current = camera.position.clone()
  view.update(0)
  assert.deepEqual(camera.position, current)
  view.update(0.21)
  assert.deepEqual(camera.position, start)
  assert.equal(view.active, false)
})

test('O leaves the PC unless it is being typed, and Esc only steps out of a text box', () => {
  const box = { matches: selector => selector.includes('input') }, page = { matches: () => false }
  assert.equal(computerKey({ code: 'KeyO', target: page }), 'leave')
  assert.equal(computerKey({ code: 'KeyO', target: box }), null)
  assert.equal(computerKey({ code: 'KeyO', target: page, repeat: true }), null)
  assert.equal(computerKey({ code: 'KeyO', target: page, metaKey: true }), null, 'Cmd+O stays with the browser')
  assert.equal(computerKey({ code: 'Escape', target: page }), 'ignore')
  assert.equal(computerKey({ code: 'Escape', target: box }), 'blur')
  assert.equal(computerKey({ code: 'KeyE', target: page }), null)
})

test('the testing menu leaves O to the PC and gives every part its own key', () => {
  const keys = parts.map(part => part.key)
  assert.ok(!keys.includes('O'))
  assert.equal(new Set(keys).size, keys.length)
})
