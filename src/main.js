import { ACESFilmicToneMapping, Box3, PCFShadowMap, PerspectiveCamera, Raycaster, Scene, Vector3, WebGLRenderer } from 'three'
import { furniture, hands, lighting, player } from './config.js'
import { createRoom } from './room.js'
import { applySurfaces } from './surfaces.js'
import { createPlayer, doorSolid } from './player.js'
import { createDoorControl } from './door.js'
import { createCeilingLight } from './lights.js'
import { createHeightMap, createItems, obstacles } from './items.js'
import { addPillow } from './pillow.js'
import { addKeepsake } from './keepsake.js'
import { addDecoy } from './models/decoy.js'
import { createComputerView } from './computer.js'
import { createDesktop } from './desktop.js'
import { loadCipe } from './cipe.js'
import { createViews } from './views.js'
import { createJourney } from './world/game.js'
import { createFirearms } from './firearms/game.js'
import { save } from './world/save.js'
import { createReplay } from './story/replay.js'
import './ending/visit.css'

const canvas = document.querySelector('canvas')
// The stencil buffer masks the doorway when the world beyond it is drawn.
const renderer = new WebGLRenderer({ canvas, antialias: true, stencil: true })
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
const services = {}
const desktop = await createDesktop(() => { needsRender = true }, leavePC, services)
const [screen, cipe] = await Promise.all([applySurfaces(scene, renderer, desktop.texture), loadCipe()])
const computer = createComputerView(camera, screen)
// Sitting in the chair faces the middle of the curved monitor.
const screenMiddle = new Box3().setFromObject(screen, true).getCenter(new Vector3()).toArray()
// The top of whatever lies on the bed at (x, z), pillows included, for lying down.
const bedRay = new Raycaster()
function surfaceAt(x, z) {
  bedRay.set(new Vector3(x, furniture.shelves.bottom - 0.05, z), new Vector3(0, -1, 0))
  const hit = bedRay.intersectObjects(scene.children, true).find(hit => hit.object.visible)
  return hit ? hit.point.y : furniture.bed.h
}
const views = createViews(camera, obstacles)
const ceilingLight = createCeilingLight(scene)
const doorway = createDoorControl(scene, { solid: doorSolid, obstacle: obstacles.find(box => box.name === 'coats'), renderer })
const items = createItems({ scene, camera, renderer, grip: cipe.grip, heightMap: createHeightMap(renderer, scene) })
addPillow(items, scene)
addDecoy(items)
addKeepsake(items, { kept: save.story === 'told' })
scene.add(cipe.model)
const controls = createPlayer(camera, canvas, { surfaceAt, computer, onPause(paused) {
  desktop.pause(paused)
  journey.pause(paused)
  if (paused) firearms.cancel()
} })
// The bedroom door opens to the worlds beyond it.
const journey = createJourney({ renderer, roomScene: scene, camera, cipe, controls, items, doorway, canvas, views })
// Guns equipped in the Armory sit in the room's hotbar. At home they can be
// held and aimed, but only fire beyond the door.
const firearms = createFirearms({
  scene, canvas, camera, items, controls, grip: cipe.grip,
  armed: () => false,
  blocked: () => journey.say("Guns don't fire inside the room."),
  rounds: id => save.ammo(id),
})
function syncGuns() {
  if (journey.away) return
  const full = firearms.locker.sync(save.loadout)
  if (full.length) journey.say(`Hotbar full: make room for the ${full.join(' and ')}.`)
}
syncGuns()
save.subscribe(syncGuns)
// Home through the door with a gun in hand: it stays in hand. So does her
// flower, the first time.
journey.onHome(id => {
  syncGuns()
  if (id === 'flower') items.take(id)
  else if (id && id !== 'fist' && items.item(id)) items.equip(id)
})

function leavePC() {
  if (!computer.using) return
  computer.leave()
  desktop.update(false)
  controls.switchMouse()
}

document.addEventListener('keydown', event => {
  if (event.code === 'Escape' && !event.repeat && computer.using && controls.playing()) {
    event.preventDefault()
    return leavePC()
  }
  if (event.repeat || !controls.active()) return
  // Beyond the door the journey handles the keys.
  if (journey.away || journey.busy) return
  if (event.code === 'KeyV') return views.toggle()
  const slot = /^Digit([1-9])$/.exec(event.code)?.[1] - 1
  if (slot < hands.slots) items.select(slot)
  // Pick up a loose item before interacting with the furniture behind it.
  if (event.code === 'KeyE' && items.interact()) return controls.settleHead()
  if (event.code !== 'KeyE' || controls.changingPose) return
  // Seated, the monitor in view is used. Anywhere else E gets up.
  if (computer.enter()) {
    document.body.classList.add('at-pc')
    controls.switchMouse()
  } else if (controls.resting()) controls.getUp()
  else if (ceilingLight.reachable(camera)) ceilingLight.set(!ceilingLight.on)
  else if (doorway.inView(camera)) journey.useDoor()
  else if (controls.canSit()) controls.sitDown(screenMiddle)
  else if (controls.canLieDown()) controls.lieDown()
})
document.addEventListener('wheel', event => {
  if (controls.active() && event.deltaY) items.cycle(Math.sign(event.deltaY))
}, { passive: true })
let previousTime = performance.now()
let landing = false
if (import.meta.env.DEV) createReplay({ active: controls.active, play: journey.replay })
// Lets automated checks place the camera without pointer lock.
if (import.meta.env.DEV) window.__room = { scene, camera, renderer, ceilingLight, items, controls, doorway, views, computer, journey, render: () => { needsRender = true } }

renderer.setAnimationLoop(time => {
  const dt = Math.min((time - previousTime) / 1000, player.maxStepSeconds)
  previousTime = time
  // At the PC the view is fixed. The browser composites the windows and
  // video, so only redraw the room for a resize, clock tick or falling item.
  if (!needsRender && (!controls.playing() || (computer.focused && !items.moving))) return
  // Advance movement on just one side, then draw whichever side we reached.
  if (journey.away) {
    journey.update(controls.playing() ? dt : 0)
  } else {
    doorway.update(dt)
    if (computer.active) {
      const bounds = computer.update(controls.playing() ? dt : 0)
      desktop.update(computer.focused, bounds)
      if (!computer.active) document.body.classList.remove('at-pc')
    } else controls.update(dt)
    journey.updateHome(controls.playing() ? dt : 0)
    if (journey.away) journey.update(0)
  }
  if (journey.away) {
    needsRender = false
    return
  }
  if (controls.playing()) ceilingLight.update(dt)
  const prompt = controls.active() && computer.inView() ? 'E: Use computer'
    : controls.resting() ? 'Get up'
    : ceilingLight.reachable(camera) ? ''
    : doorway.inView(camera) ? ''
    : controls.canSit() ? 'Sit down'
    : controls.canLieDown() ? 'Lie down' : ''
  items.update(dt, { lightOn: ceilingLight.on, active: controls.active(), prompt })
  // A thrown item that comes down by the head lifts it on top.
  if (landing && !items.moving) controls.settleHead()
  landing = items.moving
  // Zooming the lens onto the PC leaves the body where it was.
  if (!computer.active) cipe.update(camera, controls, dt, items.holding, { air: controls.air, gun: items.item(items.holding)?.action?.spec })
  const view = views.cameraFor(controls, computer.active, dt, views.thirdPerson ? items.aimDistance() : undefined)
  const frame = firearms.update(dt, view)
  renderer.render(scene, frame.view)
  journey.drawDoorway(frame.view)
  if (!computer.active && view === camera && !frame.scoped) items.render()
  needsRender = false
})
