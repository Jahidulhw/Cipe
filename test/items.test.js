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
const home = new Vector3(...bodyPillow.position)

test('the body pillow is 25% smaller and rests along the wall side of the bed without clipping', () => {
  const { scene, item } = setup()
  const box = bounds(item.object)
  const length = box.max.x - box.min.x
  const exportedLength = exported.max.x - exported.min.x
  assert.ok(Math.abs(length / exportedLength - 0.75) < 0.02, `length ${length} of ${exportedLength}`)
  const bed = furniture.bed
  assert.ok(box.min.x > bed.x - bed.w / 2 && box.max.x < bed.x + bed.w / 2)
  assert.ok(box.min.z > -room.depth / 2 && box.max.z < bed.z, 'on the wall half of the bed')
  assert.ok(box.max.y - box.min.y < 0.2, 'lying down, not propped up')
  assert.ok(box.max.y < furniture.shelves.bottom)

  // Every point of the case sits on or above the bedding below it, and part of it touches.
  const bedding = []
  scene.getObjectByName('addBed').traverse(mesh => mesh.isMesh && !mesh.material.transparent && bedding.push(mesh))
  const ray = new Raycaster()
  const gaps = []
  item.object.traverse(mesh => {
    if (!mesh.isMesh) return
    const p = mesh.geometry.attributes.position
    for (let i = 0; i < p.count; i += 5) {
      const v = new Vector3().fromBufferAttribute(p, i).applyMatrix4(mesh.matrixWorld)
      ray.set(new Vector3(v.x, 2, v.z), new Vector3(0, -1, 0))
      const hit = ray.intersectObjects(bedding, false)[0]
      if (hit) gaps.push(v.y - hit.point.y)
    }
  })
  assert.ok(Math.min(...gaps) > -0.002, `clips the bedding by ${-Math.min(...gaps)}`)
  gaps.sort((a, b) => a - b)
  assert.ok(gaps[20] < 0.02, 'rests on the bedding rather than floating')
})

test('looking at the pillow within reach offers it, and E puts it in hand and the hotbar', () => {
  const { camera, items, item, log } = setup()
  aim(camera, [home.x + 0.3, 1.5, 0.2], home.toArray())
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
  const { scene, camera, items } = setup()
  aim(camera, [home.x + 2.4, 1.5, 0.6], home.toArray())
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
  aim(camera, [home.x + 0.3, 1.5, 0.2], home.toArray())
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

test('Q sets the pillow on the floor in view, square to the player', () => {
  const { scene, camera, items, item } = setup()
  aim(camera, [home.x + 0.3, 1.5, 0.2], home.toArray())
  items.interact()
  aim(camera, [0.3, 1.5, 0.5], [0.3, 0, -0.3])
  assert.equal(items.drop(), true)
  assert.equal(items.holding, null)
  assert.equal(item.state, 'placed')
  assert.equal(item.object.parent, scene)
  const box = bounds(item.object)
  assert.ok(Math.abs(box.min.y) < 0.004, `bottom at ${box.min.y}`)
  assert.ok(Math.abs((box.min.x + box.max.x) / 2 - 0.3) < 0.02)
  assert.ok(box.max.x - box.min.x > box.max.z - box.min.z, 'lies across the view')
  // And it can be picked up again from there.
  aim(camera, [0.3, 1.5, 0.6], [0.3, 0.05, -0.3])
  assert.equal(items.interact(), true)
})

test('with no room, Q says so and the pillow stays in hand', () => {
  const { camera, items, log } = setup()
  aim(camera, [home.x + 0.3, 1.5, 0.2], home.toArray())
  items.interact()
  // A wall.
  aim(camera, [1, 1.5, 0], [2.1, 1.4, 0])
  assert.equal(items.drop(), false)
  assert.equal(log.said, 'No room here')
  assert.equal(items.holding, 'pillow')
  // Floor too close to the wall for the whole pillow.
  aim(camera, [0.5, 1.5, 1.0], [0.5, 0, room.depth / 2 - 0.04])
  assert.equal(items.drop(), false)
  assert.equal(items.holding, 'pillow')
  // The message clears after a moment.
  items.update(hands.messageTime + 0.1)
  assert.equal(log.said, '')
})

test('Q while looking anywhere on the bed returns the pillow to its spot', () => {
  const { camera, items, item } = setup()
  const start = bounds(item.object)
  aim(camera, [home.x + 0.3, 1.5, 0.2], home.toArray())
  items.interact()
  aim(camera, [-0.6, 1.5, 0.3], [-0.6, 0.6, -0.6])
  assert.equal(items.drop(), true)
  const back = bounds(item.object)
  assert.ok(back.min.distanceTo(start.min) < 1e-6 && back.max.distanceTo(start.max) < 1e-6)
})

test('reset returns every item to its spot and empties the hands', () => {
  const { camera, items, item } = setup()
  const start = bounds(item.object)
  aim(camera, [home.x + 0.3, 1.5, 0.2], home.toArray())
  items.interact()
  aim(camera, [0.3, 1.5, 0.5], [0.3, 0, -0.3])
  items.drop()
  aim(camera, [0.3, 1.5, 0.6], [0.3, 0.05, -0.3])
  items.interact()
  items.reset()
  assert.equal(items.holding, null)
  assert.deepEqual(items.slots(), [null, null, null, null, null])
  const back = bounds(item.object)
  assert.ok(back.min.distanceTo(start.min) < 1e-6 && back.max.distanceTo(start.max) < 1e-6)
})
