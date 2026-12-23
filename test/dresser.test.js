import assert from 'node:assert/strict'
import { readFile } from 'node:fs/promises'
import test from 'node:test'
import { Box3, Group, PerspectiveCamera, Scene, Vector3 } from 'three'
import { furniture, player, throwing } from '../src/config.js'
import { createItems } from '../src/items.js'
import { addDecoy } from '../src/models/decoy.js'
import { createMirror } from '../src/models/dresserMirror.js'
import { woodFinishes } from '../src/models/finishes.js'
import { batch } from '../src/models/kit.js'
import { bakedVisibility, staticParts } from '../src/models/staticLight.js'
import { addStorage } from '../src/models/storage.js'
import { floorSolids, footprint, furnishings, walk } from '../src/player.js'
import { createRoom } from '../src/room.js'

const { dresser } = furniture
const { mirror } = dresser
const file = await readFile(new URL('../public/light/dresser.bin', import.meta.url))
const dresserLight = file.buffer.slice(file.byteOffset, file.byteOffset + file.length)
const near = (a, b) => assert.ok(Math.abs(a - b) < 1e-6, `${a} should be near ${b}`)

test('one cabinet has one floor footprint, a fitted arch and a separate live mirror', () => {
  const scene = new Scene()
  const { cabinet, glass } = addStorage(scene, { ...woodFinishes(null), dresserLight })
  const rail = new Box3().setFromObject(cabinet.getObjectByName('arched rail'), true)
  const surface = new Box3().setFromObject(glass, true)
  assert.ok(rail.containsBox(surface))
  near(rail.min.y, dresser.h - 0.002)
  near(rail.max.y, dresser.h + mirror.h + 0.002)
  const data = staticParts(cabinet)
  assert.ok(bakedVisibility(data, dresserLight))
  batch(cabinet)
  assert.ok(cabinet.children.length < 24)
  assert.ok(cabinet.children.some(m => m.material.vertexColors))
  assert.equal(scene.getObjectByName('dresserMirror'), glass)
  assert.equal(glass.parent, cabinet.parent)
  assert.equal(scene.children.length, 1)
  assert.ok(!('vanity' in furniture) && !('vanity' in throwing.tops))
  for (const solids of [floorSolids, furnishings]) {
    const backCorner = solids.filter(box => box.x > 0 && box.z < -0.85)
    assert.deepEqual(backCorner, [footprint(dresser)])
    const front = { x: dresser.x, z: -0.53 }
    walk(front, 0, 0, 1, 1, solids)
    near(front.z, dresser.z + dresser.d / 2 + player.radius)
    const side = { x: 0.2, z: dresser.z }
    walk(side, 0, 1, 0, 1, solids)
    near(side.x, dresser.x - dresser.w / 2 - player.radius)
  }
})

function setupItems(grip) {
  const scene = new Scene()
  createRoom(scene)
  const { cabinet } = addStorage(scene, { ...woodFinishes(null), dresserLight })
  batch(cabinet)
  scene.updateMatrixWorld(true)
  const camera = new PerspectiveCamera(player.fov, 16 / 9, 0.02, 15)
  const ui = { hotbar(icons) { this.icons = icons }, prompt(text) { this.text = text } }
  const items = createItems({ scene, camera, grip, renderer: { shadowMap: {} }, ui, icon: item => item.id })
  const can = addDecoy(items)
  return { camera, items, can, ui }
}

test('the decoy sits on the wood, can be carried, stowed and thrown, and resets intact', () => {
  const { camera, items, can, ui } = setupItems()
  const bounds = () => new Box3().setFromObject(can.object, true)
  const home = bounds()
  near(home.min.y, dresser.h)
  near(can.object.position.x, dresser.x + dresser.decoy.x)
  near(can.object.position.z, dresser.z + dresser.decoy.z)
  camera.position.set(can.object.position.x, player.eyeHeight, -0.49)
  camera.lookAt(can.object.position)
  items.update(0)
  assert.equal(ui.text, 'Pick up')
  items.select(3)
  assert.ok(items.interact())
  assert.equal(items.holding, 'decoy')
  assert.equal(ui.icons[3], 'decoy')
  items.select(3)
  assert.equal(can.state, 'stowed')
  assert.equal(items.holding, null)
  items.select(3)
  camera.lookAt(1.01, 1.61, -1.31)
  assert.ok(items.drop())
  assert.equal(items.slots()[3], null)
  for (let i = 0; i < 160 && can.fall; i++) items.update(0.02)
  assert.equal(can.state, 'placed')
  const landing = bounds()
  near(landing.min.y, 0)
  near(landing.max.y - landing.min.y, home.max.y - home.min.y)
  camera.position.set(1.18, player.eyeHeight, -0.52)
  camera.lookAt(can.object.position)
  assert.ok(items.interact())
  items.reset()
  assert.ok(items.slots().every(slot => slot === null))
  assert.ok(bounds().equals(home))
})

test('the same slot drives a real-size mirrored prop and a separate first-person overlay', () => {
  const grip = new Group()
  grip.scale.setScalar(0.95)
  grip.position.set(0.81, 1.19, -0.75)
  const { camera, items, can } = setupItems(grip)
  camera.position.set(0.82, player.eyeHeight, -0.51)
  camera.lookAt(can.object.position)
  near(items.aimDistance(), can.object.position.distanceTo(camera.position))
  assert.ok(items.interact())
  const [carried] = grip.children
  assert.notEqual(carried, can.object)
  near(carried.getWorldScale(new Vector3()).x, 1)
  carried.traverse(node => {
    assert.ok(node.layers.isEnabled(mirror.bodyLayer))
    assert.ok(!camera.layers.test(node.layers))
  })
  items.cycle(1)
  assert.equal(grip.children.length, 0)
  items.select(0)
  assert.equal(grip.children[0], carried)
  assert.ok(items.drop())
  assert.equal(grip.children.length, 0)
  near(can.fall.from.position.distanceTo(grip.position), 0)
  items.reset()
  assert.ok(items.interact())
  items.reset()
  assert.equal(grip.children.length, 0)
})

test('throws bounce in front of the mirror and escape the gap at the back of the top', () => {
  const { items } = setupItems()
  const face = dresser.z + mirror.z + mirror.d / 2
  const straight = items.flight([dresser.x, 1.6, -0.55], [0, 0.8, -3.2])
  near(Math.min(...straight.path.map(p => p.z)), face + throwing.radius)
  for (const x of [0.775, 0.95, 1.2, 1.55]) {
    for (const vy of [-1, 0, 0.5, 1.5, 2.5]) {
      const result = items.flight([x, 1.43, -0.4], [0, vy, -3.2])
      assert.ok(result.time < 3, `stuck at x=${x} with vy=${vy}`)
      assert.equal(result.surface, 'floor')
      near(result.end.y, throwing.radius)
    }
  }
})

// Exercise the real Three.js Reflector math, substituting just the GPU draw.
function mirrorSetup() {
  const glass = createMirror()
  const scene = new Scene()
  scene.add(glass)
  const eye = new PerspectiveCamera(69, 16 / 9, 0.02, 15)
  eye.layers.enable(mirror.glassLayer)
  const target = glass.getRenderTarget()
  const renderer = {
    width: 1920, height: 1080, draws: 0, current: null, xr: {}, shadowMap: {},
    state: { buffers: { depth: { setMask() {} } } },
    getDrawingBufferSize(v) { return v.set(this.width, this.height) },
    getRenderTarget() { return this.current },
    setRenderTarget(rt) { this.current = rt },
    render(room, reflected) {
      this.draws++
      assert.equal(this.current, target)
      assert.equal(room, scene)
      assert.equal(glass.visible, false)
      assert.equal(reflected.layers.isEnabled(mirror.bodyLayer), true)
      assert.equal(reflected.layers.test(glass.layers), false)
      assert.equal(eye.layers.isEnabled(mirror.bodyLayer), false)
    },
  }
  function draw(from, to) {
    eye.position.set(...from)
    eye.lookAt(...to)
    eye.updateMatrixWorld()
    glass.onBeforeRender(renderer, scene, eye)
    assert.ok(glass.visible)
  }
  return { eye, scene, glass, renderer, target, draw }
}

test('the reflection projects the same rays at centre, oblique and grazing views', () => {
  const { eye, glass, renderer, target, draw } = mirrorSetup()
  const positions = [[0,0.68,0.92], [-1.6,0.21,0.78], [0.98,1.09,0.25], [-0.26,0.5,0.13]]
  for (const from of positions) {
    draw(from, [0,0.51,0])
    const view = glass.getReflectionCamera(eye)
    near(view.position.x, from[0])
    near(view.position.y, from[1])
    near(view.position.z, -from[2])
    assert.equal(target.width, 960)
    assert.equal(target.height, 540)
    const rect = target.scissor
    for (const x of [-0.42, 0, 0.39]) for (const y of [0.14, 0.51, 0.97]) {
      const point = new Vector3(x, y, 0)
      const ndc = point.clone().project(eye)
      if (Math.max(Math.abs(ndc.x), Math.abs(ndc.y), Math.abs(ndc.z)) > 1) continue
      const uv = point.clone().applyMatrix4(glass.material.uniforms.textureMatrix.value)
      const beyond = point.clone().lerp(view.position, -2).project(view)
      near(uv.x, (1 - ndc.x) / 2)
      near(uv.y, (1 + ndc.y) / 2)
      near(uv.x, (1 + beyond.x) / 2)
      near(uv.y, (1 + beyond.y) / 2)
      assert.ok(uv.x * target.width >= rect.x && uv.x * target.width <= rect.x + rect.z)
      assert.ok(uv.y * target.height >= rect.y && uv.y * target.height <= rect.y + rect.w)
    }
  }
  assert.equal(renderer.draws, positions.length)
})

test('the mirror skips offscreen, back-facing and auxiliary views and resizes when visible', () => {
  const { draw, renderer, scene, eye, target } = mirrorSetup()
  draw([0,0.6,0.7], [0,0.6,1.5])
  draw([0,0.6,0.7], [1,0.6,0.7])
  draw([0,0.6,-0.7], [0,0.6,0])
  scene.overrideMaterial = {}
  draw([0,0.6,0.7], [0,0.6,0])
  scene.overrideMaterial = null
  renderer.current = target
  draw([0,0.6,0.7], [0,0.6,0])
  renderer.current = null
  assert.equal(renderer.draws, 0)
  renderer.width = 900
  renderer.height = 1200
  eye.aspect = 0.75
  eye.updateProjectionMatrix()
  draw([0,0.6,2], [0,0.6,0])
  assert.equal(renderer.draws, 1)
  assert.equal(target.width, 450)
  assert.equal(target.height, 600)
  assert.ok(target.scissorTest && target.scissor.z < target.width && target.scissor.w < target.height)
})
