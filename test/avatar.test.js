import assert from 'node:assert/strict'
import { readFile } from 'node:fs/promises'
import test from 'node:test'
import { Box3, PerspectiveCamera, Vector3 } from 'three'
import { GLTFLoader } from 'three/addons/loaders/GLTFLoader.js'
import { clone } from 'three/addons/utils/SkeletonUtils.js'
import { createCipe } from '../src/cipe.js'
import { catalog } from '../src/firearms/catalog.js'
import { avatar, furniture, player } from '../src/config.js'
import { headSpot, seatedPose } from '../src/player.js'

// Exercise the shipped skin and joint hierarchy without decoding textures in Node.
const file = await readFile(new URL('../public/models/cipe.glb', import.meta.url))
const loader = new GLTFLoader().register(() => ({
  name: 'skipImages', loadTexture: async () => null,
}))
const { scene } = await loader.parseAsync(file.buffer.slice(file.byteOffset, file.byteOffset + file.length), '')

function setup() {
  const { model, update, grip } = createCipe(clone(scene))
  const eye = new PerspectiveCamera()
  eye.position.set(-1.46, player.eyeHeight, 0.71)
  eye.rotation.set(0, -Math.PI / 2, 0, 'YXZ')
  const controls = { restWeight: 0, seated: () => false }
  const bone = name => model.getObjectByName(name)
  const at = name => bone(name).getWorldPosition(new Vector3())
  function tick(count = 1, item = null) {
    for (let i = 0; i < count; i++) update(eye, controls, 1 / 60, item)
    model.updateMatrixWorld(true)
  }
  tick()
  return { model, eye, controls, grip, tick, bone, at }
}

test('the support palm follows every gun as the camera tilts', () => {
  const { eye, grip, tick, at } = setup()
  for (const spec of catalog) {
    for (const pitch of [-0.4, 0, 0.4]) {
      eye.rotation.x = pitch
      tick(1, spec.id)
      grip.poseGun(eye, spec, spec.support ?? 0, 0)
      const anchor = grip.getWorldPosition(new Vector3())
      const support = at('finger3-1L').sub(anchor).applyQuaternion(eye.quaternion.clone().invert())
      assert.ok(at('finger3-1R').distanceTo(anchor) < 0.09, spec.id + ' trigger hand')
      assert.ok(Math.abs(support.x) < 0.085 && Math.abs(support.y) < 0.09, spec.id + ' support palm')
      assert.ok(Math.abs(-support.z - (spec.support ?? 0) / 1000) < 0.09, spec.id + ' reach')
    }
  }
})

test('standing Cipe measures 5 ft 4 in to the crown and the camera stays at eye level', () => {
  const { eye, bone, at, tick } = setup()
  const height = 64 * 0.0254
  // Exclude the hair and headset. Allow the small rise and fall of a breath.
  for (const phase of [0, 0.25, 0.5]) {
    tick(Math.round(phase * avatar.breathe * 60))
    const crown = new Box3().setFromObject(bone('Face_and_neck'), true).max.y
    const eyes = (at('eyeL').y + at('eyeR').y) / 2
    assert.ok(Math.abs(crown - height) < 0.002, 'crown at ' + crown)
    assert.ok(Math.abs(eye.position.y - eyes) < 0.002, 'eyes at ' + eyes)
  }
})

test('standing sleeves round over the shoulders and the feet rest under the hips', () => {
  const { model, bone, at } = setup()
  const local = name => model.worldToLocal(at(name))
  const sleeves = bone('Sleeves')
  const point = new Vector3()
  for (const side of ['L', 'R']) {
    const shoulder = local('upperarm01' + side)
    const wrist = local('wrist' + side)
    // At shoulder height the outer sleeve should already cover the
    // wrist line. A cap that slopes all the way to the elbow falls short.
    let edge = 0
    for (let i = 0; i < sleeves.geometry.attributes.position.count; i++) {
      sleeves.getVertexPosition(i, point).applyMatrix4(sleeves.matrixWorld)
      model.worldToLocal(point)
      if (Math.abs(point.y - shoulder.y) < 0.01) edge = Math.max(edge, point.x * Math.sign(shoulder.x))
    }
    assert.ok(edge >= Math.abs(wrist.x), 'narrow sleeve cap on ' + side)
    assert.ok(Math.abs(local('foot' + side).x - local('upperleg01' + side).x) < 0.005)
  }
})

test('Cipe breathes, blinks and raises the correct hands without accumulating joint rotations', () => {
  const { model, eye, grip, tick, bone, at } = setup()
  model.traverse(node => {
    if (!node.isMesh) return
    assert.ok(!eye.layers.test(node.layers))
    assert.ok(node.layers.isEnabled(furniture.dresser.mirror.bodyLayer))
  })
  const chest = bone('spine02').quaternion.clone()
  const lid = bone('orbicularis03L').quaternion.clone()
  tick(50)
  assert.ok(chest.angleTo(bone('spine02').quaternion) > 0.01)
  assert.ok(lid.angleTo(bone('orbicularis03L').quaternion) > 0.4)
  tick(20)
  assert.ok(lid.angleTo(bone('orbicularis03L').quaternion) < 1e-5)
  const wrist = at('wristR')
  tick(1, 'decoy')
  assert.ok(wrist.distanceTo(at('wristR')) < 0.13)
  tick(50, 'decoy')
  assert.ok(at('wristR').y > at('wristL').y + 0.25)
  assert.ok(grip.getWorldPosition(new Vector3()).distanceTo(at('wristR')) < 0.1)
  tick(50, 'pillow')
  const centre = at('wristR').lerp(at('wristL'), 0.5)
  assert.ok(grip.getWorldPosition(new Vector3()).distanceTo(centre) < 0.17)
  tick(80)
  assert.ok(at('wristR').distanceTo(wrist) < 0.015)
})

test('both sleeve caps stay sewn to the cardigan as the shoulders and elbows move', () => {
  const { eye, controls, tick, bone } = setup()
  const coat = bone('Open_cardigan'), sleeves = bone('Sleeves')
  const a = new Vector3(), b = new Vector3()
  // The two meshes have separate UVs. Match their shared rim by bind
  // position, independently of the vertex order chosen by the exporter.
  function point(mesh, i) {
    a.fromBufferAttribute(mesh.geometry.attributes.position, i)
    return a.toArray().map(v => Math.round(v * 1e5)).join(',')
  }
  const panel = new Map()
  for (let j = 0; j < coat.geometry.attributes.position.count; j++) panel.set(point(coat, j), j)
  const seam = []
  const rims = [new Set(), new Set()]
  for (let i = 0; i < sleeves.geometry.attributes.position.count; i++) {
    const j = panel.get(point(sleeves, i))
    if (j === undefined) continue
    rims[Number(sleeves.geometry.attributes.position.getX(i) > 0)].add(j)
    seam.push([i, j]) // Include both copies where a UV seam splits a vertex.
  }
  assert.deepEqual(rims.map(rim => rim.size), [44, 44])
  function check() {
    for (const [i, j] of seam) {
      sleeves.getVertexPosition(i, a).applyMatrix4(sleeves.matrixWorld)
      coat.getVertexPosition(j, b).applyMatrix4(coat.matrixWorld)
      assert.ok(a.distanceTo(b) < 1e-5, 'split sleeve at ' + a.toArray())
    }
  }
  check()
  for (const crouch of [false, true]) {
    eye.position.y = crouch ? player.crouchHeight : player.eyeHeight
    const speed = crouch ? player.crouchSpeed : player.speed
    for (let i = 0; i < 20; i++) {
      eye.position.x += speed / 60
      tick()
      check()
    }
    for (const item of ['decoy', 'pillow', null]) {
      for (const frames of [1, 5, 42]) {
        tick(frames, item)
        check()
      }
    }
  }
  eye.position.copy(seatedPose(0.528).eye)
  controls.restWeight = 1
  controls.seated = () => true
  tick(30)
  check()
})

for (const crouch of [false, true]) {
  test((crouch ? 'crouch walk' : 'walk') + ' keeps a supporting foot planted and stops at rest', () => {
    const { eye, at, tick, model, bone } = setup()
    const speed = crouch ? player.crouchSpeed : player.speed
    if (crouch) eye.position.y = player.crouchHeight
    tick()
    const feet = () => [at('footL'), at('footR')]
    let prev = feet()
    const floor = prev[0].y
    let lifted = 0
    for (let i = 0; i < 51; i++) {
      eye.position.x += speed / 60
      tick()
      const next = feet()
      assert.ok(next.some((p, j) => Math.abs(p.y - floor) < 1e-5 && p.distanceTo(prev[j]) < 1e-5))
      assert.ok(Math.min(...next.map(p => p.y)) > floor - 1e-5)
      if (next.some(p => p.y > floor + 0.02)) lifted++
      assert.ok(model.position.y > (crouch ? -0.66 : -0.065))
      prev = next
    }
    assert.ok(lifted > 30)
    tick(45)
    const sole = new Box3().setFromObject(bone('Socks'), true).min.y
    assert.ok(sole >= 0 && sole < 0.004)
    const stopped = feet()
    tick(20)
    feet().forEach((p, i) => assert.ok(p.distanceTo(stopped[i]) < 1e-5))
  })
}

test('body follows travel even when strafing, then sits continuously with both feet down', () => {
  const { eye, controls, tick, model, at } = setup()
  eye.rotation.y = 0
  for (let i = 0; i < 30; i++) {
    eye.position.x += player.speed / 60
    tick()
  }
  assert.ok(model.getWorldDirection(new Vector3()).x > 0.99)
  const chair = seatedPose(0.528)
  controls.standPose = { position: eye.position.clone() }
  controls.seated = () => true
  for (let i = 1; i <= 30; i++) {
    controls.restWeight = i / 30
    eye.position.lerpVectors(controls.standPose.position, chair.eye, controls.restWeight)
    tick()
    assert.ok(model.visible)
  }
  assert.ok(at('lowerleg01R').x > at('upperleg01R').x + 0.36)
  assert.ok(at('footR').y < 0.07 && at('footL').y < 0.07)
  assert.ok(at('wristR').x < furniture.desk.x - furniture.desk.d * furniture.desk.depthScale / 2)
})

test('the skin clears the footboard while turning with and without a can', () => {
  const { eye, tick, bone } = setup()
  const edge = furniture.bed.x + furniture.bed.w / 2
  const point = new Vector3()
  for (const height of [player.eyeHeight, player.crouchHeight]) {
    eye.position.set(edge + player.radius, height, -0.42)
    for (const item of [null, 'decoy']) {
      for (let i = 0; i < 12; i++) {
        eye.rotation.y = i * Math.PI / 6
        tick(36, item)
        for (const name of ['Socks', 'Trousers', 'Sleeves', 'Hands', 'Open_cardigan']) {
          const mesh = bone(name)
          let closest = Infinity
          for (let j = 0; j < mesh.geometry.attributes.position.count; j++) {
            mesh.getVertexPosition(j, point).applyMatrix4(mesh.matrixWorld)
            if (point.y <= furniture.bed.footHigh) closest = Math.min(closest, point.x)
          }
          assert.ok(closest >= edge, [name, item, height, i, closest].join(' '))
        }
      }
    }
  }
})

test('lying down lifts both ankles above the floor and keeps the socks inside the bed', () => {
  const { eye, tick, controls, at, bone } = setup()
  const { x, z } = headSpot()
  controls.bedPose = { eye: new Vector3(x, 1.05, z), turn: 0, chin: 0 }
  controls.standPose = { position: eye.position.clone(), pitch: eye.rotation.x }
  for (let i = 0; i <= 30; i++) {
    controls.restWeight = i / 30
    eye.position.lerpVectors(controls.standPose.position, controls.bedPose.eye, controls.restWeight)
    tick()
    assert.ok(Math.min(at('footL').y, at('footR').y) > 0.06)
  }
  const socks = new Box3().setFromObject(bone('Socks'), true)
  assert.ok(socks.max.x < furniture.bed.x + furniture.bed.w / 2 - 0.05)
  assert.ok(socks.min.y > furniture.bed.h)
})
