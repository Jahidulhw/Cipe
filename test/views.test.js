import assert from 'node:assert/strict'
import test from 'node:test'
import { PerspectiveCamera, Scene, Vector3 } from 'three'
import { avatar, door, furniture, player, room } from '../src/config.js'
import { createDoorControl } from '../src/door.js'
import { obstacles } from '../src/items.js'
import { constrain, doorSolid, furnishings } from '../src/player.js'
import { createRoom } from '../src/room.js'
import { createViews } from '../src/views.js'

const controls = { restWeight: 0 }
function setup() {
  const eye = new PerspectiveCamera(player.fov, 16/9, 0.02, 15)
  eye.position.set(-room.width / 2 + player.startInset, player.eyeHeight, door.z)
  eye.rotation.set(player.pitch, player.yaw, 0, 'YXZ')
  const views = createViews(eye, obstacles)
  return { eye, views }
}

function clearance(p, { x, z, w, d, angle = 0 }) {
  const c = Math.cos(angle), s = Math.sin(angle)
  const dx = p.x - x, dz = p.z - z
  return Math.hypot(Math.max(0, Math.abs(dx*c + dz*s) - w/2),
    Math.max(0, Math.abs(dz*c - dx*s) - d/2))
}

function safe(view, eye) {
  const p = view.position
  const margin = avatar.camera.margin - 1e-5
  assert.ok(Math.abs(p.x) <= room.width/2 - margin && Math.abs(p.z) <= room.depth/2 - margin)
  assert.ok(p.y < room.height - margin)
  assert.ok(p.distanceTo(eye.position) > 0.36, 'outside the head')
  for (const box of obstacles) {
    const top = box.name === 'desk' ? furniture.desk.h + furniture.desk.monitorHeight
      : box.name === 'bed' ? furniture.bed.footHigh : box.top
    if (p.y > top + margin) continue
    assert.ok(clearance(p, box.name === 'coats' ? doorSolid : box) >= margin,
      box.name + ' at ' + p.toArray())
  }
}

test('changing view leaves the eye ray intact and returns from the PC in either view', () => {
  const { eye, views } = setup()
  const before = eye.clone()
  for (const third of [false, true]) {
    if (third) views.toggle()
    const lens = views.cameraFor(controls, false)
    assert.equal(lens.layers.isEnabled(furniture.dresser.mirror.bodyLayer), third)
    assert.equal(views.cameraFor(controls, true), eye)
    eye.aspect = 21/9
    eye.updateProjectionMatrix()
    assert.equal(views.cameraFor(controls, false), lens)
    assert.equal(lens.aspect, eye.aspect)
    assert.equal(views.thirdPerson, third)
    assert.deepEqual(eye.position, before.position)
    assert.deepEqual(eye.quaternion.toArray(), before.quaternion.toArray())
  }
  const lens = views.cameraFor(controls, false)
  const offset = lens.position.clone().sub(eye.position)
  assert.ok(offset.dot(eye.getWorldDirection(new Vector3())) < -0.25)
  assert.ok(offset.dot(new Vector3(1, 0, 0).applyQuaternion(eye.quaternion)) > 0.18)
  safe(lens, eye)
})

test('shoulder camera clears the room and furniture on continuous standing and crouched sweeps', () => {
  for (const [x, z] of [[-1.47,0.69],[-1.43,0.95],[0.2,-0.12],[0.2,-1.08],[1,-0.58],[1.15,0.84],[0,1.08]]) {
    const { eye, views } = setup()
    views.toggle()
    let previous
    for (let i = 0; i <= 480; i++) {
      const t = i * Math.PI / 120
      eye.position.set(x, player.eyeHeight - (player.eyeHeight - player.crouchHeight) * (0.5 - 0.5 * Math.cos(t/2)), z)
      eye.rotation.set(Math.sin(t) * 1.55, t, 0, 'YXZ')
      const lens = views.cameraFor(controls, false)
      assert.notEqual(lens, eye)
      safe(lens, eye)
      if (previous) assert.ok(previous.distanceTo(lens.position) < 0.1, 'camera step at ' + [x,z,i])
      previous = lens.position.clone()
    }
  }
})

test('door swings against a stationary player and the boom slides clear of the rotated leaf', () => {
  const scene = new Scene()
  createRoom(scene)
  const doorway = createDoorControl(scene, { solid: doorSolid, obstacle: obstacles.find(box => box.name === 'coats') })
  const { eye, views } = setup()
  views.toggle()
  try {
    for (let i = 0; i < 110; i++) {
      if (i === 0 || i === 55) doorway.toggle()
      doorway.update(1/60)
      constrain(eye.position, furnishings)
      const lens = views.cameraFor(controls, false)
      safe(lens, eye)
      for (let j = 1; j < 10; j++) {
        const p = eye.position.clone().lerp(lens.position, j / 10)
        assert.ok(clearance(p, doorSolid) > 0.07)
      }
    }
    assert.ok(eye.position.x > -1.1)
  } finally {
    doorway.set(false)
  }
})
