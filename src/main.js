import { ACESFilmicToneMapping, PCFShadowMap, PerspectiveCamera, Scene, WebGLRenderer } from 'three'
import { lighting, player } from './config.js'
import { createRoom } from './room.js'
import { applySurfaces } from './surfaces.js'
import { createPlayer } from './player.js'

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
let previousTime = performance.now()

renderer.setAnimationLoop(time => {
  const dt = Math.min((time - previousTime) / 1000, player.maxStepSeconds)
  previousTime = time
  if (!controls.active() && !needsRender) return
  controls.update(dt)
  renderer.render(scene, camera)
  needsRender = false
})
