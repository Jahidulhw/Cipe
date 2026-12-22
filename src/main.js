import { ACESFilmicToneMapping, PCFShadowMap, PerspectiveCamera, Scene, WebGLRenderer } from 'three'
import { hands, lighting, player } from './config.js'
import { createRoom } from './room.js'
import { applySurfaces } from './surfaces.js'
import { createPlayer } from './player.js'
import { createCeilingLight } from './lights.js'
import { createHeightMap, createItems } from './items.js'
import { addPillow } from './pillow.js'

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
const controls = createPlayer(camera, canvas)
const ceilingLight = createCeilingLight(scene)
const items = createItems({ scene, camera, renderer, heightMap: createHeightMap(renderer, scene) })
addPillow(items, scene)
document.addEventListener('keydown', event => {
  if (event.repeat || !controls.active()) return
  const slot = /^Digit([1-9])$/.exec(event.code)?.[1] - 1
  if (slot < hands.slots) items.select(slot)
  if (event.code === 'KeyQ') items.drop()
  // E picks up the item in view first, otherwise it works the light switch.
  if (event.code !== 'KeyE' || items.interact()) return
  if (ceilingLight.reachable(camera)) ceilingLight.set(!ceilingLight.on)
})
document.addEventListener('wheel', event => {
  if (controls.active() && event.deltaY) items.cycle(Math.sign(event.deltaY))
}, { passive: true })
let previousTime = performance.now()
// Lets automated checks place the camera without pointer lock.
if (import.meta.env.DEV) window.__room = { scene, camera, renderer, ceilingLight, items, render: () => { needsRender = true } }

renderer.setAnimationLoop(time => {
  const dt = Math.min((time - previousTime) / 1000, player.maxStepSeconds)
  previousTime = time
  if (!controls.active() && !needsRender) return
  controls.update(dt)
  if (controls.active()) ceilingLight.update(dt)
  items.update(dt, { lightOn: ceilingLight.on, active: controls.active() })
  renderer.render(scene, camera)
  items.render()
  needsRender = false
})
