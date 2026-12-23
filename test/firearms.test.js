import test from 'node:test'
import assert from 'node:assert/strict'
import { Box3, Group, PerspectiveCamera, Scene, Vector3 } from 'three'
import { createAction } from '../src/firearms/action.js'
import { catalog } from '../src/firearms/catalog.js'
import { createFirearmModel } from '../src/firearms/models.js'
import { createLocker } from '../src/firearms/locker.js'
import { createPose } from '../src/firearms/pose.js'
import { createItems } from '../src/items.js'

function advance(gun, seconds, dt = 1 / 60) {
  let shots = 0
  for (let i = 0; i < Math.round(seconds / dt); i++) shots += gun.update(dt)
  return shots
}

for (const spec of catalog) {
  test(spec.name + ' has a finite, lit mesh and a separate moving assembly', () => {
    const model = createFirearmModel(spec)
    const box = new Box3().setFromObject(model, true)
    const size = box.getSize(new Vector3())
    assert.ok(size.x > size.y && size.y > size.z && size.z > 0.02)
    assert.ok(Math.abs(box.max.x - spec.muzzle / 1000) < 0.005)
    assert.ok(model.getObjectByName('cycle').children.length)
    model.traverse((m) => {
      if (m.isMesh) assert.ok(m.material.isMeshStandardMaterial)
    })
  })

  test(spec.name + ' respects its trigger, empties, reloads and conserves ammo', () => {
    const gun = createAction(spec)
    const pellets = spec.pellets ?? 1
    assert.equal(gun.reload(), false)
    gun.press()
    assert.equal(gun.update(0.016), pellets)
    const extra = advance(gun, 0.5)
    if (spec.mode === 'Auto') assert.equal(extra, Math.floor(0.5 / spec.interval))
    else assert.equal(extra, spec.mode === '3-round burst' ? 2 : 0)
    gun.release()
    advance(gun, 2)
    for (let i = 0; i < spec.capacity && gun.loaded; i++) {
      const before = gun.loaded
      gun.press()
      gun.release()
      advance(gun, 1.5)
      assert.equal(before - gun.loaded, Math.min(before, spec.mode === '3-round burst' ? 3 : 1))
    }
    assert.equal(gun.loaded, 0)
    assert.equal(gun.press(), 'empty')
    assert.equal(advance(gun, 1), 0)
    const reserve = gun.spare
    assert.equal(gun.reload(), true)
    gun.update(spec.reload * 0.9)
    assert.equal(gun.loaded, 0)
    gun.update(spec.reload * 0.1)
    assert.equal(gun.loaded, spec.singleLoad ? 1 : spec.capacity)
    if (spec.singleLoad) {
      gun.press()
      assert.equal(gun.update(0.01), pellets)
      assert.equal(gun.reloading, false)
      assert.equal(gun.spare, reserve - 1)
    } else {
      assert.equal(gun.loaded + gun.spare, reserve)
    }
  })
}

test('automatic cadence is independent of frame rate, and cancel stops a burst or reload', () => {
  for (const spec of catalog.filter((s) => s.mode === 'Auto')) {
    const samples = [20, 30, 60, 144].map((fps) => {
      const gun = createAction(spec)
      gun.press()
      gun.update(0)
      return advance(gun, 1, 1 / fps)
    })
    assert.deepEqual(samples, Array(4).fill(Math.floor(1 / spec.interval)))
  }
  const gun = createAction(catalog.find((s) => s.mode === '3-round burst'))
  gun.press()
  gun.update(0.01)
  gun.cancel()
  assert.equal(advance(gun, 1), 0)
  assert.ok(gun.reload())
  gun.cancel()
  advance(gun, 5)
  assert.equal(gun.loaded, gun.spec.capacity - 1)
})

test('the locker and hotbar share unique items and preserve ammunition across view and slot changes', () => {
  const scene = new Scene(),
    camera = new PerspectiveCamera(69, 1.6, 0.02, 15)
  const grip = new Group()
  const ui = { hotbar() {}, prompt() {}, say() {} }
  const renderer = { shadowMap: {}, render() {}, clearDepth() {} }
  const items = createItems({ scene, camera, renderer, grip, ui, icon: (item) => item.id })
  const pose = createPose()
  const locker = createLocker(items, pose.place)
  for (const spec of catalog) {
    assert.ok(locker.equip(spec))
    const gun = locker.current()
    gun.press()
    const fired = gun.update(0.03)
    pose.update(items.item(spec.id), gun, 0.03, false, fired, camera, grip)
    items.render()
    assert.ok(items.item(spec.id).object.position.toArray().every(Number.isFinite))
    assert.equal(grip.children.length, 1)
    assert.ok(locker.equip(spec))
    assert.equal(items.slots().filter((id) => id === spec.id).length, 1)
    assert.ok(locker.store(spec.id))
    assert.equal(grip.children.length, 0)
    assert.ok(locker.equip(spec))
    assert.equal(locker.current().loaded, spec.capacity - 1)
    locker.store(spec.id)
  }
  for (const spec of catalog.slice(0, 5)) assert.ok(locker.equip(spec))
  const slots = items.slots()
  assert.equal(locker.equip(catalog[5]), false)
  assert.deepEqual(slots, items.slots())
  items.reset()
  assert.equal(items.holding, null)
  assert.ok(catalog.every((spec) => locker.state(spec.id) === 'stored'))
})

test('manual actions finish their cycle before accepting the first round', () => {
  for (const spec of catalog.filter((s) => s.singleLoad || s.mode === 'Bolt')) {
    const gun = createAction(spec)
    gun.press()
    gun.update(0.01)
    gun.release()
    assert.ok(gun.reload())
    gun.update(spec.interval * 0.75)
    assert.equal(gun.progress, 0)
    gun.update(spec.interval * 0.25 + spec.reload * 0.5)
    assert.ok(Math.abs(gun.progress - 0.5) < 1e-6)
    assert.equal(gun.loaded, spec.capacity - 1)
    gun.update(spec.reload * 0.5)
    assert.equal(gun.loaded, spec.capacity)
    assert.equal(gun.spare, spec.capacity * 3 - 1)
  }
})

test('an interrupted burst cannot create ammo on a partial final burst or an empty reload', () => {
  const gun = createAction(catalog.find((s) => s.mode === '3-round burst'))
  gun.press()
  gun.update(0.01)
  gun.cancel()
  advance(gun, 0.4)
  let count = 1
  for (let i = 0; i < 4; i++) {
    for (let j = 0; j < 9; j++) {
      gun.press()
      gun.release()
      count += advance(gun, 1)
    }
    assert.equal(gun.loaded, 0)
    assert.equal(gun.reload(), i < 3)
    advance(gun, 3)
  }
  assert.equal(gun.spare, 0)
  assert.equal(count, 4 * gun.spec.capacity)
  assert.equal(gun.press(), 'empty')
  gun.reset()
  assert.equal(gun.loaded, gun.spec.capacity)
  assert.equal(gun.spare, 3 * gun.spec.capacity)
})

test('dropped and falling guns can return to the same locker without leaving copies in the scene', () => {
  const scene = new Scene()
  const camera = new PerspectiveCamera(69, 1.6, 0.02, 15)
  camera.position.set(-0.65, 1.2, 0.45)
  const ui = { hotbar() {}, prompt() {}, say() {} }
  const renderer = { shadowMap: {}, render() {}, clearDepth() {} }
  const items = createItems({ scene, camera, renderer, ui, icon: (item) => item.id })
  const locker = createLocker(items, createPose().place)
  const spec = catalog.find((s) => s.mode === 'Bolt')
  locker.equip(spec)
  const gun = items.item(spec.id)
  assert.ok(items.drop())
  assert.ok(items.moving)
  locker.store(spec.id)
  assert.equal(items.moving, false)
  assert.equal(gun.object.parent, null)
  locker.equip(spec)
  items.drop()
  for (let i = 0; items.moving && i < 180; i++) items.update(0.05, { active: false })
  assert.equal(gun.state, 'placed')
  assert.equal(gun.object.parent, scene)
  assert.ok(locker.equip(spec))
  assert.equal(gun.state, 'held')
  assert.equal(items.slots().filter(Boolean).length, 1)
  assert.equal(scene.getObjectById(gun.object.id), undefined)
})

test("the room's hotbar holds exactly the guns equipped in the shop, without changing what is in hand", () => {
  const scene = new Scene(),
    camera = new PerspectiveCamera(69, 1.6, 0.02, 15)
  const ui = { hotbar() {}, prompt() {}, say() {} }
  const renderer = { shadowMap: {}, render() {}, clearDepth() {} }
  const items = createItems({ scene, camera, renderer, grip: new Group(), ui, icon: (item) => item.id })
  const locker = createLocker(items, createPose().place)
  assert.deepEqual(locker.sync(['vale', 'moraine']), [])
  assert.deepEqual(items.slots().filter(Boolean), ['vale', 'moraine'])
  assert.equal(items.holding, null, 'equipping in the shop puts nothing in hand')
  items.equip('moraine')
  locker.sync(['moraine', 'summit'])
  assert.deepEqual(items.slots().filter(Boolean).sort(), ['moraine', 'summit'])
  assert.equal(items.holding, 'moraine')
  assert.equal(locker.state('vale'), 'stored')
  assert.deepEqual(locker.sync(catalog.map((spec) => spec.id)).length, catalog.length - 5, 'five slots at most')
})
