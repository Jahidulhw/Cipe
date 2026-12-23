import { ACESFilmicToneMapping, PCFShadowMap, PerspectiveCamera, Raycaster, Scene, Vector3, WebGLRenderer } from 'three'
import { furniture, hands, lighting, player } from './config.js'
import { createRoom } from './room.js'
import { applySurfaces } from './surfaces.js'
import { createPlayer, doorSolid } from './player.js'
import { createDoorControl } from './door.js'
import { createCeilingLight } from './lights.js'
import { createHeightMap, createItems, obstacles } from './items.js'
import { addPillow } from './pillow.js'
import { addDecoy } from './models/decoy.js'

const canvas = document.querySelector('canvas')
const renderer = new WebGLRenderer({ canvas, antialias: true })
renderer.toneMapping = ACESFilmicToneMapping
renderer.toneMappingExposure = lighting.exposure
renderer.shadowMap.enabled = true
renderer.shadowMap.type = PCFShadowMap
// The room is static apart from carried items, which refresh the shadows when they move.
renderer.shadowMap.autoUpdate = false
renderer.shadowMap.needsUpdate = true
const scene = new Scene()
const camera = new PerspectiveCamera(player.fov, 1, 0.02, 15)
camera.layers.enable(furniture.dresser.mirror.glassLayer)
let needsRender = true

function resize() {
  renderer.setPixelRatio(Math.min(window.devicePixelRatio, 2))
  renderer.setSize(window.innerWidth, window.innerHeight, false)
  camera.aspect = window.innerWidth / window.innerHeight
  camera.updateProjectionMatrix()
  needsRender = true
}

resize()
window.addEventListener('resize', resize)
createRoom(scene)
await applySurfaces(scene, renderer)
// The top of whatever lies on the bed at (x, z), pillows included, for lying down.
const bedRay = new Raycaster()
function surfaceAt(x, z) {
  bedRay.set(new Vector3(x, furniture.shelves.bottom - 0.05, z), new Vector3(0, -1, 0))
  const hit = bedRay.intersectObjects(scene.children, true).find(hit => hit.object.visible)
  return hit ? hit.point.y : furniture.bed.h
}
const controls = createPlayer(camera, canvas, { surfaceAt })
const ceilingLight = createCeilingLight(scene)
const doorway = createDoorControl(scene, { solid: doorSolid, obstacle: obstacles.find(box => box.name === 'coats'), renderer })
const items = createItems({ scene, camera, renderer, heightMap: createHeightMap(renderer, scene) })
addPillow(items, scene)
addDecoy(items)
document.addEventListener('keydown', event => {
  if (event.repeat || !controls.active()) return
  const slot = /^Digit([1-9])$/.exec(event.code)?.[1] - 1
  if (slot < hands.slots) items.select(slot)
  if (event.code === 'KeyQ') items.drop()
  // E picks up the item in view first, otherwise it works the light switch,
  // gets up out of bed, or lies down on it.
  if (event.code === 'KeyE' && items.interact()) return controls.settleHead()
  if (event.code !== 'KeyE') return
  if (controls.lying()) controls.getUp()
  else if (ceilingLight.reachable(camera)) ceilingLight.set(!ceilingLight.on)
  else if (doorway.inView(camera)) doorway.toggle()
  else if (controls.canLieDown()) controls.lieDown()
})
document.addEventListener('wheel', event => {
  if (controls.active() && event.deltaY) items.cycle(Math.sign(event.deltaY))
}, { passive: true })
let previousTime = performance.now()
let landing = false
// Lets automated checks place the camera without pointer lock.
if (import.meta.env.DEV) window.__room = { scene, camera, renderer, ceilingLight, items, controls, doorway, render: () => { needsRender = true } }

renderer.setAnimationLoop(time => {
  const dt = Math.min((time - previousTime) / 1000, player.maxStepSeconds)
  previousTime = time
  if (!controls.active() && !needsRender) return
  controls.update(dt)
  if (controls.active()) ceilingLight.update(dt)
  doorway.update(dt)
  const bedPrompt = controls.lying() ? 'Get up'
    : ceilingLight.reachable(camera) ? ''
    : doorway.inView(camera) ? (doorway.open ? 'Close door' : 'Open door')
    : controls.canLieDown() ? 'Lie down' : ''
  items.update(dt, { lightOn: ceilingLight.on, active: controls.active(), prompt: bedPrompt })
  // A thrown item that comes down by the head lifts it on top.
  if (landing && !items.moving) controls.settleHead()
  landing = items.moving
  renderer.render(scene, camera)
  items.render()
  needsRender = false
})
