import * as THREE from 'three'
import { GLTFLoader } from 'three/addons/loaders/GLTFLoader.js'
import { lighting } from '../../src/config.js'
import { createRoom } from '../../src/room.js'
import { applySurfaces } from '../../src/surfaces.js'

// Use the actual room probe, desk lights, shadow settings and display transform.
// Leave the game alone. Only the subject and its floor shadow go into the proof.
const renderer = new THREE.WebGLRenderer({ antialias: true })
renderer.toneMapping = THREE.ACESFilmicToneMapping
renderer.toneMappingExposure = lighting.exposure
renderer.shadowMap.enabled = true
renderer.shadowMap.type = THREE.PCFShadowMap
const scene = new THREE.Scene()
createRoom(scene)
const [model] = await Promise.all([
  new GLTFLoader().loadAsync('/models/cipe.glb'),
  applySurfaces(scene, renderer),
])
scene.traverse(o => { if (o.isMesh) o.visible = false })
scene.background = new THREE.Color(0xada8a6)
const floor = new THREE.Mesh(new THREE.PlaneGeometry(10,10),new THREE.ShadowMaterial({ opacity:.29 }))
floor.rotation.x = -Math.PI / 2
floor.receiveShadow = true
scene.add(floor)
const actor = model.scene
actor.position.set(-.42,0,.38)
scene.add(actor)
let triangles = 0
actor.traverse(o => {
  if (!o.isMesh) return
  o.castShadow = !o.material.transparent
  o.receiveShadow = true
  triangles += (o.geometry.index ?? o.geometry.attributes.position).count / 3
})
const camera = new THREE.PerspectiveCamera(26,1,.014,14)
const params = new URLSearchParams(location.search)
const size = Number(params.get('size')) || 1200
const views = { front:0, side:90, back:180, face:-9, profile:85, hair:156, portrait:0, chest:-26, hand:60 }
for (const name of (params.get('views') || 'front,side,back,face').split(',')) {
  const full = ['front','side','back'].includes(name)
  const chest = name === 'chest'
  const hand = name === 'hand'
  const aspect = full ? .5 : 1
  const height = full ? 1.96 : chest ? .775 : hand ? .47 : .362
  const distance = full ? 4.7 : chest ? 1.65 : .88
  const axis = new THREE.Vector3(0,1,0)
  const yaw = Math.PI / 2
  actor.rotation.y = yaw + views[name] * Math.PI / 180
  const center = new THREE.Vector3(hand ? .24 : 0, full ? .9 : chest ? 1.43 : hand ? .835 : 1.636,
    full ? .022 : chest ? .06 : hand ? .12 : .056)
    .applyAxisAngle(axis, actor.rotation.y).add(actor.position)
  camera.aspect = aspect
  camera.fov = THREE.MathUtils.radToDeg(2 * Math.atan(.5 * height / distance))
  camera.position.copy(center).add(new THREE.Vector3(distance,full ? .12 : 0,0))
  camera.lookAt(center)
  camera.updateProjectionMatrix()
  renderer.setSize(size * aspect, size)
  renderer.render(scene,camera)
  const figure = document.createElement('figure')
  const img = document.createElement('img')
  img.id = name
  img.alt = name
  img.src = renderer.domElement.toDataURL('image/png')
  figure.append(img, name.toUpperCase())
  document.querySelector('section').append(figure)
}
document.querySelector('p').textContent = triangles.toLocaleString() + ' triangles · ' + model.parser.json.skins[0].joints.length + ' bones · room lighting'
