import assert from 'node:assert/strict'
import { readFile } from 'node:fs/promises'
import test from 'node:test'
import { Box3, Group, PerspectiveCamera, Raycaster, Scene, Vector3 } from 'three'
import { GLTFLoader } from 'three/addons/loaders/GLTFLoader.js'
import { bodyPillow, door, furniture, hands, room } from '../src/config.js'
import { createItems } from '../src/items.js'
import { createCeilingLight } from '../src/lights.js'
import { addBed } from '../src/models/bed.js'
import { addPillow } from '../src/pillow.js'
import { floorSolids } from '../src/player.js'
import { createRoom } from '../src/room.js'

const file = await readFile(new URL('../public/models/bed.glb', import.meta.url))
const model = await new GLTFLoader().parseAsync(file.buffer.slice(file.byteOffset, file.byteOffset + file.length), '')
const exported = new Box3()

// The room, the bed and the pillow split off from it, as furnish() does.
function setup() {
  const scene = new Scene()
  createRoom(scene)
  const bedRoot = new Group()
  bedRoot.name = 'addBed'
  scene.add(bedRoot)
  addBed(bedRoot, { bed: model.scene.clone() })
  scene.updateMatrixWorld(true)
  const pillow = new Group()
  pillow.name = 'movablePillow'
  scene.add(pillow)
  bedRoot.traverse(part => { if (part.name.startsWith('PrintedPillow')) pillow.userData[part.name] = part })
  for (const part of Object.values(pillow.userData)) pillow.attach(part)
  exported.setFromObject(pillow, true)
  const camera = new PerspectiveCamera(69, 16 / 9, 0.02, 15)
  scene.add(camera)
  const log = { prompt: '', said: '', icons: [], selected: -1 }
  const ui = {
    hotbar(icons, selected) { log.icons = icons; log.selected = selected },
    prompt(text) { log.prompt = text },
    say(text) { log.said = text },
  }
  const renderer = { shadowMap: {} }
  const items = createItems({ scene, camera, renderer, ui, icon: item => `icon:${item.id}` })
  const item = addPillow(items, scene)
  return { scene, camera, items, item, log, bedRoot }
}

function aim(camera, from, to) {
  camera.position.set(...from)
  camera.lookAt(...to)
  camera.updateMatrixWorld(true)
}

const bounds = object => new Box3().setFromObject(object, true)
const settle = items => { for (let i = 0; i < 200; i++) items.update(0.02) }
const home = new Vector3(bodyPillow.spot.x, 1.05, -1.245)
// The middle of the item's body as it lies, bent or not: where a player aims.
const centre = item => {
  const sum = new Vector3(), v = new Vector3()
  let count = 0
  item.object.updateMatrixWorld(true)
  item.object.traverse(mesh => {
    if (!mesh.isMesh) return
    const position = mesh.geometry.attributes.position
    for (let k = 0; k < position.count; k++, count++) sum.add(v.fromBufferAttribute(position, k).applyMatrix4(mesh.matrixWorld))
  })
  return sum.divideScalar(count).toArray()
}

// Bin the item's surface into 3 cm columns and measure the lowest point of
// each above whatever lies below it. Nowhere may it dip in. Under the body of
// the item, away from its rounded rim, it must not float: any gap is only a
// soft bridge over a narrow crease, with a touching point within 7 cm.
function contact(scene, item) {
  scene.updateMatrixWorld(true)
  const solids = []
  scene.traverse(mesh => {
    if (mesh.isMesh && !mesh.material.transparent && !item.object.getObjectById(mesh.id)) solids.push(mesh)
  })
  const lowest = new Map()
  item.object.traverse(mesh => {
    if (!mesh.isMesh) return
    const p = mesh.geometry.attributes.position
    for (let i = 0; i < p.count; i++) {
      const v = new Vector3().fromBufferAttribute(p, i).applyMatrix4(mesh.matrixWorld)
      const key = `${Math.round(v.x / 0.03)},${Math.round(v.z / 0.03)}`
      if (!lowest.has(key) || lowest.get(key).y > v.y) lowest.set(key, v)
    }
  })
  // Seen from above, along and across the item: bending it down does not move these.
  const { min, max } = item.restBox
  const s = item.object.scale.x
  const frame = item.object.quaternion.clone().multiply(item.rest.clone().invert())
  const along = new Vector3(1, 0, 0).applyQuaternion(frame).setY(0).normalize()
  const across = new Vector3(0, 0, 1).applyQuaternion(frame).setY(0).normalize()
  const middle = new Vector3()
  for (const v of lowest.values()) middle.add(v)
  middle.divideScalar(lowest.size)
  const ray = new Raycaster()
  const cells = []
  for (const v of lowest.values()) {
    ray.set(new Vector3(v.x, v.y + 0.3, v.z), new Vector3(0, -1, 0))
    const hit = ray.intersectObjects(solids, false).find(h => h.point.y < v.y + 0.05)
    const offset = v.clone().sub(middle).setY(0)
    const inside = Math.abs(offset.dot(along)) < (max.x - min.x) * s * 0.36 &&
      Math.abs(offset.dot(across)) < (max.z - min.z) * s * 0.25
    cells.push({ v, gap: v.y - (hit ? hit.point.y : 0), inside })
  }
  const touching = cells.filter(cell => cell.gap < 0.012)
  let float = 0
  for (const cell of cells) {
    if (!cell.inside || cell.gap < 0.012) continue
    const near = touching.some(t => Math.hypot(t.v.x - cell.v.x, t.v.z - cell.v.z) < 0.07)
    if (!near) float = Math.max(float, cell.gap)
  }
  const dip = Math.min(...cells.map(cell => cell.gap))
  return { float, dip, touching: touching.length / cells.filter(cell => cell.inside).length }
}

test('the body pillow is 25% smaller and lies along the wall side of the bed without floating', () => {
  const { scene, item } = setup()
  const box = bounds(item.object)
  const length = box.max.x - box.min.x
  const exportedLength = exported.max.x - exported.min.x
  assert.ok(Math.abs(length / exportedLength - 0.75) < 0.02, `length ${length} of ${exportedLength}`)
  const bed = furniture.bed
  assert.ok(box.min.x > bed.x - bed.w / 2 && box.max.x < bed.x + bed.w / 2)
  assert.ok(box.min.z > -room.depth / 2 && box.max.z < bed.z, 'on the wall half of the bed')
  // Lying down, not propped up: its print faces the ceiling.
  const face = new Vector3(0, 1, 0).applyQuaternion(item.object.quaternion.clone().multiply(item.rest.clone().invert()))
  assert.ok(face.y > 0.9, 'lying down, not propped up')
  assert.ok(box.max.y < furniture.shelves.bottom)
  const { float, dip } = contact(scene, item)
  assert.ok(float < 0.012, `floats ${float} above the bedding`)
  assert.ok(dip > -0.004, `sinks ${-dip} into the bedding`)
})

test('looking at the pillow within reach offers it, and E puts it in hand and the hotbar', () => {
  const { camera, items, item, log } = setup()
  aim(camera, [home.x + 0.3, 1.5, 0.2], centre(item))
  items.update(0.016)
  assert.equal(log.prompt, 'Pick up')
  assert.equal(items.isHolding(), false)
  assert.equal(items.interact(), true)
  assert.equal(items.holding, 'pillow')
  assert.deepEqual(items.slots(), ['pillow', null, null, null, null])
  assert.equal(log.selected, 0)
  assert.equal(log.icons[0], 'icon:pillow')
  assert.equal(item.state, 'held')
  items.update(0.016)
  assert.equal(log.prompt, '')
})

test('the pillow is out of reach from across the room, so E falls through to the light switch', () => {
  const { scene, camera, items, item } = setup()
  aim(camera, [home.x + 2.4, 1.5, 0.6], centre(item))
  assert.ok(camera.position.distanceTo(home) > hands.reach)
  items.update(0.016)
  assert.equal(items.interact(), false)
  // From the door, facing the switch, E is not taken by the pillow.
  const light = createCeilingLight(scene)
  aim(camera, [-room.width / 2 + 0.6, 1.5, door.switchZ], [-room.width / 2, 1.135, door.switchZ])
  assert.equal(items.interact(), false)
  assert.ok(light.reachable(camera))
})

test('number keys and the wheel choose a slot, and the same number again puts the item away', () => {
  const { camera, items, item } = setup()
  aim(camera, [home.x + 0.3, 1.5, 0.2], centre(item))
  items.interact()
  items.select(0)
  assert.equal(items.holding, null)
  assert.equal(item.state, 'stowed')
  assert.equal(item.object.parent, null)
  items.select(0)
  assert.equal(items.holding, 'pillow')
  items.cycle(1)
  assert.equal(items.selected, 1)
  assert.equal(items.isHolding(), false)
  items.cycle(-1)
  assert.equal(items.holding, 'pillow')
  items.cycle(-1)
  assert.equal(items.selected, 4)
  items.select(2)
  items.select(0)
  assert.equal(items.holding, 'pillow')
})

// Where a thrown pillow ended up: on the bed, or on the floor clear of the
// walls and every piece of furniture, never floating or sunk in.
function landedOnFloorOrBed(scene, item, label) {
  const box = bounds(item.object)
  assert.ok(box.min.x > -room.width / 2 && box.max.x < room.width / 2, `${label}: through a side wall`)
  assert.ok(box.min.z > -room.depth / 2 && box.max.z < room.depth / 2, `${label}: through an end wall`)
  const bed = furniture.bed
  const onBed = box.min.y > 0.5
  if (onBed) {
    assert.ok(box.min.x > bed.x - bed.w / 2 && box.max.x < bed.x + bed.w / 2 &&
      box.min.z > bed.z - bed.d / 2 && box.max.z < bed.z + bed.d / 2, `${label}: off the edge of the bed`)
  } else {
    assert.ok(box.min.y < 0.02, `${label}: not on the floor, bottom at ${box.min.y}`)
    for (const solid of floorSolids) {
      const apart = box.max.x <= solid.x - solid.w / 2 || box.min.x >= solid.x + solid.w / 2 ||
        box.max.z <= solid.z - solid.d / 2 || box.min.z >= solid.z + solid.d / 2
      assert.ok(apart, `${label}: on or under furniture at ${solid.x}, ${solid.z}`)
    }
  }
  const { float, dip } = contact(scene, item)
  assert.ok(float < 0.012, `${label}: floats ${float}`)
  assert.ok(dip > -0.004, `${label}: sinks ${-dip}`)
  return onBed ? 'bed' : 'floor'
}

function pickUp(camera, items, item) {
  items.reset()
  aim(camera, [home.x + 0.3, 1.5, 0.2], centre(item))
  assert.ok(items.interact())
}

test('dropping the pillow throws it in an arc, and it lands on the floor ahead', () => {
  const { scene, camera, items, item } = setup()
  pickUp(camera, items, item)
  aim(camera, [0, 1.57, 0.4], [1, 1.57, 0.4])
  assert.equal(items.drop(), true)
  assert.equal(items.holding, null)
  assert.equal(item.state, 'falling')
  const start = item.object.position.clone()
  items.update(0.08)
  assert.ok(item.object.position.y > start.y, 'rises at first')
  assert.ok(item.object.position.x > start.x, 'flies forward')
  settle(items)
  assert.equal(item.state, 'placed')
  assert.equal(landedOnFloorOrBed(scene, item, 'ahead'), 'floor')
  // And it can be picked up again from there.
  const spot = item.object.position
  aim(camera, [spot.x - 0.8, 1.5, spot.z], spot.toArray())
  items.update(0.02)
  assert.equal(items.interact(), true)
})

test('thrown hard at a wall, the pillow bounces back and lands inside the room', () => {
  const { scene, camera, items, item } = setup()
  pickUp(camera, items, item)
  aim(camera, [-0.2, 1.5, 0.6], [-0.2, 1.6, room.depth / 2])
  items.drop()
  const flight = item.fall.path
  assert.ok(flight.every(p => Math.abs(p.x) < room.width / 2 && Math.abs(p.z) < room.depth / 2 && p.y < room.height))
  settle(items)
  assert.equal(landedOnFloorOrBed(scene, item, 'wall'), 'floor')
})

test('thrown at any furniture but the bed, it bounces off and lands on the floor', () => {
  const { scene, camera, items, item } = setup()
  const throws = {
    desk: [[0.3, 1.5, 0.2], [1.75, 0.8, 0.15]],
    'desk top': [[1.0, 1.6, 0.15], [1.6, 0.76, 0.15]],
    chair: [[-0.3, 1.5, 0.15], [0.85, 0.6, 0.15]],
    dresser: [[1.1, 1.5, 0.1], [1.19, 0.8, -1.2]],
    mirror: [[1.2, 1.5, -0.48], [1.2, 1.63, -1.33]],
    curtain: [[0.6, 1.5, 0.15], [2.1, 1.2, 0.15]],
    ceiling: [[0.4, 1.5, 0.3], [0.5, 2.7, 0.2]],
    shelves: [[-0.9, 1.5, -0.3], [-2.0, 1.6, -0.6]],
  }
  for (const [name, [from, to]] of Object.entries(throws)) {
    pickUp(camera, items, item)
    aim(camera, from, to)
    items.drop()
    settle(items)
    const where = landedOnFloorOrBed(scene, item, name)
    if (name !== 'shelves') assert.equal(where, 'floor', `${name} should end on the floor`)
  }
})

test('thrown onto the bed, the pillow lands on the bedding without floating', () => {
  const { scene, camera, items, item } = setup()
  for (const to of [[-1.0, 0.7, -0.6], [-0.5, 0.7, -0.9], [-1.6, 0.7, -0.5]]) {
    pickUp(camera, items, item)
    aim(camera, [-0.4, 1.5, 0.5], to)
    items.drop()
    settle(items)
    assert.equal(landedOnFloorOrBed(scene, item, `bed ${to}`), 'bed')
  }
})

test('dropped back on its spot, the pillow settles exactly where it started', () => {
  const { camera, items, item } = setup()
  const start = bounds(item.object)
  const pose = items.restingPose('pillow', bodyPillow.spot.x, bodyPillow.spot.z, 0, 'bed')
  assert.ok(pose.position.distanceTo(item.object.position) < 1e-9)
  aim(camera, [home.x + 0.3, 1.5, 0.2], centre(item))
  items.interact()
  items.reset()
  const back = bounds(item.object)
  assert.ok(back.min.distanceTo(start.min) < 1e-6 && back.max.distanceTo(start.max) < 1e-6)
})

test('reset returns every item to its spot and empties the hands', () => {
  const { camera, items, item } = setup()
  const start = bounds(item.object)
  aim(camera, [home.x + 0.3, 1.5, 0.2], centre(item))
  items.interact()
  aim(camera, [0.3, 1.5, 0.5], [1.3, 1, -0.3])
  items.drop()
  items.update(0.05)
  items.reset() // mid-flight
  assert.equal(item.state, 'placed')
  aim(camera, [home.x + 0.3, 1.5, 0.2], centre(item))
  items.interact()
  items.reset()
  assert.equal(items.holding, null)
  assert.deepEqual(items.slots(), [null, null, null, null, null])
  const back = bounds(item.object)
  assert.ok(back.min.distanceTo(start.min) < 1e-6 && back.max.distanceTo(start.max) < 1e-6)
})
