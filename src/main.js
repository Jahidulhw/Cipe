import { createOpening, lookingInMirror, roomTask } from './opening.js'
import { openingView } from './opening-view.js'
import { lines } from './opening-lines.js'
import { ACESFilmicToneMapping, Box3, PCFShadowMap, PerspectiveCamera, Raycaster, Scene, Vector3, WebGLRenderer } from 'three'
import { furniture, hands, lighting, morning, player } from './config.js'
import { createRoom } from './room.js'
import { applySurfaces } from './surfaces.js'
import { createPlayer, doorSolid } from './player.js'
import { createDoorControl } from './door.js'
import { createCeilingLight } from './lights.js'
import { createHeightMap, createItems, obstacles } from './items.js'
import { addPillow } from './pillow.js'
import { addDecoy } from './models/decoy.js'
import { computerKey, createComputerView } from './computer.js'
import { createDesktop } from './desktop.js'
import { loadCipe } from './cipe.js'
import { createViews } from './views.js'
import { createJourney } from './world/game.js'
import { createFirearms } from './firearms/game.js'
import { testJump, save } from './world/save.js'
import { createHomecoming } from './story/homecoming.js'
import { createReplay } from './story/replay.js'
import './ending/visit.css'
import { startMorning } from './morning.js'
import { shareBedroom } from './shared.js'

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
const desktop = await createDesktop(() => { needsRender = true }, leavePC, services, save)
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
scene.add(cipe.model)
let journey, shared, intro, opening, prologue, task, homecoming
const controls = createPlayer(camera, canvas, { surfaceAt, computer, waking: () => intro?.waking || homecoming?.directing || journey?.startingAway, onPause(paused) {
  desktop.pause(paused || Boolean(homecoming?.locked))
  intro?.pause(paused)
  prologue?.pause(paused)
  journey?.pause(paused)
  if (paused) firearms.cancel()
} })
// Guns equipped in the Armory sit in the room's hotbar. At home they can be
// held and aimed, but only fire beyond the door.
const firearms = createFirearms({
  scene, canvas, camera, items, controls, grip: cipe.grip,
  armed: () => false,
  blocked: () => journey?.say("Guns don't fire inside the room."),
  rounds: id => save.ammo(id),
})
function syncGuns() {
  if (journey?.away) return
  const full = firearms.locker.sync(save.loadout)
  if (full.length) journey?.say(`Hotbar full: make room for the ${full.join(' and ')}.`)
}
export function startGame({ session, alarm, third }) {
  if (third) views.toggle()
  opening = services.opening = createOpening(save, Boolean(session))
  if (session) {
    shared = shareBedroom({ session, scene, camera, controls, cipe, ceilingLight, doorway })
  } else {
    task = document.createElement('aside')
    task.id = 'room-task'
    task.dataset.label = lines.task
    task.hidden = true
    document.body.append(task)
    homecoming = createHomecoming({ scene, camera, renderer, screen, screenMiddle, ceilingLight, controls, desktop, checkpoint: save.homeAt })
    if (save.homecoming || save.escape || testJump) {
      alarm?.cancel()
      if (save.homecoming) homecoming.start(save.homecoming)
      if (testJump === 'video') controls.sitDown(screenMiddle)
    } else {
      intro = startMorning({ camera, controls, scene, ceilingLight, alarm, lit: opening.locked && opening.seen('light') })
    }
    journey = createJourney({ homecoming, prologue: opening, renderer, roomScene: scene, camera, cipe, controls, items, doorway, canvas, views })
    if (opening.locked) prologue = openingView({ opening, scene, camera, controls, computer, journey, doorway })
    // Home through the door with a gun in hand: it stays in hand.
    journey.onHome(id => {
      syncGuns()
      if (id && id !== 'fist' && items.item(id)) items.equip(id)
    })
    if (import.meta.env.DEV && save.chapter !== 'tour') createReplay({ active: () => controls.active() && !homecoming.locked, play: journey.replay })
  }
  syncGuns()
  save.subscribe(syncGuns)
  controls.enter()
  // Lets automated checks place the camera without pointer lock.
  if (import.meta.env.DEV) window.__room = { scene, camera, renderer, ceilingLight, items, controls, doorway, views, computer, journey, intro, opening, homecoming, session, render: () => { needsRender = true } }
  renderer.setAnimationLoop(frameLoop)
}

const sayTask = () => journey.say(lines.first + lines.objects[opening.next][0].toLowerCase() + '.')

function leavePC() {
  if (!computer.using) return
  computer.leave()
  desktop.update(false)
  controls.switchMouse()
}

document.addEventListener('keydown', event => {
  const pcKey = computer.using && controls.playing() ? computerKey(event) : null
  if (pcKey) {
    event.preventDefault()
    if (pcKey === 'blur') event.target.blur()
    return pcKey === 'leave' ? leavePC() : undefined
  }
  if (event.repeat || !controls.active()) return
  // Beyond the door the journey handles the keys.
  if (journey?.away || journey?.busy || homecoming?.locked) return
  if (event.code === 'KeyV') return views.toggle()
  const slot = /^Digit([1-9])$/.exec(event.code)?.[1] - 1
  if (slot < hands.slots) items.select(slot)
  if (event.code === 'KeyE' && opening?.locked && !controls.changingPose) {
    if (opening.phase !== 'pc' && controls.resting()) return controls.getUp()
    const id = roomCheck()
    if (id) {
      if (id !== opening.next) return sayTask()
      if (id === 'light') ceilingLight.set(true)
      if (id === 'pillow') {
        if (!items.interact() || items.holding !== 'pillow') return
        controls.settleHead()
      }
      opening.inspect(id)
      return journey.say(lines.objects[id][1], morning.line)
    }
    const atSwitch = ceilingLight.reachable(camera)
    if (!controls.resting() && !atSwitch && doorway.inView(camera)) {
      return journey.say(opening.phase === 'pc' ? lines.watch : lines.locked)
    }
    if (!atSwitch && computer.inView()) {
      if (opening.phase === 'look') return sayTask()
      if (!controls.seated()) return controls.sitDown(screenMiddle)
    }
  }
  // Pick up a loose item before interacting with the furniture behind it.
  if (event.code === 'KeyE' && items.interact()) return controls.settleHead()
  if (event.code !== 'KeyE' || controls.changingPose) return
  // Seated, the monitor in view is used. Anywhere else E gets up.
  if (computer.enter()) {
    document.body.classList.add('at-pc')
    controls.switchMouse()
  } else if (controls.resting()) controls.getUp()
  else if (ceilingLight.reachable(camera)) {
    if (shared) shared.toggle('light')
    else ceilingLight.set(!ceilingLight.on)
  } else if (doorway.inView(camera)) {
    if (shared) shared.toggle('door')
    else journey.useDoor()
  } else if (controls.canSit()) controls.sitDown(screenMiddle)
  else if (controls.canLieDown()) controls.lieDown()
})
document.addEventListener('wheel', event => {
  if (!journey?.away && !homecoming?.locked && controls.active() && event.deltaY) items.cycle(Math.sign(event.deltaY))
}, { passive: true })
let previousTime = performance.now()
let landing = false
function roomCheck() {
  if (opening?.phase !== 'look' || !controls.active() || controls.resting()) return null
  if (ceilingLight.reachable(camera) && opening.next === 'light') return 'light'
  if (items.aimedItem() === 'pillow') return 'pillow'
  if (!opening.seen('mirror') && lookingInMirror(camera)) return 'mirror'
  return null
}

function roomPrompt() {
  if (!controls.active()) return ''
  if (opening?.locked) {
    if (opening.phase !== 'pc' && controls.resting()) return lines.stand
    if (!controls.resting() && !ceilingLight.reachable(camera) && doorway.inView(camera)) return lines.doorCheck
    if (computer.inView() && opening.phase === 'look') return ''
    if (computer.inView() && !controls.seated()) return lines.sit
  }
  if (computer.inView()) return 'E: Use computer'
  if (controls.resting()) return 'Get up'
  if (ceilingLight.reachable(camera)) {
    if (!shared) return ''
    return ceilingLight.on ? 'Turn off light' : 'Turn on light'
  }
  if (doorway.inView(camera)) {
    if (!shared) return ''
    return doorway.open ? 'Shut the door' : 'Open door'
  }
  if (controls.canSit()) return 'Sit down'
  return controls.canLieDown() ? 'Lie down' : ''
}

function frameLoop(time) {
  const dt = Math.min((time - previousTime) / 1000, player.maxStepSeconds)
  const elapsed = Math.max(0, Math.min(.5, (time - previousTime) / 1000))
  previousTime = time
  if (prologue && !intro?.waking && controls.playing()) {
    prologue.update(elapsed)
    if (opening.phase === 'done') prologue = null
  }
  // The installation must also run while he sits at an idle PC.
  if (journey && !journey.away && controls.playing() && save.updateArmory(Date.now())) {
    if (!computer.focused) journey.say('1 new app installed · Funds received', 5)
  }
  // At the PC the view is fixed. The browser composites the windows and
  // video, so only redraw the room for a resize, clock tick or falling item.
  if (!needsRender && (!controls.playing() || (computer.focused && !items.moving))) return
  // Advance movement on just one side, then draw whichever side we reached.
  if (journey?.away) {
    journey.update(controls.playing() ? dt : 0, controls.playing() ? elapsed : 0)
  } else {
    doorway.update(dt)
    if (computer.active) {
      const bounds = computer.update(controls.playing() ? dt : 0)
      desktop.update(computer.focused, bounds)
      if (!computer.active) document.body.classList.remove('at-pc')
    } else controls.update(dt)
    if (controls.playing()) intro?.update(dt)
    journey?.updateHome(controls.playing() ? dt : 0, controls.playing() ? elapsed : 0)
    if (task && !prologue) {
      let text = roomTask(save, doorway.open)
      if (journey.startingAway || homecoming.phase === 'door') text = 'Loading…'
      else if (journey.busy || homecoming.directing) text = ''
      else if (homecoming.phase === 'mirror') text = lines.objects.mirror[0]
      if (task.textContent !== text) task.textContent = text
      task.hidden = !text
    }
    if (journey?.away) journey.update(0)
  }
  if (journey?.away) {
    needsRender = false
    return
  }
  if (controls.playing()) ceilingLight.update(dt)
  const check = roomCheck()
  // The wake-up hint already labels the switch.
  items.update(dt, { lightOn: ceilingLight.on, active: controls.active() && !homecoming?.locked, inspecting: Boolean(check),
    prompt: check === 'light' ? '' : check ? lines.objects[opening.next][0] : roomPrompt() })
  // A thrown item that comes down by the head lifts it on top.
  if (landing && !items.moving) controls.settleHead()
  landing = items.moving
  // Zooming the lens onto the PC leaves the body where it was.
  if (!computer.active) cipe.update(camera, controls, dt, journey?.holdingFlower ? 'flower' : items.holding, { air: controls.air, asleep: intro?.asleep, gun: items.item(items.holding)?.action?.spec })
  const normal = views.cameraFor(controls, computer.active, dt, views.thirdPerson ? items.aimDistance() : undefined)
  const view = homecoming?.locked ? homecoming.cameraFor(normal) : intro?.cameraFor(normal) ?? normal
  const frame = firearms.update(dt, view)
  shared?.update(dt, frame.view)
  renderer.render(scene, frame.view)
  journey?.drawDoorway(frame.view)
  if (!computer.active && view === camera && !frame.scoped) {
    if (journey?.holdingFlower) journey.drawFlower()
    else items.render()
  }
  needsRender = false
}
