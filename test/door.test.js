import assert from 'node:assert/strict'
import test from 'node:test'
import { Box3, Group, PerspectiveCamera, Scene, Vector3 } from 'three'
import { door, furniture, room } from '../src/config.js'
import { createDoorControl } from '../src/door.js'
import { obstacles } from '../src/items.js'
import { addCoats } from '../src/models/coats.js'
import { constrain, doorSolid, floorSolids } from '../src/player.js'
import { createRoom } from '../src/room.js'

function setup() {
  const scene = new Scene()
  createRoom(scene)
  const coats = new Group()
  coats.name = 'addCoats'
  scene.add(coats)
  addCoats(coats, {})
  scene.updateMatrixWorld(true)
  const obstacle = obstacles.find(box => box.name === 'coats')
  const control = createDoorControl(scene, { solid: doorSolid, obstacle })
  return { scene, control, obstacle }
}

const worldOf = (scene, name) => scene.getObjectByName(name).getWorldPosition(new Vector3())
const pointsOf = object => {
  const points = []
  object.updateMatrixWorld(true)
  object.traverse(mesh => {
    if (!mesh.isMesh) return
    const position = mesh.geometry.attributes.position
    for (let k = 0; k < position.count; k++) points.push(new Vector3().fromBufferAttribute(position, k).applyMatrix4(mesh.matrixWorld))
  })
  return points
}

test('the door hinges on the corner side and its knob is on the bed side', () => {
  const { scene, control } = setup()
  control.set(false)
  scene.updateMatrixWorld(true)
  const hinge = worldOf(scene, 'doorLeaf')
  assert.ok(Math.abs(hinge.z - (door.z + door.width / 2)) < 1e-6, 'hinge at the +Z edge of the opening')
  const knobs = []
  scene.getObjectByName('doorLeaf').traverse(node => { if (node.name === 'hardware') knobs.push(node.getWorldPosition(new Vector3())) })
  assert.equal(knobs.length, 2, 'a knob on each face')
  for (const knob of knobs) assert.ok(knob.z < door.z - door.width / 2 + 0.1, 'knob by the free edge, towards the bed')
  control.set(false)
})

test('closed, the door box is the coats box it replaces', () => {
  const { control, obstacle } = setup()
  control.set(false)
  assert.ok(Math.abs(doorSolid.x - (-room.width / 2 + 0.165)) < 1e-6)
  assert.ok(Math.abs(doorSolid.z - door.z) < 1e-6)
  assert.equal(doorSolid.angle, 0)
  assert.ok(obstacle.bottom > 0.4, 'thrown items pass under the coats when closed')
})

test('open, the door swings into the room and the coats swing with it, clear of the walls and the case', () => {
  const { scene, control, obstacle } = setup()
  const before = new Box3().setFromObject(scene.getObjectByName('addCoats'), true)
  control.set(true)
  scene.updateMatrixWorld(true)
  const coats = scene.getObjectByName('addCoats')
  assert.equal(coats.parent.name, 'doorLeaf', 'the coats hang on the leaf')
  const after = new Box3().setFromObject(coats, true)
  assert.ok(after.max.x > before.max.x + 0.3, 'swung out into the room')
  const wall = room.depth / 2 - room.baseDepth
  const hardCase = furniture.hardCase
  for (const p of pointsOf(coats)) {
    assert.ok(p.z < wall, `coat at z ${p.z.toFixed(3)} through the corner wall`)
    assert.ok(p.x > -room.width / 2 - 0.01, 'coat behind the door wall')
  }
  const leaf = pointsOf(scene.getObjectByName('doorLeaf'))
  for (const p of leaf) assert.ok(p.z < wall + 1e-3, 'leaf through the corner wall')
  // The leaf clears the case on the floor by the corner.
  const caseTop = 0.25
  for (const p of leaf) {
    const inCase = Math.abs(p.x - hardCase.x) < hardCase.w / 2 && Math.abs(p.z - hardCase.z) < hardCase.d / 2 && p.y < caseTop
    assert.ok(!inCase, `leaf meets the case at ${p.toArray().map(n => n.toFixed(2))}`)
  }
  assert.equal(obstacle.bottom, 0, 'thrown items bounce off the open leaf down to the floor')
  control.set(false)
})

test('the open door pushes the player aside and the closed door lets them stand where it swung', () => {
  const { control } = setup()
  // Where the free edge of the leaf ends up when it is open.
  const along = door.width * 0.85, out = 0.1
  const spot = new Vector3(
    -room.width / 2 + door.hingeDepth + Math.sin(door.open) * along + Math.cos(door.open) * out, 0,
    door.z + door.width / 2 - Math.cos(door.open) * along + Math.sin(door.open) * out)
  control.set(false)
  const free = { x: spot.x, z: spot.z }
  constrain(free, floorSolids)
  assert.ok(Math.hypot(free.x - spot.x, free.z - spot.z) < 1e-6, 'nothing there while closed')
  control.set(true)
  const pushed = { x: spot.x, z: spot.z }
  constrain(pushed, floorSolids)
  assert.ok(Math.hypot(pushed.x - spot.x, pushed.z - spot.z) > 0.1, 'pushed out of the swung door')
  control.set(false)
})

test('E reaches the door only when looking at it from nearby', () => {
  const { control } = setup()
  control.set(false)
  const camera = new PerspectiveCamera()
  camera.position.set(-1.2, 1.57, door.z)
  camera.lookAt(-room.width / 2, 1.2, door.z)
  camera.updateMatrixWorld(true)
  assert.ok(control.inView(camera), 'looking at the door')
  camera.lookAt(-room.width / 2, 1.2, -1)
  camera.updateMatrixWorld(true)
  assert.ok(!control.inView(camera), 'looking at the bed wall')
  camera.position.set(1.5, 1.57, door.z)
  camera.lookAt(-room.width / 2, 1.2, door.z)
  camera.updateMatrixWorld(true)
  assert.ok(!control.inView(camera), 'too far, from the desk')
})
