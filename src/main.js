import { ACESFilmicToneMapping, PCFShadowMap, PerspectiveCamera, Scene, WebGLRenderer } from 'three'
import { lighting, player } from './config.js'
import { createRoom } from './room.js'
import { applySurfaces } from './surfaces.js'
import { createPlayer } from './player.js'
import { createCeilingLight } from './lights.js'
import { createPillowControls } from './pillow.js'

const canvas = document.querySelector('canvas')
const renderer = new WebGLRenderer({ canvas, antialias: true })
renderer.toneMapping = ACESFilmicToneMapping
renderer.toneMappingExposure = lighting.exposure
renderer.shadowMap.enabled = true
renderer.shadowMap.type = PCFShadowMap
// Refresh shadows when the pillow leaves or returns to the bed.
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
const pillow = createPillowControls(scene, camera, renderer)
document.addEventListener('keydown', event => {
  if (event.repeat || !controls.active()) return
  if (event.code === 'Digit1') pillow.toggle()
  if (event.code !== 'KeyE' || pillow.interact()) return
  if (ceilingLight.reachable(camera)) ceilingLight.set(!ceilingLight.on)
})
let previousTime = performance.now()
// Lets automated checks place the camera without pointer lock.
if (import.meta.env.DEV) window.__room = { scene, camera, renderer, ceilingLight, render: () => { needsRender = true } }

renderer.setAnimationLoop(time => {
  const dt = Math.min((time - previousTime) / 1000, player.maxStepSeconds)
  previousTime = time
  if (!controls.active() && !needsRender) return
  controls.update(dt)
  if (controls.active()) ceilingLight.update(dt)
  renderer.render(scene, camera)
  pillow.update(ceilingLight.on)
  needsRender = false
})
