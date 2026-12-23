import { BoxGeometry, CylinderGeometry, Frustum, Group, MathUtils, Matrix4, Mesh, MeshLambertMaterial, MeshBasicMaterial, PerspectiveCamera, Vector3 } from 'three'
import { combat, door as roomDoor, journey, player, room, stamina as staminaSpec, trophies, world } from '../config.js'
import { setGround } from '../gait.js'
import { createLayout, sightHeight } from './layout.js'
import { createRun } from './run.js'
import { createHorde, hiddenFrom } from './monsters.js'
import { createStamina, stepCan, swingTargets } from './combat.js'
import { collide, rayBoxes } from './space.js'
import { buildWorld, createMonsterBody } from './scene.js'
import { createHud } from './hud.js'
import { createSounds } from './audio.js'
import { createShelfRecord } from './shelf.js'
import { createTrophies } from './trophies.js'
import { createRandom } from './random.js'

const { clamp, damp } = MathUtils
const angleDelta = (from, to) => Math.atan2(Math.sin(to - from), Math.cos(to - from))

// Cipe's keyboard as a club: a flat dark slab with a green glow along the
// keys, held by one end.
function createKeyboard() {
  const pivot = new Group()
  pivot.name = 'keyboard'
  const slab = new Mesh(new BoxGeometry(0.035, 0.46, 0.15), new MeshLambertMaterial({ color: '#1d1f24' }))
  slab.position.y = 0.21
  const keys = new Mesh(new BoxGeometry(0.008, 0.42, 0.11), new MeshBasicMaterial({ color: '#39ff7a' }))
  keys.position.set(0.02, 0.21, 0)
  pivot.add(slab, keys)
  return pivot
}

const canGeometry = new CylinderGeometry(0.033, 0.033, 0.12, 12)
const canMaterial = new MeshLambertMaterial({ color: '#d8322b', emissive: '#40100c' })

// The trips through the bedroom door. The room hands over its scene,
// camera and controls. While away, update() runs the world and says what
// to draw; at home, updateHome() runs the door and the fade back in.
export function createJourney({ roomScene, camera, cipe, controls, items, doorway, canvas }) {
  const hud = createHud()
  const sounds = createSounds()
  const shelf = createShelfRecord()
  const trophyShelf = createTrophies(roomScene, shelf.count)
  const stamina = createStamina()
  const keyboard = createKeyboard()
  const follow = new PerspectiveCamera(camera.fov, camera.aspect, 0.1, world.far)
  follow.layers.enable(1) // Cipe's body is drawn on layer 1, like the room's shoulder view.
  const keys = new Set()
  const roomFar = camera.far
  let doorsOpened = 0
  let mode = 'home' // 'home' or 'world'
  let fade = 0, fadeTarget = 0, afterFade = null
  let hold = 0, holding = false
  let w = null // everything about the world being visited

  hud.shelf(shelf.count)
  hud.door('')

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

  // Home: E held on the closed door opens it, then fades into a new world.
  function startHold() {
    if (mode !== 'home' || busy() || doorway.open) return false
    holding = true
    return true
  }
  function stopHold() {
    holding = false
  }

  function updateHome(dt) {
    stepFade(dt)
    hud.update(dt)
    const aimed = controls.active() && !controls.resting() && doorway.inView(camera) && !busy()
    if (holding && aimed && keys.has('KeyE')) {
      hold = Math.min(1, hold + dt / journey.hold)
      if (!doorway.open && hold > 0.25) doorway.toggle()
      if (hold >= 1) {
        holding = false
        hold = 0
        sounds.door()
        fadeTo(1, enter)
      }
    } else {
      holding = false
      if (hold > 0 && doorway.open && !busy()) doorway.toggle()
      hold = 0
    }
    hud.prompt(aimed ? (holding ? 'Opening…' : 'Hold to open the door') : '', holding ? hold : null)
  }

  function enter() {
    const level = doorsOpened++
    const seed = (Math.random() * 2 ** 31) >>> 0
    const layout = createLayout(seed, level)
    const built = buildWorld(layout)
    const run = createRun(level)
    const rng = createRandom(seed ^ 0x9e3779b9)
    w = {
      layout, built, run, rng,
      horde: createHorde({ layout, rng, health: run.settings.health, makeBody: createMonsterBody(built.scene) }),
      health: combat.health, hurtSafe: 0, carrying: false, armed: false,
      push: { x: 0, z: 0 }, dodge: null, dodgeWait: 0,
      swing: null, swingWait: 0, canWait: 0, cans: [], third: true,
      boom: new Vector3(), boomReady: false, lastTick: Infinity,
    }
    // The camera boom also stops at the door frame.
    const across = Math.abs(Math.sin(layout.door.yaw)) > 0.5
    const frame = world.door.width + 0.5
    w.cameraBoxes = [...layout.boxes, { x: layout.door.x, z: layout.door.z,
      w: across ? 0.4 : frame, d: across ? frame : 0.4, h: world.door.height + 0.2 }]
    built.paintFigure(trophies.colors[shelf.count % trophies.colors.length])
    // Put away whatever was in hand. Room items stay in the hotbar at home.
    if (items.selected >= 0) items.select(items.selected)
    items.update(0, { active: false })
    built.scene.add(cipe.model)
    cipe.grip.add(keyboard)
    setGround({ floor: toe => collide(toe, 0.075, layout.boxes, layout.half), speed: staminaSpec.dodgeSpeed })
    camera.position.set(layout.spawn.x, player.eyeHeight, layout.spawn.z)
    camera.rotation.set(-0.12, layout.spawn.yaw, 0, 'YXZ')
    camera.far = world.far
    camera.updateProjectionMatrix()
    doorway.set(false)
    stamina.reset()
    mode = 'world'
    hud.world(true)
    hud.door(level + 1)
    hud.carrying(false)
    hud.say(level ? 'A new world. A little harder this time.' : 'Find the figure. Get back before the door closes.', 4)
    fadeTo(0, null)
  }

  // reason: 'home' through the door, 'dead', or 'closed' when the door shut.
  function leave(reason) {
    if (busy()) return
    if (reason === 'home') sounds.door()
    fadeTo(1, () => {
      const { built, horde, carrying } = w
      horde.clear()
      keyboard.removeFromParent()
      roomScene.add(cipe.model)
      built.dispose()
      w = null
      setGround(null)
      camera.far = roomFar
      camera.updateProjectionMatrix()
      doorway.set(false)
      mode = 'home'
      hud.world(false)
      hud.door('')
      hud.carrying(false)
      if (reason === 'home') {
        // Back in through the bedroom door, which shuts behind him.
        camera.position.set(-room.width / 2 + player.startInset, player.eyeHeight, roomDoor.z)
        camera.rotation.set(player.pitch, player.yaw + Math.PI * 0.35, 0, 'YXZ')
        if (carrying && shelf.add() >= 0) {
          trophyShelf.show(shelf.count)
          hud.shelf(shelf.count)
          sounds.pickup()
          hud.say(`Figure saved on the shelf: ${shelf.count}/${trophies.total}`, 4)
        } else hud.say('Home safe.', 2.5)
      } else {
        // Wake up in bed: stand beside it, then lie down, so getting up lands there.
        const { x, z, yaw } = journey.wake
        camera.position.set(x, player.eyeHeight, z)
        camera.rotation.set(0, yaw, 0, 'YXZ')
        controls.lieDown()
        const lost = carrying ? ' The figure you carried is gone.' : ''
        hud.say((reason === 'closed' ? 'The door closed on you. You woke up in bed.' : 'You woke up in bed.') + lost, 4.5)
      }
      fadeTo(0, null)
    })
  }

  // Input while away. The room's own handlers ignore these keys out here.
  document.addEventListener('keydown', event => {
    keys.add(event.code)
    if (mode !== 'world' || !controls.active() || event.repeat || busy()) return
    if (event.code === 'Space') {
      event.preventDefault()
      dodge()
    }
    if (event.code === 'KeyV') w.third = !w.third
    if (event.code === 'KeyE') pickUp()
  })
  document.addEventListener('keyup', event => keys.delete(event.code))
  window.addEventListener('blur', () => keys.clear())
  document.addEventListener('mousedown', event => {
    if (mode !== 'world' || !controls.active() || busy()) return
    if (event.button === 0) swing()
    if (event.button === 2) throwCan()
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

  function dodge() {
    if (w.dodge || w.dodgeWait > 0) return
    if (!stamina.spend(staminaSpec.dodge)) return sounds.tired()
    // Along the keys held, or straight back without any.
    const yaw = camera.rotation.y
    const direction = moveInput() ?? { x: Math.sin(yaw), z: Math.cos(yaw) }
    w.dodge = { ...direction, time: 0 }
    sounds.dodge()
  }

  function swing() {
    if (w.swing || w.swingWait > 0) return
    w.swing = { time: 0, done: false, side: (w.side = -(w.side || 1)) }
    w.swingWait = combat.swing.cooldown
    sounds.swing()
  }

  const aimPoint = new Vector3(), from = new Vector3(), toward = new Vector3()
  function throwCan() {
    if (w.canWait > 0) return
    w.canWait = combat.can.cooldown
    // Aim where the middle of the screen points, from Cipe's hand.
    const view = w.third ? follow : camera
    view.getWorldDirection(toward)
    let distance = rayBoxes(w.layout.boxes, view.position, toward, 60)
    if (toward.y < -1e-3) distance = Math.min(distance, -view.position.y / toward.y)
    aimPoint.copy(view.position).addScaledVector(toward, distance)
    keyboard.getWorldPosition(from)
    from.y = Math.max(from.y, 1.1)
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

  function pickUp() {
    const { figure } = w.layout
    if (w.carrying || Math.hypot(camera.position.x - figure.x, camera.position.z - figure.z) > journey.pickup) return
    w.carrying = true
    w.built.takeFigure()
    hud.carrying(true)
    sounds.pickup()
    hud.say('Got it! Take it home.', 2.5)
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
      leave('dead')
    }
  }

  function strike(monster, damage, dx, dz, push) {
    if (w.horde.hit(monster, damage, dx, dz, push)) sounds.kill()
    else sounds.hit()
  }

  // Third person: over the right shoulder, pulled in front of cover.
  const pivot = new Vector3(), look = new Vector3(), desired = new Vector3(), boomDirection = new Vector3()
  function placeFollow(dt) {
    if (follow.aspect !== camera.aspect) {
      follow.aspect = camera.aspect
      follow.updateProjectionMatrix()
    }
    const spec = world.camera
    const yaw = camera.rotation.y
    camera.getWorldDirection(look)
    pivot.copy(camera.position)
    pivot.x += Math.cos(yaw) * spec.shoulder
    pivot.z -= Math.sin(yaw) * spec.shoulder
    desired.copy(pivot).addScaledVector(look, -spec.back)
    desired.y += spec.lift
    boomDirection.subVectors(desired, pivot)
    const length = boomDirection.length()
    boomDirection.divideScalar(length)
    const hit = rayBoxes(w.cameraBoxes, pivot, boomDirection, length + spec.margin)
    if (hit < length + spec.margin) desired.copy(pivot).addScaledVector(boomDirection, Math.max(0.3, hit - spec.margin))
    desired.y = Math.max(desired.y, 0.35)
    if (w.boomReady) w.boom.lerp(desired, 1 - Math.exp(-spec.ease * dt))
    else w.boom.copy(desired)
    // Never let the smoothing drag the lens behind cover.
    boomDirection.subVectors(w.boom, pivot)
    const now = boomDirection.length()
    boomDirection.divideScalar(now || 1)
    const blocked = rayBoxes(w.cameraBoxes, pivot, boomDirection, now + spec.margin)
    if (blocked < now + spec.margin) w.boom.copy(pivot).addScaledVector(boomDirection, Math.max(0.3, blocked - spec.margin))
    w.boomReady = true
    follow.position.copy(w.boom)
    follow.lookAt(look.multiplyScalar(30).add(pivot))
  }

  const frustum = new Frustum(), projection = new Matrix4(), probe = new Vector3()
  function visibleFrom(view) {
    view.updateMatrixWorld()
    projection.multiplyMatrices(view.projectionMatrix, view.matrixWorldInverse)
    frustum.setFromProjectionMatrix(projection)
    const inView = (x, y, z) => frustum.containsPoint(probe.set(x, y, z))
    const hidden = hiddenFrom(camera.position, w.layout.boxes, inView, sightHeight)
    return (x, z, height) => !hidden(x, z, height)
  }

  function update(dt) {
    stepFade(dt)
    hud.update(dt)
    const { layout, built, run, horde } = w
    const view = w.third ? follow : camera
    const leaving = busy()
    if (!leaving && dt > 0) {
      w.hurtSafe -= dt
      w.swingWait -= dt
      w.canWait -= dt
      w.dodgeWait -= dt
      // Moving: walk, sprint with Shift, or dash while dodging.
      const input = moveInput()
      const sprinting = stamina.update(dt, keys.has('ShiftLeft') || keys.has('ShiftRight') ? Boolean(input) && !w.dodge : false)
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
        const speed = sprinting ? world.sprint : world.walk
        vx = input.x * speed
        vz = input.z * speed
      }
      vx += w.push.x
      vz += w.push.z
      const fadePush = Math.exp(-combat.pushDecay * dt)
      w.push.x *= fadePush
      w.push.z *= fadePush
      const distance = Math.hypot(vx, vz) * dt
      const steps = Math.max(1, Math.ceil(distance / (player.radius * 0.5)))
      for (let i = 0; i < steps; i++) {
        camera.position.x += vx * dt / steps
        camera.position.z += vz * dt / steps
        collide(camera.position, player.radius, layout.boxes, layout.half)
      }
      camera.position.y = player.eyeHeight
      const turn = player.keyboardLookSpeed * dt
      camera.rotation.y -= (keys.has('ArrowRight') - keys.has('ArrowLeft')) * turn
      camera.rotation.x = clamp(camera.rotation.x - (keys.has('ArrowDown') - keys.has('ArrowUp')) * turn, -1.4, 1.4)

      // The clock, the monsters and the door.
      for (const event of run.update(dt, horde.list.length)) {
        if (event === 'hunt') {
          sounds.warn()
          hud.say('Monsters! Run back to the door!', 3.5)
        }
        if (event === 'spawn') horde.spawn(camera.position, visibleFrom(view))
        if (event === 'closed') leave('closed')
      }
      horde.update(dt, { player: camera.position, speed: run.speed, hurt })
      if (run.phase === 'hunt') {
        const whole = Math.ceil(run.doorLeft)
        if (whole <= 10 && whole !== w.lastTick) sounds.tick()
        w.lastTick = whole
      }

      // The keyboard lands partway through the swing.
      if (w.swing) {
        w.swing.time += dt
        if (!w.swing.done && w.swing.time >= combat.swing.hitAt) {
          w.swing.done = true
          const { damage, push } = combat.swing
          for (const m of swingTargets(camera.position, camera.rotation.y, horde.list, layout.boxes)) {
            strike(m, damage, m.x - camera.position.x, m.z - camera.position.z, push)
          }
        }
        if (w.swing.time >= combat.swing.time) w.swing = null
      }
      for (const can of [...w.cans]) {
        const hit = stepCan(can, dt, horde.list, layout.boxes)
        can.mesh.position.set(can.x, can.y, can.z)
        can.mesh.rotation.x += dt * 14
        if (!hit) continue
        if (hit.monster) strike(hit.monster, combat.can.damage, can.vx, can.vz, combat.can.push)
        else if (hit.box) sounds.clank()
        can.mesh.removeFromParent()
        w.cans.splice(w.cans.indexOf(can), 1)
      }

      // Home through the glowing door, once he has stepped away from it.
      const toDoor = Math.hypot(camera.position.x - layout.door.x, camera.position.z - layout.door.z)
      if (toDoor > journey.enterRadius + 0.6) w.armed = true
      if (w.armed && toDoor < journey.enterRadius && run.phase !== 'closed') leave('home')
    }


    // Cipe holds the keyboard up. A swing twists him towards the aim and sweeps it across.
    cipe.update(camera, controls, dt, 'keyboard')
    const aimFacing = camera.rotation.y + Math.PI
    let sweep = 0
    if (w.swing) {
      const k = clamp(w.swing.time / combat.swing.time, 0, 1)
      sweep = Math.sin(k * Math.PI) * w.swing.side
      cipe.model.rotation.y += angleDelta(cipe.model.rotation.y, aimFacing) * Math.sin(k * Math.PI) + sweep * 0.55
      keyboard.rotation.set(-1.6 * Math.sin(k * Math.PI), 0, w.swing.side * (1.2 * k - 0.6))
    } else keyboard.rotation.set(damp(keyboard.rotation.x, 0, 12, dt), 0, damp(keyboard.rotation.z, 0, 12, dt))
    cipe.model.updateMatrixWorld(true)

    if (w.third) placeFollow(dt)
    const near = Math.hypot(view.position.x - layout.door.x, view.position.z - layout.door.z)
    built.update(dt, run.phase === 'hunt' ? run.doorLeft / journey.closing : run.phase === 'closed' ? 0 : 1, near)

    // The HUD: the timer and arrow once the hunt is on, bars and prompts.
    const toDoorX = layout.door.x - camera.position.x, toDoorZ = layout.door.z - camera.position.z
    const bearing = angleDelta(Math.atan2(-toDoorX, -toDoorZ), camera.rotation.y)
    hud.homeward(run.phase === 'hunt' ? run.doorLeft : null, bearing, Math.hypot(toDoorX, toDoorZ))
    hud.bars(w.health / combat.health, stamina.value / staminaSpec.max)
    const nearFigure = !w.carrying && Math.hypot(camera.position.x - layout.figure.x, camera.position.z - layout.figure.z) < journey.pickup
    hud.prompt(controls.active() && nearFigure ? 'Pick up the figure' : '')
    return { scene: built.scene, camera: view }
  }

  return {
    get away() { return mode === 'world' },
    get busy() { return busy() },
    startHold, stopHold, updateHome, update,
    // For automated checks.
    get state() {
      if (!w) return { mode, doorsOpened, shelf: shelf.count }
      return {
        mode, doorsOpened, shelf: shelf.count, phase: w.run.phase, time: w.run.time,
        doorLeft: w.run.doorLeft, monsters: w.horde.list.length, health: w.health,
        stamina: stamina.value, carrying: w.carrying, figure: w.layout.figure, door: w.layout.door,
        third: w.third,
      }
    },
    get world() { return w },
  }
}
