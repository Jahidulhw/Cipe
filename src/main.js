import { ACESFilmicToneMapping, PCFShadowMap, PerspectiveCamera, Scene, WebGLRenderer } from 'three'
import { lighting, player } from './config.js'
import { createRoom } from './room.js'
import { applySurfaces } from './surfaces.js'
import { createPlayer } from './player.js'
import { createCeilingLight } from './lights.js'

const canvas = document.querySelector('canvas')
const renderer = new WebGLRenderer({ canvas, antialias: true })
renderer.toneMapping = ACESFilmicToneMapping
renderer.toneMappingExposure = lighting.exposure
renderer.shadowMap.enabled = true
renderer.shadowMap.type = PCFShadowMap
// All the room geometry is static, including the furniture.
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
document.addEventListener('keydown', event => {
  if (event.code !== 'KeyE' || event.repeat || !controls.active()) return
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
  needsRender = false
})
