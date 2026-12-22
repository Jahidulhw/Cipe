import assert from 'node:assert/strict'
import { readFile } from 'node:fs/promises'
import test from 'node:test'
import { Box3, PerspectiveCamera, Scene, Vector3 } from 'three'
import { GLTFLoader } from 'three/addons/loaders/GLTFLoader.js'
import { door, furniture, player, room } from '../src/config.js'
import { createCeilingLight } from '../src/lights.js'
import { addBed } from '../src/models/bed.js'
import { floorSolids, furnishings, walk } from '../src/player.js'
import { createRoom } from '../src/room.js'

const bed = furniture.bed
const headX = bed.x - bed.w / 2
const openZ = bed.z + bed.d / 2
const file = await readFile(new URL('../public/models/bed.glb', import.meta.url))
const model = await new GLTFLoader().parseAsync(file.buffer.slice(file.byteOffset, file.byteOffset + file.length), '')
const scene = new Scene()
addBed(scene, { bed: model.scene })
scene.updateMatrixWorld()

function near(value, expected, tolerance = 0.001) {
  assert.ok(Math.abs(value - expected) < tolerance, `${value} should be near ${expected}`)
}

function bounds(name) {
  return new Box3().setFromObject(scene.getObjectByName(name), true)
}

test('exported frame keeps its footprint, mattress height and unmirrored end boards', () => {
  const head = bounds('HeadCap')
  const foot = bounds('FootCap')
  near(head.min.x, -room.width / 2)
  near(foot.max.x - head.min.x, 2)
  near(head.min.z, -room.depth / 2, 0.002)
  near(foot.max.z - head.min.z, 1.25, 0.003)
  near(bounds('Mattress').max.y, bed.h)
  near(head.max.y, bed.headHeight)
  near(foot.max.y, bed.footHigh)
  const cap = scene.getObjectByName('FootCap')
  const vertices = cap.geometry.attributes.position
  let openTop = 0
  for (let i = 0; i < vertices.count; i++) {
    const p = cap.localToWorld(new Vector3().fromBufferAttribute(vertices, i))
    if (p.z > openZ - 0.05) openTop = Math.max(openTop, p.y)
  }
  near(openTop, bed.footLow)
  assert.ok(openTop < foot.max.y)
  for (const drawer of ['Drawer', 'Drawer001']) near(bounds(drawer).max.z, openZ, 0.03)
})

test('bedding uses separate folded layers and a long pillow beside the wall', () => {
  const { json } = model.parser
  assert.equal(json.images?.length ?? 0, 0, 'keep photos and embedded textures out of the GLB')
  for (const [name, material] of Object.entries({
    Pillow: 'Patchwork', Comforter: 'Patchwork', Throw: 'Rockets', BodyPillow: 'Stars',
    PrintedPillow: 'PrintedCotton', PrintedPillowBack: 'Ticking',
  })) {
    const part = scene.getObjectByName(name)
    assert.equal(part.material.name, material)
    assert.ok(part.geometry.attributes.color && part.geometry.attributes.uv)
  }
  const bolster = bounds('BodyPillow')
  assert.ok(bolster.max.x - bolster.min.x > 1.3 && bolster.max.z < bed.z)
  assert.ok(bounds('Throw').max.y > bounds('Comforter').max.y + 0.1)
  assert.ok(bounds('Comforter').min.y < bed.h - 0.25)
  assert.ok(bounds('Comforter').max.z > openZ + 0.05)
  assert.ok(bounds('Pillow').max.y < furniture.shelves.bottom)
})

test('the printed pillow spans the bed with one upright print and clears the shelf', () => {
  const pillow = bounds('PrintedPillow')
  const length = pillow.max.x - pillow.min.x
  assert.ok(length > 1 && length < 1.1)
  assert.ok(pillow.max.z < bed.z && pillow.min.z > -room.depth / 2)
  assert.ok(pillow.min.x > headX && pillow.max.x < headX + bed.w)
  assert.ok(pillow.min.y >= bed.h && pillow.max.y < furniture.shelves.bottom)
  assert.ok(pillow.max.z < openZ)
  const mesh = scene.getObjectByName('PrintedPillow')
  const { position, uv } = mesh.geometry.attributes
  const ends = [new Box3(), new Box3()]
  for (let i = 0; i < uv.count; i++) {
    const u = uv.getX(i), v = uv.getY(i)
    assert.ok(u >= 0 && u <= 1 && v >= 0 && v <= 1)
    if (v === 0 || v === 1) ends[v].expandByPoint(mesh.localToWorld(new Vector3().fromBufferAttribute(position, i)))
  }
  near(ends[1].min.x, pillow.min.x)
  near(ends[0].max.x, pillow.max.x)
})

test('the collision boxes cover the exported overhang and pulls and allow walking up to the foot', () => {
  const p = new Vector3()
  model.scene.traverse(mesh => {
    if (!mesh.isMesh) return
    const vertices = mesh.geometry.attributes.position
    for (let i = 0; i < vertices.count; i++) {
      p.fromBufferAttribute(vertices, i).applyMatrix4(mesh.matrixWorld)
      if (p.z <= openZ) continue
      assert.ok(furnishings.some(b => Math.abs(p.x-b.x) <= b.w/2 + 1e-5 &&
        Math.abs(p.z-b.z) <= b.d/2 + 1e-5), `${mesh.name} projects past its collision at ${p.toArray()}`)
    }
  })
  const side = { x: headX + 1.2, z: door.z }
  walk(side, 0, 0, 1, 1, furnishings)
  near(side.z, openZ + bed.drape.overhang + player.radius)
  const foot = { x: bed.x + bed.w / 2 + 0.45, z: bed.z }
  walk(foot, 0, -1, 0, 1, furnishings)
  near(foot.x, bed.x + bed.w / 2 + player.radius)
})

test('crouching towards the switch cannot wedge the player between the bed and coats', () => {
  for (const step of [0.01, player.crouchSpeed * player.maxStepSeconds]) {
    const p = { x: headX + player.startInset, z: 0.21 }
    const yaw = Math.atan2(p.x - headX, p.z - door.switchZ)
    for (let i = 0; i < 100; i++) walk(p, yaw, 0, 1, step, floorSolids)
    assert.ok(p.z >= openZ + player.radius - 1e-6)
    assert.ok(p.x < headX + player.startInset)
    const x = p.x
    walk(p, yaw, 0, -1, 0.25, floorSolids)
    assert.ok(p.x > x + 0.2)
  }
})

test('the bedside switch stays reachable and the lower plug leads to the floor', () => {
  const roomScene = new Scene()
  createRoom(roomScene)
  const lamp = createCeilingLight(roomScene)
  const lever = roomScene.getObjectByName('toggle')
  const plate = roomScene.getObjectByName('lightSwitch').getWorldPosition(new Vector3())
  const outlet = roomScene.getObjectByName('outlet').getWorldPosition(new Vector3())
  assert.ok(plate.y < furniture.shelves.bottom && outlet.y < plate.y)
  assert.ok(plate.z > openZ && plate.z < outlet.z && outlet.z < door.trim)
  const cable = roomScene.getObjectByName('outletCable')
  const path = cable.geometry.parameters.path
  assert.ok(cable.localToWorld(path.getPoint(0)).y < outlet.y)
  near(cable.localToWorld(path.getPoint(1)).y, cable.geometry.parameters.radius)
  const camera = new PerspectiveCamera()
  camera.position.set(headX + player.startInset, player.eyeHeight, door.z)
  walk(camera.position, 0, 0, 1, 1, furnishings)
  camera.lookAt(plate)
  assert.ok(lamp.reachable(camera))
  const on = lever.rotation.x
  lamp.set(false)
  assert.equal(lever.rotation.x, -on)
  lamp.set(true)
  assert.equal(lever.rotation.x, on)
})
