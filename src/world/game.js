import { Box3, CylinderGeometry, DirectionalLight, Frustum, Group, HemisphereLight, MathUtils, Matrix4, Mesh, MeshLambertMaterial, PerspectiveCamera, Plane, Quaternion, Scene, Vector3, Vector4 } from 'three'
import { aiming, avatar, coins as coinSpec, combat, door as roomDoor, journey, player, portal, room, stamina as staminaSpec, trophies, world } from '../config.js'
import { setGround } from '../gait.js'
import { setDoorway } from '../player.js'
import { lowGraphics, worlds } from '../worlds/index.js'
import { createRotation } from './rotation.js'
import { createLayout, sightHeight } from './layout.js'
import { createRun } from './run.js'
import { createHorde, hiddenFrom } from './monsters.js'
import { createStamina, punchTargets, rayMonsters, stepCan } from './combat.js'
import { collide, rayBoxes } from './space.js'
import { buildWorld, createMonsterBody } from './scene.js'
import { createHud } from './hud.js'
import { homeMarker } from './waypoint.js'
import { createSounds } from './audio.js'
import { createShelfRecord } from './shelf.js'
import { createTrophies } from './trophies.js'
import { createRandom } from './random.js'
import { createLink, crossedIn, front, local, opening, roomEnd } from './link.js'
import { createPortalRenderer } from './portal.js'
import { createPurse, save } from './save.js'
import { collectCoins } from './coins.js'
import { createGunState, gunSpec } from './guns.js'
import { createShotEffects } from './weapons.js'
import { createPose } from '../firearms/pose.js'
import { createFists, poseFist, poseHold } from './fists.js'
import { createFirearmModel } from '../firearms/models.js'
import { createBlood } from '../blood/index.js'
import { blood as bloodSettings } from '../blood/settings.js'
import { cipeParts, createStainable, fistParts, gloveParts } from '../blood/soak.js'
import { createStory } from '../story/index.js'
import { createDue } from '../ending/due.js'
import { createKeepsake } from '../keepsake.js'
import { createPosture } from '../story/posture.js'
import { guide as guideSettings } from '../guide/settings.js'
import { deliveries } from '../truck/settings.js'

const { clamp, damp, lerp, smoothstep } = MathUtils
const tourKey = guideSettings.tour.skip.key
const angleDelta = (from, to) => Math.atan2(Math.sin(to - from), Math.cos(to - from))

const canGeometry = new CylinderGeometry(0.033, 0.033, 0.12, 12)
const canMaterial = new MeshLambertMaterial({ color: '#d8322b', emissive: '#40100c' })
const restTurn = new Quaternion().setFromAxisAngle(new Vector3(1, 0, 0), Math.PI / 2)

// First person: bare fists or the Armory's gloved hands and gun.
function createViewModel() {
  const scene = new Scene()
  const key = new DirectionalLight(0xffeedd, 1.3)
  key.position.set(-0.4, 1, 0.6)
  scene.add(new HemisphereLight(0xfff2e4, 0x3b3246, 1.7), key)
  const rig = new Group()
  scene.add(rig)
  const fists = createFists()
  rig.add(...fists)
  return { scene, rig, fists, keepsakes: {} }
}

// The trips through the bedroom door. The next world is made in the
// background while Cipe is home. Holding E opens the door onto it, and he
// walks through the doorway into it and back, with no cut: each side is
// drawn through the opening of the other.
export function createJourney({ renderer, roomScene, camera, cipe, controls, items, doorway, canvas, views }) {
  const hud = createHud()
  const sounds = createSounds()
  const rotation = createRotation(worlds)
  // Only while developing, the address can ask for her story again: ?tour,
  // or ?tour&part=bench. Players get it once.
  const story = createStory({ sounds, save, search: import.meta.env.DEV ? location.search : '' })
  // Only the story fixes the next door. After the credits, resume rotation.
  function chooseChapter() {
    const visit = worlds.find(map => story.waiting(map.id))
    rotation.choose(visit ?? (save.chapter === 'truck' && worlds.find(map => map.finished && deliveries[map.id])))
  }
  chooseChapter()
  // Sends 'chaseFinished', once, when the truck chase ends.
  const events = new EventTarget(), finale = createDue({ events, save })
  const shelf = createShelfRecord()
  const trophyShelf = createTrophies(roomScene, shelf.count)
  const stamina = createStamina()
  const viewModel = createViewModel()
  // What the story puts in his right hand: once for the first-person view and
  // once for his palm.
  for (const [name, { object, offset }] of Object.entries(story.held())) {
    const carried = object.clone()
    carried.traverse(node => node.layers.set(1))
    carried.quaternion.copy(restTurn)
    viewModel.keepsakes[name] = { object, offset, carried }
  }
  const flower = createKeepsake({ flower: story.keepsake, chest: cipe.pocket, rig: viewModel.rig })
  const hands = createPose()
  // Blood on his hands and sleeves, bare or gloved, seen by others and by
  // himself. It never comes home with him.
  const stained = createStainable([...cipeParts(cipe.model), ...fistParts(viewModel.fists), ...gloveParts(hands.gloves)])
  function wash() {
    stained.level = 0
    story.wash()
  }
  let onHome = () => {}
  const purse = createPurse(save)
  const portals = createPortalRenderer(renderer)
  const follow = new PerspectiveCamera(camera.fov, camera.aspect, 0.1, world.far)
  follow.layers.enable(1) // Cipe's body is drawn on layer 1, like the room's shoulder view.
  const roomFollow = follow.clone()
  const keys = new Set()
  let homePixelRatio
  function worldResolution(away) {
    if (!lowGraphics) return
    if (away) homePixelRatio = renderer.getPixelRatio()
    const ratio = away ? Math.min(homePixelRatio, w.layout.map.lowPixelRatio) : homePixelRatio
    if (renderer.getPixelRatio() !== ratio) renderer.setPixelRatio(ratio)
  }

  const roomFar = camera.far
  const baseFov = camera.fov
  const leaf = roomScene.getObjectByName('doorLeaf')
  // The room seen from beyond its doorway: everything past the far face of the wall.
  const roomCut = new Plane().setFromNormalAndCoplanarPoint(new Vector3(1, 0, 0), new Vector3(portal.plane, 0, 0))
  let doorsOpened = 0
  let space = 'room' // where Cipe is: 'room' or 'world'
  let fade = 0, fadeTarget = 0, afterFade = null
  let hold = 0, holding = false, rattle = 0
  let preparing = false
  let orders = 0 // goes up when what lies beyond the door has to be made again
  let bare = 0 // seconds with nothing on the screen but the room
  let w = null // the world beyond the door, made ahead of time
  let lastRoomView = null
  const lastEye = camera.position.clone()

  hud.shelf(shelf.count)
  hud.door('')
  hud.coins(save.coins, null)
  save.subscribe(() => hud.coins(save.coins, space === 'world' ? purse.carried : null))

  function fadeTo(value, then) {
    fadeTarget = value
    afterFade = then
  }
  function stepFade(dt) {
    const step = dt / journey.fade
    fade = Math.abs(fadeTarget - fade) <= step ? fadeTarget : fade + Math.sign(fadeTarget - fade) * step
    hud.fade(fade)
    if (fade === fadeTarget && afterFade) {
      const then = afterFade
      afterFade = null
      then()
    }
  }
  const busy = () => afterFade !== null

  // The body is still in the room during loading. Compile its shoulder-view
  // materials against the destination lights without moving it across the door.
  function compileViews(scene, cut) {
    const pending = [], compile = (...what) => pending.push(renderer.compileAsync(...what))
    const body = () => stained.try(() => compile(cipe.model, follow, scene))
    const previous = renderer.clippingPlanes
    try {
      for (const planes of [[cut], []]) {
        renderer.clippingPlanes = planes
        compile(scene, follow)
        body()
        if (scene === roomScene) inMirror(() => {
          compile(scene, follow)
          body()
        })
        else compile(cipe.model, follow, scene)
      }
    } finally {
      renderer.clippingPlanes = previous
    }
    return Promise.all(pending)
  }
  // The mirror draws the room once more, into a picture of its own. Without
  // this, seeing it through the open door stops the game for a moment.
  const mirror = roomScene.getObjectByName('dresserMirror')
  function inMirror(draw) {
    if (!mirror) return
    const target = renderer.getRenderTarget()
    renderer.setRenderTarget(mirror.getRenderTarget())
    try { draw() } finally { renderer.setRenderTarget(target) }
  }

  // The first use of a shader waits for the graphics card to answer a few
  // questions about it. Ask them ahead of time, a few in each frame.
  async function meetShaders(pause) {
    let since = performance.now()
    for (const shader of [...renderer.info.programs]) {
      shader.getUniforms()
      if (performance.now() - since < 5) continue
      await pause()
      since = performance.now()
    }
  }

  // What he can hold and get on his hands, in his own view.
  function compileHands() {
    const { scene, rig, keepsakes } = viewModel
    for (const { object } of Object.values(keepsakes)) rig.add(object)
    rig.add(hands.rig)
    scene.environment = roomScene.environment
    const made = [renderer.compileAsync(scene, camera), stained.try(() => renderer.compileAsync(scene, camera))]
    for (const { object } of Object.values(keepsakes)) object.removeFromParent()
    hands.rig.removeFromParent()
    return Promise.all(made)
  }

  // Some drivers finish a shader only when something is drawn with it. Before
  // the door has ever been open, draw everything on both sides of it once,
  // whole and cut at the doorway, into one pixel. The room is drawn over it
  // before anyone sees that.
  async function warmPortal({ scene, finishFrame }, cut, toWorld, link, pause) {
    for (const [target, plane, end] of [[roomScene, roomCut, roomEnd], [scene, cut, link.world]]) {
      for (const planes of [[], [plane]]) {
        if (space !== 'room') return
        const ahead = front(end), culled = []
        follow.position.set(end.x + ahead.x * 0.2, player.eyeHeight, end.z + ahead.z * 0.2)
        follow.lookAt(follow.position.x + ahead.x, player.eyeHeight - 0.1, follow.position.z + ahead.z)
        const rect = renderer.getScissor(new Vector4()), scissor = renderer.getScissorTest(), previous = renderer.clippingPlanes, { mask } = follow.layers
        renderer.setScissorTest(true)
        renderer.setScissor(0, 0, 1, 1)
        renderer.clippingPlanes = planes
        follow.layers.mask |= camera.layers.mask // and the mirror
        if (target === scene) placeBody(scene, toWorld)
        target.traverse(node => {
          if (!node.frustumCulled) return
          node.frustumCulled = false
          culled.push(node)
        })
        try {
          renderer.render(target, follow)
          stained.try(() => renderer.render(target, follow))
          if (target === scene) finishFrame?.(false, true)
        } finally {
          for (const node of culled) node.frustumCulled = true
          follow.layers.mask = mask
          restoreBody()
          renderer.setScissor(rect)
          renderer.setScissorTest(scissor)
          renderer.clippingPlanes = previous
          renderer.render(roomScene, lastRoomView ?? camera)
        }
        await pause()
      }
    }
  }

  // Make the next world: its layout, scene and shaders, a piece per frame
  // so the room keeps its frame rate. The door opens only once it's ready.
  async function prepare() {
    if (preparing || w) return
    preparing = true
    const pause = () => new Promise(resolve => setTimeout(resolve, 0))
    await pause()
    const level = doorsOpened, order = orders
    const map = rotation.next()
    const seed = (Math.random() * 2 ** 31) >>> 0
    const layout = createLayout(seed, level, map)
    await pause()
    const built = await buildWorld(layout, renderer, pause)
    const link = createLink({ x: layout.door.x, z: layout.door.z, yaw: layout.door.yaw })
    const toWorld = new Matrix4().fromArray(link.matrix())
    const toRoom = new Matrix4().fromArray(link.matrix(true))
    const worldFront = front(link.world)
    const cut = new Plane().setFromNormalAndCoplanarPoint(new Vector3(worldFront.x, 0, worldFront.z),
      new Vector3(link.world.x, 0, link.world.z))
    built.paintFigure(trophies.colors[shelf.count % trophies.colors.length])
    const effects = createShotEffects(built.scene)
    const soundtrack = map.createSounds(sounds)
    const blood = await createBlood({ renderer, scene: built.scene, look: built.look, layout, onHands: (...much) => stained.add(...much), low: lowGraphics, pause })
    await pause()
    const makeBody = map.createBodies?.({ scene: built.scene, ground: layout.terrain.elevation, blood, speaker: story.speaker })
      ?? (map.skins && createMonsterBody(built.scene, map.skins, layout.terrain))
    await makeBody?.prepare?.(pause)
    // What her story can ask for: the day to break, the way home, and monsters.
    const targets = []
    const trip = {
      layout, targets, door: layout.door,
      turn: breakDay,
      open() {
        w.run.phase = 'clear'
        openWay()
      },
      spawn: type => w.horde.spawn(camera.position, visibleFrom(viewNow()), type),
      place: (type, at, body, how) => w.horde.place(type, at, camera.position, body, how),
      get alive() { return w.horde.list.filter(m => Number.isFinite(m.health)).length },
      get list() { return w.horde.list },
      strike,
      // The boss has gone down for good.
      fell(m) {
        w.horde.remove(m)
        sounds.kill()
        reward(coinSpec.kill[m.type], 'Boss defeated')
      },
    }
    const tale = await story.join({ map, renderer, built, layout, sounds: soundtrack, pause, blood, trip, bodies: makeBody, stain(level) { stained.level = level && Math.max(stained.level, level) } })
    // Someone else may come by in this map.
    const visitor = tale?.finale ? null : await (map.loadGuest?.() ?? (deliveries[map.id] && import('../truck/index.js')))
    const guest = await visitor?.createGuest({ scene: built.scene, look: built.look, layout, sounds, blood, trip, pause, say: hud.say })
    // Compile the world's shaders, plain and cut at the doorway, before it shows.
    await pause()
    await Promise.all([compileViews(built.scene, cut), built.look.compile?.(), blood && compileHands(), bothSides])
    await meetShaders(pause)
    if (level === 0 && map === rotation.next() && order === orders) {
      hud.warm()
      await warmPortal(built, cut, toWorld, link, pause)
    }
    // A dev selection may change while shaders compile or warm. Keep builds serial
    // and never show a stale preview, even with several quick key presses.
    if (map !== rotation.next() || order !== orders) {
      soundtrack.dispose?.()
      tale?.leave()
      guest?.leave()
      makeBody?.dispose?.()
      blood?.dispose()
      built.dispose()
      preparing = false
      return prepare()
    }
    const rng = createRandom(seed ^ 0x9e3779b9)
    w = {
      level, layout, built, link, toWorld, toRoom, cut, rng, effects,
      sounds: soundtrack, story: tale, guest, posture: createPosture(), keepsake: null, clock: 0, blood, makeBody, targets, pace: 0,
      entered: false, broken: false, run: null, horde: null,
      health: combat.health, hurtSafe: 0, carrying: false,
      push: { x: 0, z: 0 }, dodge: null, dodgeWait: 0,
      punch: null, punchWait: 0, side: 1, canWait: 0, cans: [], third: views.thirdPerson, air: 0, rise: 0, shots: 0,
      boom: new Vector3(), boomReady: false,
      slot: 0, guns: new Map(), trigger: false, pulled: false, aiming: false, aim: 0, kick: 0, flash: 0, aside: 0, round: 0, turned: 0,
      cameraBoxes: layout.boxes,
    }
    preparing = false
  }

  // Unload a world: its scene and monsters. Then make the next one.
  function unload() {
    if (!w) return
    w.sounds.dispose?.()
    w.story?.leave()
    if (w.horde) w.horde.clear()
    else w.makeBody?.dispose?.()
    w.guest?.leave()
    if (cipe.model.parent === w.built.scene) roomScene.add(cipe.model)
    detachWeapon()
    w.blood?.dispose()
    w.built.dispose()
    w = null
    prepare()
  }

  // Home: E on the shut door, held, opens it onto the next world. Not
  // ready yet, the handle rattles. E on the open door shuts it again.
  function useDoor() {
    if (space !== 'room' || busy()) return
    if (doorway.open) {
      if (!w?.entered) doorway.toggle()
      return
    }
    holding = true
    hold = 0
  }

  function updateHome(dt) {
    stepFade(dt)
    if (space === 'world') return // straight there, while it was black
    hud.update(dt)
    hud.bare((bare = Math.max(0, bare - dt)) > 0)
    flower.update(dt, { on: save.carries })
    if (doorway.angle > 0) w?.built.animate(dt)
    shakeHandle(dt)
    const aimed = controls.active() && !controls.resting() && doorway.inView(camera) && !busy()
    if (holding && aimed && keys.has('KeyE') && !doorway.open) {
      hold = Math.min(1, hold + dt / journey.hold)
      if (hold >= 1) {
        holding = false
        if (w) {
          doorway.toggle()
          sounds.door()
        } else {
          rattle = portal.rattle
          sounds.rattle()
          hud.say('The handle rattles. Not yet…', 1.5)
        }
      }
    } else holding = false
    const prompt = w?.story?.finale ? 'Hold to take Pip’s flower back' : 'Hold to open the door'
    hud.prompt(aimed ? (doorway.open ? (w?.entered ? '' : 'Shut the door') : holding ? 'Opening…' : prompt) : '',
      holding ? hold : null)
    setDoorway(Boolean(w) && doorway.angle > roomDoor.open * 0.85)

    // Through the doorway into the world.
    if (w && doorway.open && crossedIn(roomEnd, lastEye, camera.position, -0.05)) {
      enterWorld()
      lastEye.copy(camera.position)
      return
    }
    lastEye.copy(camera.position)
    // Back home: once he is clear of the door it shuts, and the next world is made.
    if (w?.entered && doorway.open && local(roomEnd, camera.position).ahead > portal.shut) doorway.toggle()
    if (w?.entered && !doorway.open && doorway.angle === 0) {
      if (w.story?.over) sounds.shut()
      unload()
    }
  }

  // The handle rattles: the shut leaf shakes on its hinges.
  function shakeHandle(dt) {
    if (rattle <= 0 || !leaf) return
    rattle = Math.max(0, rattle - dt)
    leaf.rotation.y = -0.012 * Math.abs(Math.sin(rattle * 55)) * (rattle / portal.rattle)
    if (!rattle) leaf.rotation.y = -doorway.angle
    renderer.shadowMap.needsUpdate = true
  }

  const explain = () => hud.say('Clear the waves and defeat the boss to open the door.', 4)
  // The first wave turns the day, or her story does. how says how it breaks.
  function breakDay(how) {
    w.broken = true
    w.built.turn(w.sounds, how)
  }
  function openWay() {
    w.layout.seal(false)
    w.horde.fence()
    doorway.set(true)
    setDoorway(true)
    sounds.door()
  }
  // Nobody is left, so the door opens.
  function cleared() {
    openWay()
    if (w.guest) events.dispatchEvent(new Event('chaseFinished'))
    hud.say(w.guest && save.chapter !== 'free' ? 'The truck is gone. Go home.' : 'The way home is open.', 4)
  }
  // For testing: the truck and its toys are gone, as after the last lap.
  function finishChase() {
    if (busy()) return
    if (space !== 'world' || !w.guest || !w.run.locked) return hud.say('The truck isn’t here. Press M at home to pick its door.')
    save.rewind()
    for (const m of [...w.horde.list]) w.horde.remove(m)
    w.run.phase = 'clear'
    cleared()
    // Lamps off first, or their light stays on the road.
    Object.assign(w.guest.vehicle.lights, { power: 0, brake: 0 })
    w.guest.update(0, { cipe: camera.position, yaw: camera.rotation.y })
    w.guest.leave()
    w.guest = null
  }
  function enterWorld() {
    if (!w.entered) {
      w.entered = true
      rotation.entered(w.layout.map)
      doorsOpened++
      w.run = createRun(w.level, { last: w.story?.last, guest: w.guest })
      w.layout.seal(true)
      doorway.set(false)
      setDoorway(false)
      w.horde = createHorde({ layout: w.layout, rng: w.rng, health: w.run.settings.health, makeBody: w.makeBody })
      w.health = combat.health
      stamina.reset()
      if (!w.story?.start() && !w.guest) explain()
      w.guest?.start()
    }
    space = 'world'
    hud.bare(false)
    bare = 0
    w.sounds.enter?.()
    w.story?.pause(false)
    w.guest?.pause(false)
    w.air = controls.air
    w.rise = controls.rise
    camera.position.applyMatrix4(w.toWorld)
    camera.rotation.y += w.link.theta
    // Carry the shoulder camera through too, so the view doesn't jump.
    if (w.run.locked) {
      const facing = front(w.link.world)
      camera.position.x += facing.x * world.door.clearance
      camera.position.z += facing.z * world.door.clearance
      if (w.story?.begin) {
        const { at, her: [x, z] } = w.story.begin
        ;[camera.position.x, camera.position.z] = at
        const y = w.layout.terrain.elevation(x, z)
        camera.position.y = w.layout.terrain.elevation(...at) + player.eyeHeight
        turnTo({ x, y: y + guideSettings.size, z, ease: Infinity }, 1)
        w.story.begin = null
      }
      w.boomReady = false
    } else if (lastRoomView && lastRoomView !== camera) {
      w.boom.copy(lastRoomView.position).applyMatrix4(w.toWorld)
      w.boomReady = true
    } else w.boomReady = false
    w.third = views.thirdPerson
    // The gun in his hand at home is the one in his hand out here.
    const inHand = items.holding
    if (items.selected >= 0) items.select(items.selected)
    items.update(0, { active: false })
    w.built.scene.add(cipe.model)
    setGround({ floor: toe => collide(toe, 0.075, w.layout.boxes, w.layout.half), speed: staminaSpec.dodgeSpeed })
    worldResolution(true)
    camera.far = world.far
    camera.updateProjectionMatrix()
    refreshSlots()
    const carried = slots().indexOf(inHand)
    if (carried > 0) w.slot = carried
    else if (inHand) w.slot = 0
    attachWeapon()
    hud.world(true)
    hud.door(w.level + 1)
    hud.carrying(w.carrying)
    hud.coins(save.coins, purse.carried)
  }

  // Back through the opening into the room: bank the coins and any figure.
  // The first time without her nothing is said, and he still has her flower.
  function comeHome() {
    const alone = Boolean(w.story?.over)
    space = 'room'
    const lastLap = finale.home()
    chooseChapter()
    w.sounds.pause?.(true)
    w.story?.pause(true)
    w.guest?.pause(true)
    controls.resumeRoom(w.air, w.rise)
    camera.position.applyMatrix4(w.toRoom)
    camera.rotation.y -= w.link.theta
    if (w.third) views.seed(w.boom.clone().applyMatrix4(w.toRoom))
    if (views.thirdPerson !== w.third) views.toggle()
    roomScene.add(cipe.model)
    keep(null) // nothing from the story stays in his fist
    detachWeapon()
    wash()
    setAim(false)
    setGround(null)
    worldResolution(false)
    camera.far = roomFar
    camera.fov = baseFov
    camera.updateProjectionMatrix()
    hud.world(false)
    hud.door('')
    const banked = purse.bank()
    const notes = []
    if (banked) notes.push(`+${banked} coins banked`)
    if (w.carrying) {
      w.carrying = false
      if (shelf.add() >= 0) {
        trophyShelf.show(shelf.count)
        hud.shelf(shelf.count)
        if (!alone) sounds.pickup()
        notes.push(`Figure saved on the shelf: ${shelf.count}/${trophies.total}`)
      }
    }
    hud.carrying(false)
    hud.coins(save.coins, null)
    if (lastLap) notes.push('Open the door again. Take Pip’s flower back to her.')
    hud.say(alone ? '' : notes.length ? notes.join(' · ') : 'Home safe.', lastLap ? 7 : 3.5)
    if (alone) bare = guideSettings.home
    lastEye.copy(camera.position)
    onHome(alone ? null : currentId())
  }

  // Out of the world without the door. Returns the coins he had on him.
  function leave() {
    space = 'room'
    finale.lost()
    controls.resumeRoom(0, 0)
    roomScene.add(cipe.model)
    keep(null) // nothing from the story stays in his fist
    detachWeapon()
    wash()
    setAim(false)
    setGround(null)
    worldResolution(false)
    camera.far = roomFar
    camera.fov = baseFov
    camera.updateProjectionMatrix()
    doorway.set(false)
    setDoorway(false)
    unload()
    const lost = purse.lose()
    hud.world(false)
    hud.door('')
    hud.carrying(false)
    hud.coins(save.coins, null)
    return lost
  }
  // On his feet, somewhere in the room.
  function standAt({ x, z, yaw }) {
    camera.position.set(x, player.eyeHeight, z)
    camera.rotation.set(0, yaw, 0, 'YXZ')
    lastEye.copy(camera.position)
  }

  // Wake up in bed with nothing he carried.
  function blackout() {
    if (busy()) return
    fadeTo(1, () => {
      const carrying = w.carrying, alone = Boolean(w.story?.over)
      if (w.story?.finale || (w.guest && save.chapter !== 'free')) {
        rotation.choose(w.layout.map)
        doorsOpened = w.level
      } else chooseChapter()
      const lost = leave()
      standAt(journey.wake)
      controls.lieDown()
      const gone = [carrying && 'the figure', lost && `${lost} coins`].filter(Boolean).join(' and ')
      hud.say(alone ? '' : 'You woke up in bed.' + (gone ? ` You lost ${gone}.` : ''), 4.5)
      if (alone) bare = guideSettings.home
      renderer.shadowMap.needsUpdate = true
      fadeTo(0, null)
    })
  }

  // For testing: straight to a part of her story, to a later trip there, or
  // home for the first time without her. What he carries is lost.
  function replay(part) {
    if (busy()) return
    holding = false
    fadeTo(1, () => {
      const map = worlds.find(({ id }) => id === guideSettings.tour.map), home = part === 'home', last = ['finale', 'grab', 'plant'].includes(part)
      story.next(home || part === 'finale' ? null : part)
      // The rest of the story follows from there.
      save.rewind(last ? 'ready' : ['later', 'boss', 'finish'].includes(part) ? 'complete' : '')
      if (home) {
        save.tell('told')
        rotation.entered(map)
        chooseChapter()
      } else rotation.choose(map)
      orders++
      if (space === 'world') {
        if (views.thirdPerson !== w.third) views.toggle()
        doorsOpened = w.level // it doesn't get harder
        leave()
      } else {
        doorway.set(false)
        setDoorway(false)
        if (w) unload()
        else prepare()
      }
      // Just inside the door, and out of it as soon as there is a world.
      const ahead = front(roomEnd), step = portal.shut + 0.1
      const inside = { x: roomEnd.x + ahead.x * step, z: roomEnd.z + ahead.z * step, yaw: Math.atan2(-ahead.x, -ahead.z) }
      controls.stand()
      const go = () => {
        if (!home && !w) return fadeTo(1, go)
        if (home) {
          standAt(inside)
          hud.say('')
          sounds.shut()
          bare = guideSettings.home
          onHome(null)
        } else {
          standAt({ x: roomEnd.x, z: roomEnd.z, yaw: inside.yaw + Math.PI })
          enterWorld()
        }
        fadeTo(0, null)
      }
      go()
    })
  }

  // Weapons: fists in slot 1, then the equipped guns.
  function slots() { return ['fist', ...save.loadout].slice(0, 5) }
  function refreshSlots() {
    const ids = slots()
    if (w.slot >= ids.length) w.slot = 0
    for (const id of ids.slice(1)) if (!w.guns.has(id)) w.guns.set(id, createGunState(id, save))
  }
  // Each gun as the Armory holds it: the model about its centre for the
  // first-person hands, and a copy for Cipe's palm in the shoulder view.
  const heldGuns = new Map()
  function heldGun(id) {
    if (!heldGuns.has(id)) {
      const model = createFirearmModel(gunSpec(id))
      model.updateMatrixWorld(true)
      const middle = new Box3().setFromObject(model, true).getCenter(new Vector3())
      const object = new Group()
      object.add(model)
      model.position.sub(middle)
      const carried = object.clone()
      carried.traverse(node => node.layers.set(1))
      carried.quaternion.copy(restTurn)
      heldGuns.set(id, { id, object, carried })
    }
    const item = heldGuns.get(id)
    item.action = w?.guns.get(id) ?? null
    return item
  }
  // As in the bedroom, -1 means nothing in hand. Slot 0 raises fists.
  const currentId = () => slots()[w.slot] ?? null
  const scaleProbe = new Vector3()
  function attachWeapon() {
    detachWeapon()
    const id = currentId()
    if (!id || id === 'fist') return
    const item = heldGun(id)
    item.carried.scale.setScalar(1 / cipe.grip.getWorldScale(scaleProbe).x)
    cipe.grip.add(item.carried)
    viewModel.rig.add(item.object)
  }
  // Something from the story in his hand, instead of a weapon.
  function keep(name) {
    if (w.keepsake === name) return
    const { [w.keepsake]: last, [name]: next } = viewModel.keepsakes
    last?.carried.removeFromParent()
    last?.object.removeFromParent()
    w.keepsake = name
    if (name) detachWeapon()
    else attachWeapon()
    if (!next) return
    next.carried.scale.setScalar(1 / cipe.grip.getWorldScale(scaleProbe).x)
    cipe.grip.add(next.carried)
    viewModel.rig.add(next.object)
  }
  function detachWeapon() {
    for (const item of heldGuns.values()) {
      item.carried.removeFromParent()
      item.object.removeFromParent()
    }
    hands.update(null, null, 0)
  }
  function select(slot) {
    if (slot >= slots().length || slot === w.slot) return
    w.guns.get(currentId())?.cancelBurst()
    w.slot = slot
    w.punch = null
    w.trigger = false
    if (slot <= 0) setAim(false)
    attachWeapon()
  }
  function setAim(on) {
    if (w) w.aiming = on
    document.body.classList.toggle('aiming', on)
  }

  // Input while beyond the door. The room's own handlers ignore these keys out here.
  document.addEventListener('keydown', event => {
    keys.add(event.code)
    if (import.meta.env.DEV && controls.active() && !event.repeat) {
      if (event.code === 'KeyT') return finishChase()
      if (event.code === 'KeyK') return replay('finale')
    }
    if (import.meta.env.DEV && event.code === 'KeyM' && space === 'room' && controls.active() && !event.repeat && !busy()) {
      if (doorway.open || doorway.angle || w?.entered || holding) return hud.say('Close the door first.')
      const next = rotation.cycle()
      hud.say(`Next door · ${next.name}`)
      if (w && w.layout.map !== next) unload()
      return
    }
    if (space !== 'world' || !controls.active() || event.repeat || busy()) return
    if (event.code === 'Space') {
      event.preventDefault()
      jump()
    }
    if (event.code === 'KeyC') dodge()
    if (event.code === 'KeyV') w.third = !w.third
    if (event.code === 'KeyE') {
      const { body } = w.story ?? {}
      if (body?.ask) body.pressed = true
      else if (body?.seat) standUp()
      else pickUp()
    }
    if (event.code === 'KeyR') reload()
    const digit = /^Digit([1-5])$/.exec(event.code)?.[1]
    if (digit && armed()) select(digit - 1 === w.slot ? -1 : digit - 1)
  })
  document.addEventListener('keyup', event => keys.delete(event.code))
  window.addEventListener('blur', () => {
    keys.clear()
    if (w) w.trigger = false
    setAim(false)
  })
  document.addEventListener('wheel', event => {
    if (space !== 'world' || !controls.active() || !event.deltaY || !armed()) return
    const n = slots().length
    const step = Math.sign(event.deltaY)
    select(w.slot < 0 ? (step > 0 ? 0 : n - 1) : (w.slot + step + n) % n)
  }, { passive: true })
  document.addEventListener('mousedown', event => {
    if (!controls.active() || busy()) return
    if (space === 'room') return
    if (w.story && !armed()) {
      if (event.button === 0) w.story.body.clicked = true
      return
    }
    const id = currentId()
    if (!id) return
    if (event.button === 0) {
      if (id === 'fist') punch()
      else { w.trigger = true; w.pulled = false }
    }
    if (event.button === 2) {
      if (id === 'fist') throwCan()
      else setAim(true)
    }
  })
  document.addEventListener('mouseup', event => {
    if (!w) return
    if (event.button === 0) w.trigger = false
    if (event.button === 2) setAim(false)
  })
  canvas.addEventListener('contextmenu', event => event.preventDefault())

  function moveInput() {
    const right = keys.has('KeyD') - keys.has('KeyA')
    const forward = keys.has('KeyW') - keys.has('KeyS')
    const yaw = camera.rotation.y
    const x = right * Math.cos(yaw) - forward * Math.sin(yaw)
    const z = -(forward * Math.cos(yaw) + right * Math.sin(yaw))
    const length = Math.hypot(x, z)
    return length ? { x: x / length, z: z / length } : null
  }

  // Her story keeps his weapons away, and may put something else in his hands.
  const armed = () => !w.story || (w.story.body.armed && !w.story.body.hands)
  // Not while he sits, kneels or carries someone.
  const rooted = () => w.posture.busy || w.posture.low > 0.1 || w.story?.body.hands === 'her' || Boolean(w.story?.body.still)
  function dodge() {
    if (w.dodge || w.dodgeWait > 0 || rooted()) return
    if (!stamina.spend(staminaSpec.dodge)) return sounds.tired()
    // Along the keys held, or straight back without any.
    const yaw = camera.rotation.y
    const direction = moveInput() ?? { x: Math.sin(yaw), z: Math.cos(yaw) }
    w.dodge = { ...direction, time: 0 }
    sounds.dodge()
  }

  // Off the bench, or his knees, once he is all the way down.
  function standUp() {
    if (w.posture.sit === 1) w.story.body.seat = null
    if (w.posture.low === 1) w.story.body.kneel = null
  }
  // On his knees he leans forward to look down, so his eyes are ahead of the
  // rest of him. This far, seen from the inside.
  const leaning = () => w.third ? 0 : avatar.kneel.ahead * w.posture.low * smoothstep(-camera.rotation.x, 0.45, 1.1)
  // Her story turns his view towards a place, for a moment.
  function turnTo({ x, y, z, ease = 7 }, dt) {
    const { position, rotation } = camera, ahead = leaning(), k = 1 - Math.exp(-ease * dt)
    const dx = x - position.x + ahead * Math.sin(rotation.y), dz = z - position.z + ahead * Math.cos(rotation.y)
    rotation.y += angleDelta(rotation.y, Math.atan2(-dx, -dz)) * k
    rotation.x = clamp(rotation.x + (Math.atan2(y - position.y, Math.hypot(dx, dz)) - rotation.x) * k, -1.4, 1.4)
  }
  // It can also put him somewhere else while the screen is black.
  function putAt({ x, z, look = null, low = 0 }) {
    camera.position.set(x, w.layout.terrain.elevation(x, z) + player.eyeHeight, z)
    w.push.x = w.push.z = 0
    w.dodge = null
    w.boomReady = false
    w.posture.drop(low)
    if (look) turnTo({ ...look, ease: Infinity }, 1)
  }

  // Left and right fists in turn.
  function punch() {
    if (w.punch || w.punchWait > 0) return
    w.side = -w.side
    w.punch = { time: 0, done: false, side: w.side }
    w.punchWait = combat.punch.cooldown
    sounds.swing()
  }

  // Only from the ground. Moving keeps going through the air.
  function jump() {
    if (w.air > 0 || w.rise > 0 || w.dodge || rooted()) return
    w.rise = world.jump.speed
    sounds.dodge()
  }

  function reload() {
    const gun = w.guns.get(currentId())
    if (gun?.reload()) sounds.reload()
  }

  const viewNow = () => (w.third ? follow : camera)
  const aimPoint = new Vector3(), from = new Vector3(), toward = new Vector3()
  function throwCan() {
    if (w.canWait > 0) return
    w.canWait = combat.can.cooldown
    // Aim where the middle of the screen points, from Cipe's hand.
    const view = viewNow()
    view.getWorldDirection(toward)
    let distance = rayBoxes(w.layout.boxes, view.position, toward, 60)
    distance = w.layout.terrain.groundRay(view.position, toward, distance)
    aimPoint.copy(view.position).addScaledVector(toward, distance)
    cipe.grip.getWorldPosition(from)
    from.y = Math.max(from.y, w.layout.terrain.elevation(from.x, from.z) + 1.1)
    // A straight line at the can's speed, lifted to cancel the drop.
    const { speed, gravity } = combat.can
    const time = Math.max(0.05, aimPoint.distanceTo(from) / speed)
    const can = {
      x: from.x, y: from.y, z: from.z,
      vx: (aimPoint.x - from.x) / time,
      vz: (aimPoint.z - from.z) / time,
      vy: (aimPoint.y - from.y) / time + gravity * time / 2,
      age: 0, mesh: new Mesh(canGeometry, canMaterial),
    }
    can.mesh.position.set(can.x, can.y, can.z)
    w.built.scene.add(can.mesh)
    w.cans.push(can)
    sounds.throw()
  }

  // A shot: rays from the middle of the screen, spread by the gun, from
  // Cipe's depth so nothing behind him is hit. Tracers start at the muzzle.
  const shotDirection = new Vector3(), right = new Vector3(), up = new Vector3(), start = new Vector3()
  const end = new Vector3(), muzzle = new Vector3()
  function fire(gun) {
    const shot = gun.fire(w.aiming)
    if (!shot) return
    if (shot.empty) {
      sounds.empty()
      if (gun.reloading) sounds.reload()
      return
    }
    const view = viewNow()
    view.updateMatrixWorld()
    view.getWorldDirection(toward)
    right.setFromMatrixColumn(view.matrixWorld, 0)
    up.setFromMatrixColumn(view.matrixWorld, 1)
    const skip = Math.max(0, toward.dot(start.subVectors(camera.position, view.position)))
    // From the end of the barrel: the gloved gun in first person, his palm's copy behind him.
    const item = heldGun(gun.id)
    const shown = w.third ? item.carried.children[0] : item.object.children[0]
    shown.updateMatrixWorld(true)
    shown.localToWorld(muzzle.set(gun.spec.muzzle, 0, 0))
    let anyHit = false, killed = false
    const struck = new Map() // what each monster takes of it
    const { boxes, stops } = w.layout, cover = stops ? boxes.filter(stops) : boxes
    for (const pellet of shot.pellets) {
      shotDirection.copy(toward).addScaledVector(right, Math.tan(pellet.yaw)).addScaledVector(up, Math.tan(pellet.pitch)).normalize()
      start.copy(view.position).addScaledVector(shotDirection, skip)
      let distance = Math.min(gun.spec.range, rayBoxes(cover, start, shotDirection, gun.spec.range))
      distance = w.layout.terrain.groundRay(start, shotDirection, distance)
      const hit = rayMonsters(w.horde.list, start, shotDirection, distance)
      if (hit) distance = hit.distance
      // Anything else that can be shot, if it is nearer.
      let target = null
      for (const other of w.targets) {
        const near = other.rayDistance(start, shotDirection, distance)
        if (near < distance) {
          distance = near
          target = other
        }
      }
      end.copy(start).addScaledVector(shotDirection, distance)
      w.effects.tracer(muzzle, end)
      if (target) anyHit = target.hit({ at: end, way: shotDirection, damage: gun.spec.damage }) || anyHit
      else if (hit) {
        const { monster } = hit
        if (!struck.has(monster)) struck.set(monster, { pellets: 0, head: false, at: end.clone(), way: new Vector3() })
        const how = struck.get(monster)
        how.pellets++
        how.way.add(shotDirection)
        how.head ||= monster.body?.isHead?.(start, shotDirection) ?? false
      }
    }
    for (const [monster, { pellets, head, at, way }] of struck) {
      anyHit = true
      // Most of a shotgun's load takes something off.
      const heavy = shot.pellets.length > 1 && pellets >= shot.pellets.length * 0.4
      if (strike(monster, gun.spec.damage * pellets, way.x, way.z, gun.spec.push * pellets, { at, way: way.normalize(), head, heavy, shot: true })) killed = true
    }
    if (anyHit) hud.hit(killed)
    // Recoil: the view kicks up and a little sideways, the gun jumps back.
    const kick = gun.spec.recoil * (w.aiming ? 0.6 : 1)
    camera.rotation.x = clamp(camera.rotation.x + kick, -1.4, 1.4)
    camera.rotation.y += (w.rng() - 0.5) * kick * 0.5
    w.shots++
    w.effects.flash(muzzle)
    sounds.shot(gun.spec.kick, gun.spec.mode === 'Bolt' || gun.spec.mode === 'Lever')
  }

  // A fist or a can against something hard that is no monster, from here and
  // this far that way. Returns whether it met anything.
  function bump(at, direction, far) {
    for (const target of w.targets) {
      const distance = target.solid ? target.rayDistance(at, direction, far) : Infinity
      if (distance >= far) continue
      if (target.hit({ at: end.copy(at).addScaledVector(direction, distance), way: direction, blunt: true })) hud.hit(false)
      return true
    }
    return false
  }

  function pickUp() {
    const { figure } = w.layout
    if (!w.built.figure.visible || w.carrying || Math.hypot(camera.position.x - figure.x, camera.position.z - figure.z) > journey.pickup) return
    w.carrying = true
    w.built.takeFigure()
    hud.carrying(true)
    sounds.pickup()
    hud.say(w.run.locked ? 'Figure secured. Survive to bring it home.' : 'Got it! Take it home.', 2.5)
  }

  function hurt(damage, monster) {
    const safe = w.dodge && w.dodge.time < staminaSpec.safe
    if (safe || w.hurtSafe > 0 || busy()) return
    w.health -= damage
    w.hurtSafe = combat.hurtSafe
    const dx = camera.position.x - monster.x, dz = camera.position.z - monster.z
    const length = Math.hypot(dx, dz) || 1
    w.push.x += dx / length * combat.playerPush
    w.push.z += dz / length * combat.playerPush
    hud.hurt()
    sounds.hurt()
    if (w.health <= 0) {
      w.health = 0
      blackout()
    }
  }

  function reward(amount, source) {
    if (w.story?.rewards === false) return
    purse.add(amount)
    hud.coins(save.coins, purse.carried)
    hud.reward(amount, source)
    sounds.coin()
  }

  // All attacks share this kill confirmation, including ranged hits. at is
  // where it lands and way the direction, if it was a shot or a can.
  const blow = new Vector3(), landed = new Vector3()
  function strike(monster, damage, dx, dz, push, { at = null, way = null, head = false, heavy = false, shot = false } = {}) {
    const { spec, body } = monster
    way ??= blow.set(dx, 0, dz).normalize()
    at ??= landed.set(monster.x - way.x * spec.radius * 0.7, (monster.y ?? 0) + spec.height * 0.66, monster.z - way.z * spec.radius * 0.7)
    body?.struck?.({ x: way.x, z: way.z, head, heavy, shot })
    const dead = w.horde.hit(monster, damage, dx, dz, push)
    if (body?.bleeds) w.blood?.hit(at, way, { damage, dead, heavy: heavy || (head && shot), scale: spec.height > 2.5 ? 1.25 : 1 })
    if (dead) {
      sounds.kill()
      reward(coinSpec.kill[monster.type], monster.spec.slam ? 'Boss defeated' : 'Monster kill')
      return true
    }
    sounds.hit()
    return false
  }

  // Third person: over the right shoulder, pulled in front of cover. The
  // boom may pass back through the doorway, leaving the lens in the room.
  const pivot = new Vector3(), look = new Vector3(), desired = new Vector3(), boomDirection = new Vector3(), upwards = new Vector3(0, 1, 0)
  function boomBlock(direction, length) {
    let distance = rayBoxes(w.cameraBoxes, pivot, direction, length)
    if (w.run.locked) return distance
    const f = front(w.link.world)
    const facing = direction.x * f.x + direction.z * f.z
    const ahead = local(w.link.world, pivot).ahead
    if (facing < -1e-6 && ahead >= 0) {
      const t = ahead / -facing
      const across = local(w.link.world, { x: pivot.x + direction.x * t, z: pivot.z + direction.z * t }).across
      const y = pivot.y + direction.y * t
      const inside = Math.abs(across) < opening.width / 2 - 0.05 && y > 0.05 && y < opening.height - 0.05
      // Through the opening there is only the room: no cover, and plenty of space.
      if (inside && t < distance) distance = length
      else if (!inside) distance = Math.min(distance, t)
    }
    return distance
  }
  // How far to the right the lens can be: not into a wall beside him.
  function beside(yaw, far) {
    const { margin } = world.camera
    boomDirection.set(Math.cos(yaw), 0, -Math.sin(yaw))
    return Math.min(far, Math.max(0, rayBoxes(w.cameraBoxes, camera.position, boomDirection, far + margin) - margin))
  }
  // The side of him and someone else with the most room to see them from.
  function roomier() {
    const { turn, ahead, back } = world.side, facing = camera.rotation.y
    pivot.copy(camera.position)
    pivot.x -= Math.sin(facing) * ahead
    pivot.z -= Math.cos(facing) * ahead
    const room = angle => rayBoxes(w.cameraBoxes, pivot, boomDirection.set(Math.sin(facing + angle), 0, Math.cos(facing + angle)), back + world.camera.margin)
    return room(-turn) > room(turn) ? -1 : 1
  }
  function placeFollow(dt) {
    const fov = baseFov * lerp(1, aiming.zoom, w.aim)
    if (follow.aspect !== camera.aspect || follow.fov !== fov) {
      follow.aspect = camera.aspect
      follow.fov = fov
      follow.updateProjectionMatrix()
    }
    const spec = world.camera, { scene, kneel, side } = world
    w.aside = damp(w.aside, w.story?.body.aside ?? 0, scene.ease, dt)
    const round = w.story?.body.round ?? 0
    if (!round && w.round < 0.01) w.turned = 0
    if (round && !w.turned) w.turned = roomier()
    w.round = damp(w.round, round, side.ease, dt)
    // How the view hangs behind him: usually, in a scene, face to face with
    // someone, and on his knees.
    const hang = part => lerp(lerp(lerp(spec[part], scene[part], w.aside), side[part], w.round), kneel[part], w.posture.low)
    const facing = camera.rotation.y, around = side.turn * w.turned * w.round, yaw = facing + around
    camera.getWorldDirection(look).applyAxisAngle(upwards, around)
    const shoulder = beside(yaw, lerp(hang('shoulder'), aiming.shoulder, w.aim))
    pivot.copy(camera.position)
    pivot.x += Math.cos(yaw) * shoulder - Math.sin(facing) * side.ahead * w.round
    pivot.z -= Math.sin(yaw) * shoulder + Math.cos(facing) * side.ahead * w.round
    desired.copy(pivot).addScaledVector(look, -lerp(hang('back'), aiming.back, w.aim))
    desired.y += hang('lift')
    boomDirection.subVectors(desired, pivot)
    const length = boomDirection.length()
    boomDirection.divideScalar(length)
    const hit = boomBlock(boomDirection, length + spec.margin)
    if (hit < length + spec.margin) desired.copy(pivot).addScaledVector(boomDirection, Math.max(0.3, hit - spec.margin))
    desired.y = Math.max(desired.y, w.layout.terrain.elevation(desired.x, desired.z) + 0.35)
    if (w.boomReady) w.boom.lerp(desired, 1 - Math.exp(-spec.ease * dt))
    else w.boom.copy(desired)
    // Never let the smoothing drag the lens behind cover.
    boomDirection.subVectors(w.boom, pivot)
    const now = boomDirection.length()
    boomDirection.divideScalar(now || 1)
    const blocked = boomBlock(boomDirection, now + spec.margin)
    if (blocked < now + spec.margin) w.boom.copy(pivot).addScaledVector(boomDirection, Math.max(0.3, blocked - spec.margin))
    w.boomReady = true
    follow.position.copy(w.boom)
    follow.lookAt(look.multiplyScalar(30).add(pivot))
    follow.updateMatrixWorld()
  }

  const frustum = new Frustum(), projection = new Matrix4(), probe = new Vector3()
  function visibleFrom(view) {
    view.updateMatrixWorld()
    projection.multiplyMatrices(view.projectionMatrix, view.matrixWorldInverse)
    frustum.setFromProjectionMatrix(projection)
    const inView = (x, y, z) => frustum.containsPoint(probe.set(x, w.layout.terrain.elevation(x, z) + y, z))
    const opaque = w.layout.boxes.filter(w.layout.opaque)
    const hidden = hiddenFrom(camera.position, opaque, inView, sightHeight)
    return (x, z, height) => !hidden(x, z, height)
  }

  // Cipe's body is drawn on both sides while he stands in the doorway, so
  // the part of him through the opening is never cut off.
  const home = new Matrix4(), moved = new Matrix4()
  let bodyHome = null
  function bodyNearDoorway() {
    const frame = space === 'world' ? w.link.world : roomEnd
    const at = local(frame, camera.position)
    return Math.abs(at.ahead) < portal.body && Math.abs(at.across) < 1.2
  }
  function placeBody(scene, matrix) {
    if (!bodyHome) {
      cipe.model.updateMatrix()
      home.copy(cipe.model.matrix)
      bodyHome = cipe.model.parent
    }
    moved.multiplyMatrices(matrix, home)
    moved.decompose(cipe.model.position, cipe.model.quaternion, cipe.model.scale)
    scene.add(cipe.model)
  }
  function restoreBody() {
    if (!bodyHome) return
    home.decompose(cipe.model.position, cipe.model.quaternion, cipe.model.scale)
    bodyHome.add(cipe.model)
    bodyHome = null
  }

  // Called by the room after drawing itself: the world through the open doorway.
  function drawDoorway(view) {
    lastRoomView = view
    if (!w || doorway.angle < 0.01 || space !== 'room') return
    const visible = portals.draw({
      view, frame: roomEnd, other: w.built.scene, carry: w.toWorld, cut: w.cut, far: world.far,
      around: enter => {
        if (!bodyNearDoorway()) return
        if (enter) placeBody(w.built.scene, w.toWorld)
        else restoreBody()
      },
    })
    if (visible) w.story?.preview?.()
  }

  // Draw the world from beyond the door, or the room if the shoulder
  // camera hangs back through the doorway, with the other side in the opening.
  const turn = new Quaternion(), upAxis = new Vector3(0, 1, 0)
  function drawFromWorld(view) {
    if (w.story?.draw?.(view)) return 'world'
    const near = bodyNearDoorway()
    if (!w.run.locked && view === follow && local(w.link.world, view.position).ahead < 0) {
      // The lens is in the room: carry it there and look out through the doorway.
      roomFollow.fov = follow.fov
      roomFollow.aspect = follow.aspect
      roomFollow.near = follow.near
      roomFollow.far = roomFar
      roomFollow.updateProjectionMatrix()
      roomFollow.position.copy(follow.position).applyMatrix4(w.toRoom)
      turn.setFromAxisAngle(upAxis, -w.link.theta)
      roomFollow.quaternion.copy(follow.quaternion).premultiply(turn)
      roomFollow.updateMatrixWorld()
      placeBody(roomScene, w.toRoom)
      renderer.render(roomScene, roomFollow)
      restoreBody()
      portals.draw({ view: roomFollow, frame: roomEnd, other: w.built.scene, carry: w.toWorld, cut: w.cut, far: world.far })
      return 'room'
    }
    renderer.render(w.built.scene, view)
    if (w.run.locked || doorway.angle < 0.01) return 'world'
    const throughDoor = portals.draw({
      view, frame: w.link.world, other: roomScene, carry: w.toRoom, cut: roomCut, far: roomFar,
      around: enter => {
        if (!near) return
        if (enter) placeBody(roomScene, w.toRoom)
        else restoreBody()
      },
    })
    return throughDoor ? 'portal' : 'world'
  }

  function update(dt) {
    stepFade(dt)
    // Blackout can finish here and unload the world during this frame.
    if (space === 'room') return
    hud.update(dt)
    doorway.update(dt)
    const { layout, built, run, horde } = w
    const { elevation, limit, speedAt } = layout.terrain
    w.clock += dt
    if (!busy() && dt > 0) {
      w.hurtSafe -= dt
      w.punchWait -= dt
      w.canWait -= dt
      w.dodgeWait -= dt
      // Moving: walk, sprint with Shift, or dash while dodging.
      const body = w.story?.body
      const wanted = moveInput()
      if (body) {
        body.down = keys.has('KeyE')
        body.moving = Boolean(wanted)
        body.first = !w.third
        if (body.put) putAt(body.put)
        if (body.shove) {
          w.push.x += body.shove.x * combat.pushDecay
          w.push.z += body.shove.z * combat.pushDecay
        }
        body.put = body.shove = null
        // A punch that is part of a scene. It lands where the scene says.
        if (body.jab) {
          w.side = body.jab
          w.punch = { time: 0, done: true, side: body.jab }
          sounds.swing()
          body.jab = 0
        }
        // The keys that brought him here don't get him up again.
        if (!wanted) w.settled = Boolean(body.seat || body.kneel)
        else if (w.settled && !body.still) standUp()
        if (!body.seat && !body.kneel) w.settled = false
      }
      const input = body?.still || w.posture.busy ? null : wanted
      const sprinting = stamina.update(dt, keys.has('ShiftLeft') || keys.has('ShiftRight') ? Boolean(input) && !w.dodge && !w.aiming && !rooted() : false)
      let vx = 0, vz = 0
      if (w.dodge) {
        w.dodge.time += dt
        vx = w.dodge.x * staminaSpec.dodgeSpeed
        vz = w.dodge.z * staminaSpec.dodgeSpeed
        if (w.dodge.time >= staminaSpec.dodgeTime) {
          w.dodge = null
          w.dodgeWait = staminaSpec.dodgeCooldown
        }
      } else if (input) {
        const speed = (sprinting ? world.sprint : w.aiming ? world.walk * 0.6 : world.walk) * (body?.pace ?? 1)
        vx = input.x * speed
        vz = input.z * speed
      }
      const pace = speedAt(camera.position.x, camera.position.z)
      vx *= pace
      vz *= pace
      vx += w.push.x
      vz += w.push.z
      const fadePush = Math.exp(-combat.pushDecay * dt)
      w.push.x *= fadePush
      w.push.z *= fadePush
      const before = camera.position.clone()
      const distance = Math.hypot(vx, vz) * dt
      const steps = Math.max(1, Math.ceil(distance / (player.radius * 0.5)))
      const doorFrame = w.link.world
      const last = new Vector3()
      for (let i = 0; i < steps; i++) {
        last.copy(camera.position)
        camera.position.x += vx * dt / steps
        camera.position.z += vz * dt / steps
        // Squeeze through the opening, with the posts as its sides.
        const at = local(doorFrame, camera.position)
        const inOpening = !run.locked && Math.abs(at.ahead) < 0.6 && Math.abs(at.across) < opening.width / 2
        collide(camera.position, inOpening ? portal.squeeze : player.radius, layout.boxes, layout.half)
        limit(camera.position, player.radius)
        // The back of the door is a solid panel: no way in from behind.
        const was = local(doorFrame, last), now = local(doorFrame, camera.position)
        if (!run.locked && was.ahead < 0 && now.ahead >= -0.15 && Math.abs(now.across) < opening.width / 2 + player.radius) {
          camera.position.x = last.x
          camera.position.z = last.z
        }
      }
      w.pace = Math.hypot(camera.position.x - before.x, camera.position.z - before.z) / dt
      // Up and down in a jump.
      if (w.air > 0 || w.rise > 0) {
        w.rise -= world.jump.gravity * dt
        w.air = Math.max(0, w.air + w.rise * dt)
        if (!w.air) w.rise = 0
      }
      w.eye = body ? w.posture.update(dt, body, camera.position, elevation) : player.eyeHeight
      camera.position.y = elevation(camera.position.x, camera.position.z) + w.eye + w.air
      const turnSpeed = player.keyboardLookSpeed * dt
      camera.rotation.y -= (keys.has('ArrowRight') - keys.has('ArrowLeft')) * turnSpeed
      camera.rotation.x = clamp(camera.rotation.x - (keys.has('ArrowDown') - keys.has('ArrowUp')) * turnSpeed, -1.4, 1.4)
      if (body?.look) turnTo(body.look, dt)

      // Home through the doorway.
      if (!run.locked && doorway.open && crossedIn(doorFrame, before, camera.position, -0.02)) {
        comeHome()
        return
      }

      const spawn = (type, fallback) => horde.spawn(camera.position, visibleFrom(viewNow()), type, fallback)
      // The first wave waits for the tour.
      for (const event of w.story?.touring ? [] : run.update(dt, horde.list.length, spawn)) {
        if ((event === 'wave' || event === 'boss') && !w.broken) breakDay()
        if (event === 'boss') sounds.warn()
        if (event === 'clear') cleared()
      }
      horde.update(dt, { player: camera.position, speed: run.speed, hurt })

      // A punch lands partway through.
      if (w.punch) {
        w.punch.time += dt
        if (!w.punch.done && w.punch.time >= combat.punch.hitAt) {
          w.punch.done = true
          const { damage, push } = combat.punch
          let landed = false, killed = false, wet = false
          for (const m of punchTargets(camera.position, camera.rotation.y, horde.list, layout.boxes)) {
            landed = true
            wet ||= m.body?.bleeds
            if (strike(m, damage, m.x - camera.position.x, m.z - camera.position.z, push)) killed = true
          }
          if (landed) {
            hud.hit(killed)
            if (wet && w.blood) stained.add(...bloodSettings.hands.punch)
          } else bump(camera.position, camera.getWorldDirection(toward), combat.punch.range)
        }
        if (w.punch.time >= combat.punch.time) w.punch = null
      }
      for (const can of [...w.cans]) {
        from.copy(can.mesh.position)
        const hit = stepCan(can, dt, horde.list, layout.boxes, elevation)
        can.mesh.position.set(can.x, can.y, can.z)
        const went = toward.subVectors(can.mesh.position, from).length()
        const met = !hit?.monster && bump(from, toward.normalize(), went)
        can.mesh.rotation.x += dt * 14
        if (!hit && !met) continue
        if (hit?.monster) hud.hit(strike(hit.monster, combat.can.damage, can.vx, can.vz, combat.can.push, { at: can.mesh.position }))
        else if (hit?.box && !met) sounds.clank()
        can.mesh.removeFromParent()
        w.cans.splice(w.cans.indexOf(can), 1)
      }

      // Guns: a held trigger for automatics, one shot per click otherwise.
      for (const gun of w.guns.values()) {
        const wasReloading = gun.reloading
        gun.update(dt)
        if (wasReloading && !gun.reloading && gun.id === currentId()) sounds.loaded()
      }
      if (!armed()) {
        w.trigger = false
        if (w.aiming) setAim(false)
      }
      const gun = armed() ? w.guns.get(currentId()) : null
      if (gun && (gun.bursting || (w.trigger && (gun.spec.auto || !w.pulled)))) {
        if (w.trigger) w.pulled = true
        fire(gun)
      }

      const pickedUp = collectCoins(built.loot, camera.position, dt, layout.map.loot.coinHeight)
      if (pickedUp) reward(pickedUp, 'Collected')
    }
    w.effects.update(dt)
    w.aim = damp(w.aim, w.aiming ? 1 : 0, aiming.ease, dt)
    const fov = baseFov * lerp(1, aiming.zoom, w.aim)
    if (Math.abs(camera.fov - fov) > 1e-3) {
      camera.fov = fov
      camera.updateProjectionMatrix()
    }

    // Empty hands use Cipe's relaxed pose.
    // The rig solves its gait on a local floor at zero, independent of altitude.
    const inHands = armed() ? null : w.story.body.hands ?? 'none'
    keep(inHands)
    flower.update(dt, { on: (w.story?.carries ?? save.carries) && inHands !== 'flower', glow: w.story?.glow, near: w.guest?.near })
    const id = inHands === 'fists' ? 'fist' : inHands ? null : currentId()
    const jab = w.punch ? Math.sin(clamp(w.punch.time / combat.punch.time, 0, 1) * Math.PI) : 0
    const grab = w.story?.body.grab ?? 0
    const punching = [w.punch?.side < 0 ? jab : 0, w.punch?.side > 0 ? jab : 0]
    const floorY = elevation(camera.position.x, camera.position.z)
    camera.position.y = (w.eye ?? player.eyeHeight) + w.air
    const held = w.guns.get(id)
    // In his arms she lies like the pillow does. Anything else goes in his fist.
    const item = inHands === 'her' ? 'pillow' : inHands in viewModel.keepsakes ? inHands : held?.id ?? null
    const { posture } = w
    // Kneeling, he sees his own arms around her.
    cipe.showArms(!w.third && inHands === 'her' && posture.low > 0.4)
    const pose = posture.sit > 0 ? { restWeight: posture.sit, bedPose: null, seated: () => true, standPose: { position: { y: player.eyeHeight }, pitch: camera.rotation.x } } : controls
    cipe.update(camera, pose, dt, item, { air: w.air, fists: id === 'fist', punch: punching.map(out => Math.max(out, 0.9 * grab)), gun: held?.spec, facing: posture.busy ? posture.facing : undefined, kneel: posture.low })
    camera.position.y += floorY
    cipe.model.position.y += floorY
    const aimFacing = camera.rotation.y + Math.PI
    if (held) {
      // Guns point where he aims.
      cipe.model.rotation.y += angleDelta(cipe.model.rotation.y, aimFacing) * (w.aiming || w.trigger ? 1 : 0.6)
    } else if (w.punch) cipe.model.rotation.y += angleDelta(cipe.model.rotation.y, aimFacing) * jab
    cipe.model.updateMatrixWorld(true)
    if (w.story) {
      const { arms } = w.story.body
      cipe.grip.getWorldPosition(from)
      Object.assign(arms, { x: from.x, y: from.y, z: from.z, yaw: camera.rotation.y })
      // In first person, where he can see what he is carrying.
      if (!w.third) {
        const { yaw } = arms
        Object.assign(arms, { x: camera.position.x - 0.6 * Math.sin(yaw), y: camera.position.y - 0.42, z: camera.position.z - 0.6 * Math.cos(yaw) })
      }
    }
    // The Armory's hands hold the gun: on screen, and in his palm for the shoulder view.
    if (held) {
      const item = heldGun(id)
      hands.update(item, item.action, dt, w.aiming, w.shots, camera, cipe.grip)
      hands.place(item, viewModel.rig)
    }
    w.shots = 0

    if (w.third) placeFollow(dt)
    const view = viewNow()
    built.update(dt, run.locked)
    const told = busy() ? null : w.story?.update(dt, { cipe: camera.position, yaw: camera.rotation.y, view, skip: controls.active() && keys.has(tourKey) })
    if (w.story) hud.fade(Math.max(fade, w.story.body.dark))
    w.guest?.update(busy() ? 0 : dt, { cipe: camera.position, yaw: camera.rotation.y })
    w.blood?.update(dt, camera.position, w.pace, w.air)
    if (told === 'end') explain()
    if (told === 'finished') {
      // The credits have already faded to black. Hand that fade to the room.
      fade = 1
      fadeTo(1, () => {
        save.finishStory()
        if (views.thirdPerson !== w.third) views.toggle()
        leave()
        controls.stand()
        standAt(journey.wake)
        controls.lieDown()
        onHome(null)
        renderer.shadowMap.needsUpdate = true
        fadeTo(0, null)
      })
    }
    if (told === 'skip') fadeTo(1, () => {
      w.story.skip()
      w.posture.reset()
      explain()
      fadeTo(0, null)
    })

    // While sealed the objective is the current wave. Afterward point home.
    hud.encounter(w.story?.encounter ?? (w.story?.touring ? { locked: false } : run), horde.list, horde.types)
    hud.homeward(run.locked ? null : homeMarker(view, camera.position, layout.door, innerWidth, innerHeight))
    hud.bars(w.health / combat.health, stamina.value / staminaSpec.max)
    hud.weapons(armed() ? slots() : [], w.slot)
    hud.ammo(id, held ? held.loaded : null, held ? held.reserve : null, held ? held.reloadShare : 0)
    const nearFigure = built.figure.visible && !w.carrying && Math.hypot(camera.position.x - layout.figure.x, camera.position.z - layout.figure.z) < journey.pickup
    const { ask = '', share = null, key = 'E', seat = null } = w.story?.body ?? {}
    if (!controls.active()) hud.prompt('')
    else if (ask) hud.prompt(ask, share, key, true)
    else if (seat && w.posture.sit === 1) hud.prompt('Get up', null, 'E', true)
    else hud.prompt(nearFigure ? 'Pick up the figure' : '')
    const ahead = leaning(), yaw = camera.rotation.y
    camera.position.x -= ahead * Math.sin(yaw)
    camera.position.z -= ahead * Math.cos(yaw)
    const frame = drawFromWorld(view)
    if (!w.third && (id || flower.shown || viewModel.keepsakes[inHands])) drawHands(id, punching, viewModel.keepsakes[inHands], grab)
    camera.position.x += ahead * Math.sin(yaw)
    camera.position.z += ahead * Math.cos(yaw)
    if (frame !== 'room') built.finishFrame?.(frame === 'portal')
  }

  // First person: the hands over the world, following the camera.
  const handScale = new Vector3()
  function drawHands(id, punching, keepsake, grab) {
    const fist = id === 'fist'
    viewModel.fists.forEach((hand, i) => {
      hand.visible = fist || (Boolean(keepsake) && i === 1)
      if (fist) poseFist(hand, punching[i], w.clock, grab)
      else if (hand.visible) poseHold(hand, w.clock, keepsake.object, keepsake.offset)
    })
    camera.updateMatrixWorld()
    camera.matrixWorld.decompose(viewModel.rig.position, viewModel.rig.quaternion, handScale)
    viewModel.rig.updateMatrixWorld(true)
    viewModel.scene.environment = roomScene.environment
    viewModel.scene.environmentIntensity = roomScene.environmentIntensity
    const auto = renderer.autoClear
    renderer.autoClear = false
    renderer.clearDepth()
    renderer.render(viewModel.scene, camera)
    renderer.autoClear = auto
  }

  // Both sides of the portal can be the active third-person view.
  const bothSides = compileViews(roomScene, roomCut)
  prepare()

  return {
    get away() { return space === 'world' },
    get busy() { return busy() },
    pause(paused) {
      if (space !== 'world') return
      w.sounds.pause?.(paused)
      w.story?.pause(paused)
      w.guest?.pause(paused)
    },
    useDoor, updateHome, update, drawDoorway, replay,
    // At home, over whatever is in his hands.
    drawKeepsake() { if (flower.shown) drawHands(null, [0, 0], null, 0) },
    say: (text, time = 2) => hud.say(text, time),
    // Called on getting home with a gun ID, 'fist', or null for empty hands.
    onHome(callback) { onHome = callback },
    // For automated checks.
    get state() {
      const base = { space, map: w?.layout.map.id, doorsOpened, shelf: shelf.count, ready: Boolean(w), coins: save.coins, carried: purse.carried, stained: stained.level }
      if (!w?.run) return base
      return {
        ...base, phase: w.run.phase, time: w.run.time, locked: w.run.locked, wave: w.run.wave,
        remaining: w.run.pending + w.run.inside + w.horde.list.length, monsters: w.horde.list.length,
        health: w.health, stamina: stamina.value, carrying: w.carrying, figure: w.layout.figure, door: w.layout.door,
        third: w.third, slot: w.slot, slots: slots(), tour: w.story?.state ?? null,
      }
    },
    get world() { return w },
    save,
  }
}
