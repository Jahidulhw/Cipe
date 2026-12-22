import assert from 'node:assert/strict'
import { readFile } from 'node:fs/promises'
import test from 'node:test'
import { Group, Raycaster, Scene, Vector3 } from 'three'
import { GLTFLoader } from 'three/addons/loaders/GLTFLoader.js'
import { bodyPillow, furniture, sleep } from '../src/config.js'
import { addBed } from '../src/models/bed.js'
import { bedInView, headSpot, lyingQuaternion } from '../src/player.js'
import { createRoom } from '../src/room.js'

const file = await readFile(new URL('../public/models/bed.glb', import.meta.url))
const model = await new GLTFLoader().parseAsync(file.buffer.slice(file.byteOffset, file.byteOffset + file.length), '')

const forwardOf = q => new Vector3(0, 0, -1).applyQuaternion(q)
const topOf = q => new Vector3(0, 1, 0).applyQuaternion(q)
const close = (a, b, label) => assert.ok(a.distanceTo(b) < 1e-6, `${label}: ${a.toArray()} vs ${b.toArray()}`)

test('lying down faces straight up, with the headboard at the top of the view', () => {
  const q = lyingQuaternion()
  close(forwardOf(q), new Vector3(0, 1, 0), 'eyes')
  close(topOf(q), new Vector3(-1, 0, 0), 'top of view')
})

test('in bed the head turns to the room and lifts towards the feet without ever rolling over', () => {
  assert.ok(forwardOf(lyingQuaternion(0.8, 0)).z > 0.5, 'turning right looks into the room')
  assert.ok(forwardOf(lyingQuaternion(-0.8, 0)).z < -0.5, 'turning left looks at the wall')
  assert.ok(forwardOf(lyingQuaternion(0, 0.8)).x > 0.5, 'lifting the head looks towards the feet')
  for (const turn of [-sleep.turn, 0, sleep.turn]) {
    for (const chin of [0, sleep.chin / 2, sleep.chin]) {
      const q = lyingQuaternion(turn, chin)
      // The top of the view never points towards the feet, so the view never flips.
      assert.ok(topOf(q).x < 0.01, `turn ${turn} chin ${chin}`)
      assert.ok(forwardOf(q).y > -0.01, 'never looks down into the mattress')
    }
  }
})

test('E lies down only on the bed within reach', () => {
  const down = to => new Vector3().subVectors(to, from).normalize()
  const from = new Vector3(-0.5, 1.57, 0.3)
  assert.ok(bedInView(from, down(new Vector3(-1, 0.75, -0.7))), 'bed in view')
  assert.ok(!bedInView(from, down(new Vector3(0.5, 0, 0.3))), 'floor in view')
  assert.ok(!bedInView(from, new Vector3(0, 1, 0)), 'ceiling in view')
  assert.ok(!bedInView(new Vector3(1.8, 1.57, 1.2), down(new Vector3(-0.4, 0.75, -0.6))), 'too far')
})

test('the head lies on the open side, clear of the body pillow, and the eyes stay out of the bedding', () => {
  const scene = new Scene()
  createRoom(scene)
  const bedRoot = new Group()
  bedRoot.name = 'addBed'
  scene.add(bedRoot)
  addBed(bedRoot, { bed: model.scene.clone() })
  scene.updateMatrixWorld(true)
  const { x, z } = headSpot()
  const bed = furniture.bed
  assert.ok(x > bed.x - bed.w / 2 + 0.2 && x < bed.x, 'head towards the headboard')
  assert.ok(z > bed.z && z < bed.z + bed.d / 2 - 0.2, 'on the open half of the bed')
  assert.ok(z - bodyPillow.spot.z > 0.4, 'clear of the body pillow along the wall')

  const ray = new Raycaster()
  const surfaceAt = (px, pz) => {
    ray.set(new Vector3(px, furniture.shelves.bottom - 0.05, pz), new Vector3(0, -1, 0))
    return ray.intersectObject(bedRoot, true)[0]?.point.y ?? bed.h
  }
  let top = 0
  for (const [dx, dz] of [[0, 0], [1, 0], [-1, 0], [0, 1], [0, -1]]) top = Math.max(top, surfaceAt(x + dx * sleep.around, z + dz * sleep.around))
  const eye = new Vector3(x, top + sleep.headroom, z)
  assert.ok(top > bed.h - 0.01, 'measured the bedding')
  // Nothing of the bed comes within a hand's width of the eyes in any direction.
  let nearest = Infinity
  const v = new Vector3()
  bedRoot.traverse(mesh => {
    if (!mesh.isMesh) return
    const position = mesh.geometry.attributes.position
    for (let k = 0; k < position.count; k++) {
      nearest = Math.min(nearest, v.fromBufferAttribute(position, k).applyMatrix4(mesh.matrixWorld).distanceTo(eye))
    }
  })
  assert.ok(nearest > 0.08, `bedding ${nearest.toFixed(3)} m from the eyes`)
})
