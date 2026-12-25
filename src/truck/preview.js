import {
  DirectionalLight, Group, HemisphereLight, MathUtils, Mesh, PCFShadowMap, PerspectiveCamera,
  PlaneGeometry, Scene, ShadowMaterial, WebGLRenderer,
} from 'three'
import { OrbitControls } from 'three/addons/controls/OrbitControls.js'
import { clown } from '../clown/settings.js'
import { truck } from './settings.js'
import { createToys } from './toys.js'

const find = selector => document.querySelector(selector)
const cast = { puppet: 'Puppet', rabbit: 'Rabbit', balloon: 'Balloon', jack: 'Jack-in-the-box' }

async function preview() {
  const canvas = find('canvas')
  const renderer = new WebGLRenderer({ canvas, alpha: true, antialias: true })
  renderer.setPixelRatio(Math.min(devicePixelRatio, 2))
  renderer.shadowMap.enabled = true
  renderer.shadowMap.type = PCFShadowMap
  const scene = new Scene(), stage = new Group()
  const camera = new PerspectiveCamera(31, 1, .02, 40)
  const controls = new OrbitControls(camera, canvas)
  controls.minDistance = .7
  controls.maxDistance = 12
  controls.maxPolarAngle = Math.PI * .62
  controls.zoomToCursor = true
  const key = new DirectionalLight(0xffe5c3, 2.6)
  key.position.set(3, 5, 4)
  key.castShadow = true
  key.shadow.mapSize.set(1024, 1024)
  Object.assign(key.shadow.camera, { left: -3, right: 3, top: 3, bottom: -3, near: .1, far: 14 })
  key.shadow.normalBias = .007
  key.shadow.radius = 5
  const rim = new DirectionalLight(0xb4d4ff, 3.3)
  rim.position.set(-3, 2, -3)
  const floor = new Mesh(new PlaneGeometry(18, 18), new ShadowMaterial({ opacity: .39, depthWrite: false }))
  floor.rotation.x = -Math.PI / 2
  floor.receiveShadow = true
  scene.add(stage, floor, key, rim, new HemisphereLight(0xfff5ee, 0x918897, 1.5))

  const crew = Object.keys(cast)
  const toys = await createToys({ scene: stage, crew })
  stage.traverse(node => {
    if (node.isMesh && node.material.isMeshStandardMaterial) node.castShadow = true
  })
  const actors = new Map()
  let current, mode = 'stand', playing = true, time = 0

  function reset() {
    const distance = 4.35 / Math.min(1, camera.aspect * 1.08)
    controls.target.set(0, 0, 0)
    camera.position.set(.15, .08, 1).normalize().multiplyScalar(distance)
    controls.update()
  }
  new ResizeObserver(() => {
    const { clientWidth: w, clientHeight: h } = canvas
    if (!w || !h) return
    renderer.setSize(w, h, false)
    camera.aspect = w / h
    camera.updateProjectionMatrix()
    reset()
  }).observe(canvas)
  find('#reset').onclick = reset
  for (const [id, gain] of [['#in', .8], ['#out', 1.25]]) {
    find(id).onclick = () => {
      camera.position.sub(controls.target).multiplyScalar(gain).add(controls.target)
      controls.update()
    }
  }

  function select(type, action) {
    current?.body.remove({ dead: false })
    current = actors.get(type)
    mode = action
    time = 0
    current.dead = false
    const { spec } = current
    // Leave room above the ears at the top of the rabbit's hop.
    const hopping = type === 'rabbit' && mode === 'walk'
    stage.scale.setScalar((hopping ? 1.76 : 2) / spec.height)
    find('h1').textContent = spec.name
    find('#kind').textContent = cast[type] + '  ·  ' + spec.height.toFixed(2) + ' m'
    for (const button of document.querySelectorAll('[data-type]')) button.setAttribute('aria-pressed', button.dataset.type === type)
    for (const button of document.querySelectorAll('[data-mode]')) button.setAttribute('aria-pressed', button.dataset.mode === mode)
  }
  for (const type of crew) {
    const spec = truck.monsters[type], body = toys(type)
    const actor = { type, body, spec, x: 0, y: 0, z: 0, facing: 0, age: 0, flash: 0, stride: 0, impact: 0, winding: 0 }
    body.sync(actor) // Release the jack once, before showing the standing pose.
    body.remove(actor)
    actors.set(type, actor)
    const button = document.createElement('button')
    button.textContent = spec.name
    button.dataset.type = type
    button.onclick = () => select(type, mode)
    find('nav').append(button)
  }
  for (const button of document.querySelectorAll('[data-mode]')) {
    button.onclick = () => select(current.type, button.dataset.mode)
  }
  find('#play').onclick = () => {
    playing = !playing
    const label = playing ? 'Pause' : 'Play'
    find('#play').setAttribute('aria-label', label)
    find('#play').title = label
  }

  // Drive the same joints, strike timing and fall as a live passenger.
  function animate(dt) {
    const m = current, { speed, stride, windup, cooldown } = m.spec
    time += dt
    if (mode === 'die' && time > 2) {
      m.dead = false
      time = 0
    }
    if (!m.dead) {
      m.age = 3 + time
      m.walk = Number(mode === 'walk')
      m.stride = m.walk * time * speed * 2 * Math.PI / stride
      const phase = time % (windup + cooldown)
      m.winding = mode === 'attack' ? Math.max(0, windup - phase) : 0
      m.impact = mode === 'attack' && phase >= windup ? Math.max(0, 2 * windup - phase) : 0
      m.body.sync(m)
      if (mode === 'die' && time >= .45) {
        m.dead = true
        m.body.remove(m)
      }
    }
    toys.update(dt)
    // Keep the fallen toy in frame without moving the user's camera.
    const fall = m.dead ? MathUtils.smoothstep(time - .45, 0, clown.horde.topple) : 0
    const floating = m.type === 'balloon'
    stage.position.set(fall * (floating ? .14 : 1), MathUtils.lerp(floating ? -1.12 : -1, -.3, fall), 0)
    floor.position.y = stage.position.y
  }

  select(crew[0], mode)
  find('#message').textContent = ''
  let last = performance.now()
  renderer.setAnimationLoop(now => {
    animate(playing ? Math.min(.05, Math.max(0, (now - last) / 1000)) : 0)
    last = now
    renderer.render(scene, camera)
  })
}

preview().catch(error => {
  find('#message').textContent = 'Unable to load the toy preview. ' + error.message
  console.error(error)
})
