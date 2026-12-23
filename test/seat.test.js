import assert from 'node:assert/strict'
import test from 'node:test'
import { Euler, Group, Raycaster, Scene, Vector3 } from 'three'
import { furniture, player, seat } from '../src/config.js'
import { addChair } from '../src/models/chair.js'
import { chairInView, seatedPose } from '../src/player.js'

function chairScene() {
  const scene = new Scene()
  const root = new Group()
  scene.add(root)
  addChair(root)
  scene.updateMatrixWorld(true)
  return root
}

// The top of the cushion, measured as main.js does.
function cushionTop(root) {
  const { x, z } = furniture.chair
  const ray = new Raycaster(new Vector3(x, furniture.shelves.bottom - 0.05, z), new Vector3(0, -1, 0))
  return ray.intersectObject(root, true)[0].point.y
}

test('seated, the eyes sit at a seated height over the cushion, below standing height', () => {
  const root = chairScene()
  const cushion = cushionTop(root)
  assert.ok(cushion > 0.42 && cushion < 0.6, `cushion top ${cushion.toFixed(3)}`)
  const { eye } = seatedPose(cushion)
  assert.ok(eye.y > 1.1 && eye.y < 1.35, `seated eyes at ${eye.y.toFixed(3)}`)
  assert.ok(eye.y < player.eyeHeight - 0.25, 'clearly lower than standing')
  // Over the seat, not out in front of it or inside the backrest.
  const { x, z } = furniture.chair
  assert.ok(Math.hypot(eye.x - x, eye.z - z) < 0.15, 'over the seat')
  let nearest = Infinity
  const v = new Vector3()
  root.traverse(mesh => {
    if (!mesh.isMesh) return
    const position = mesh.geometry.attributes.position
    for (let k = 0; k < position.count; k++) nearest = Math.min(nearest, v.fromBufferAttribute(position, k).applyMatrix4(mesh.matrixWorld).distanceTo(eye))
  })
  assert.ok(nearest > 0.12, `chair ${nearest.toFixed(3)} m from the eyes`)
})

test('seated, the view faces the monitor on the desk', () => {
  const root = chairScene()
  const look = [furniture.desk.x, 1.15, furniture.desk.z]
  const { eye, yaw, pitch } = seatedPose(cushionTop(root), look)
  const forward = new Vector3(0, 0, -1).applyEuler(new Euler(pitch, yaw, 0, 'YXZ'))
  const want = new Vector3(...look).sub(eye).normalize()
  assert.ok(forward.dot(want) > 0.9999, 'straight at the monitor')
  assert.ok(forward.x > 0.9, 'towards the desk wall')
  assert.ok(Math.abs(pitch) < 0.3, 'about level, not looking at the floor or ceiling')
})

test('E sits down only when looking at the chair from nearby', () => {
  const { x, z } = furniture.chair
  const from = new Vector3(x - 1, player.eyeHeight, z + 0.3)
  const towards = to => new Vector3(...to).sub(from).normalize()
  assert.ok(chairInView(from, towards([x, 0.5, z])), 'chair in view')
  assert.ok(!chairInView(from, towards([x, 0.5, z + 1.2])), 'floor beside it')
  assert.ok(!chairInView(new Vector3(-1.8, player.eyeHeight, 1), towards([x, 0.5, z])), 'too far, from the door')
  assert.ok(seat.reach <= 2.5)
})
