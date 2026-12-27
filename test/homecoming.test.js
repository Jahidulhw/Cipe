import test from 'node:test'
import assert from 'node:assert/strict'
import { Group, Mesh, MeshBasicMaterial, PerspectiveCamera, Scene, Texture } from 'three'
import { homecoming as spec } from '../src/config.js'
import { createHomecoming } from '../src/story/homecoming.js'

function bedroom() {
  const camera = new PerspectiveCamera(), scene = new Scene(), leaf = new Group()
  leaf.name = 'doorLeaf'
  const desktopMap = new Texture()
  const screen = new Mesh(undefined, new MeshBasicMaterial({ map: desktopMap }))
  scene.add(screen, leaf)
  const ceilingLight = { on: true, set(on) { this.on = on } }
  const desktop = { pause(on) { this.paused = on } }
  const doorway = { open: false, toggle() { this.open = !this.open } }
  const frames = []
  let target = null
  const renderer = {
    setRenderTarget(next) { target = next }, getRenderTarget: () => target,
    render(room, lens) {
      assert.ok(target && !screen.visible)
      assert.equal(room, scene)
      assert.ok(lens.layers.isEnabled(1))
      assert.ok(lens.layers.isEnabled(spec.feed.layer))
      assert.ok(!lens.layers.isEnabled(spec.mirror.layer))
      frames.push(target)
    },
  }
  const controls = { stand() {}, resumeRoom() {} }
  const home = createHomecoming({ camera, scene, renderer, controls, desktop, screen, screenMiddle: [1.8, 1.1, .05], ceilingLight })
  return { home, camera, scene, doorway, ceilingLight, desktop, desktopMap, renderer, frames, screen, leaf }
}

test('the rear feed is live, the room is empty, and only the mirror sees him lean in', () => {
  const { home, scene, camera, screen, frames, renderer, desktopMap, doorway, ceilingLight, desktop, leaf } = bedroom()
  const tick = (dt, ready = false) => home.update(dt, ready, doorway)
  const ghost = () => scene.getObjectByName('clown')
  home.start()
  assert.ok(home.locked && desktop.paused)
  assert.equal(screen.material.color.getHex(), 0)
  tick(spec.quiet)
  home.cameraFor(camera)
  tick(1)
  home.cameraFor(camera)
  assert.equal(frames.length, 2)
  assert.equal(screen.material.map, frames[1].texture)
  assert.ok(screen.visible && !renderer.getRenderTarget())
  assert.ok(!ghost().layers.test(camera.layers))
  tick(spec.feed.seconds)
  assert.equal(home.phase, 'mirror')
  assert.ok(home.locked && !home.directing)
  camera.lookAt(-2, 1, 0)
  tick(10, true)
  assert.ok(!ghost() && !doorway.open)
  assert.equal(screen.material.map, desktopMap)
  camera.lookAt(1.2, 1.4, -1.3)
  tick(spec.mirror.gaze)
  tick(spec.mirror.step)
  assert.equal(home.phase, 'lean')
  const head = ghost().getObjectByName('head')
  assert.ok(head.layers.isEnabled(spec.mirror.layer) && !head.layers.test(camera.layers))
  const start = head.getWorldPosition(camera.position.clone())
  tick(spec.mirror.lean * .9)
  assert.ok(head.getWorldPosition(camera.position.clone()).z < start.z)
  tick(spec.mirror.lean * .2)
  assert.ok(!ghost() && !ceilingLight.on)
  tick(0)
  tick(1.99)
  assert.equal(home.phase, 'dark')
  tick(.01)
  assert.ok(ceilingLight.on && leaf.getObjectByName('balloon'))
  tick(20)
  assert.ok(!doorway.open && home.locked)
  tick(.05, true)
  tick(.05, true)
  assert.ok(doorway.open && !home.locked && !desktop.paused)
  home.leave()
  assert.ok(!leaf.getObjectByName('balloon'))
  assert.equal(screen.material.map, desktopMap)
})
