import test from 'node:test'
import assert from 'node:assert/strict'
import { Group, MathUtils, Vector3 } from 'three'
import { pip } from '../src/config.js'
import { mat } from '../src/models/kit.js'
import { guide } from '../src/guide/settings.js'
import { createRig, loadGuide } from '../src/guide/rig.js'

// Just enough of a page for the painted face.
function fakePage() {
  const gradient = { addColorStop() {} }
  const canvas = () => {
    const made = { width: 0, height: 0, getContext: () => ctx }
    const ctx = new Proxy({ canvas: made }, {
      get: (target, key) => key in target ? target[key]
        : key === 'getImageData' ? (x, y, w, h) => ({ width: w, height: h, data: new Uint8ClampedArray(w * h * 4) })
        : String(key).startsWith('create') ? () => gradient : () => {},
      set: (target, key, value) => { target[key] = value; return true },
    })
    return made
  }
  globalThis.document = { createElement: canvas }
  globalThis.Path2D = class {}
}
fakePage()

const still = { x: 0, z: 0, yaw: 0, speed: 0, mood: 'happy' }

test('one settings file loads the guide, and her model reads its size from it', async () => {
  assert.equal(pip.height, guide.size)
  const rig = await loadGuide()
  assert.deepEqual(rig.missing, [])
  assert.equal(typeof guide.name, 'string')
  for (const mood of Object.keys(guide.faces)) rig.update(1 / 60, { ...still, mood })
  assert.equal(new Set(Object.values(guide.faces)).size, 8)
})

test('her boots stay where they land at every pace, on the flat and on a hill', async () => {
  const rig = await loadGuide()
  const foot = new Vector3()
  const ankle = 22 * guide.size / 700
  const hill = (x, z) => -0.12 * z + 0.05 * x
  for (const ground of [() => 0, hill]) for (const speed of [0.8, 2.2, 3]) {
    const s = { ...still, speed }
    const last = [null, null]
    let slid = 0, held = 0
    for (let i = 0; i < 400; i++) {
      s.z += speed / 120
      rig.update(1 / 120, s, ground)
      if (i < 120) continue
      rig.parts.legs.forEach((leg, side) => {
        leg.foot.getWorldPosition(foot)
        const above = foot.y - ground(foot.x, foot.z)
        assert.ok(above > -0.02, `sank ${above.toFixed(3)} m at ${speed} m/s`)
        const down = above < ankle + 0.0004 // not yet lifting off
        if (down && last[side]) {
          slid = Math.max(slid, Math.abs(foot.z - last[side]))
          held++
        }
        last[side] = down ? foot.z : null
      })
    }
    assert.ok(held > 100, `boots touched the ground at ${speed} m/s`)
    assert.ok(slid < 0.002, `slid ${slid.toFixed(4)} m in a frame at ${speed} m/s`)
  }
})

test('she falls on her face and is back on her feet by the end', async () => {
  const rig = await loadGuide()
  const { fall, lie } = guide.animations.trip
  const head = new Vector3()
  const height = trip => {
    rig.update(1 / 60, { ...still, trip })
    return rig.parts.head.getWorldPosition(head).y
  }
  const standing = height(0)
  assert.ok(height(fall + lie / 2) < standing * 0.35)
  assert.ok(head.z > 0.5, 'she falls forwards')
  assert.ok(Math.abs(height(rig.tripLength) - standing) < 0.05)
})

test('her head follows a point, but never further than her neck goes', async () => {
  const rig = await loadGuide()
  const { turn } = guide.animations.look
  const settle = look => {
    for (let i = 0; i < 90; i++) rig.update(1 / 60, { ...still, look })
    return rig.parts.head.rotation.y
  }
  assert.ok(settle({ x: 3, y: 0.8, z: 3 }) > 0.5)
  assert.ok(settle({ x: -3, y: 0.8, z: 3 }) < -0.5)
  assert.ok(settle({ x: 5, y: 0.8, z: -0.5 }) < turn + 0.2)
})

test("her paint is her own, so the room's furniture never changes with her", async () => {
  const shared = new Set(['#242337', '#201c30', '#25d9c6', '#ffdeca'].map(mat))
  const rig = await loadGuide()
  rig.model.traverse(node => { if (node.isMesh) assert.ok(!shared.has(node.material)) })
  for (const material of shared) assert.equal(material.toneMapped, true)
})

test('a plainer character still works, and says which parts it lacks', () => {
  const faces = []
  const rig = createRig({ model: new Group(), pose: ({ face }) => faces.push(face) })
  assert.deepEqual(rig.missing, ['body', 'head', 'tails', 'arms', 'legs'])
  for (const extra of [{ speed: 2 }, { wave: 1, talking: true, open: 1 }, { trip: 0.6 }]) rig.update(1 / 60, { ...still, ...extra })
  assert.deepEqual(faces, ['Happy', 'Happy', 'Happy'])
  assert.ok(MathUtils.euclideanModulo(rig.root.rotation.y, Math.PI * 2) < 1e-9)
})
