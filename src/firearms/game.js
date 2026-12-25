import { CircleGeometry, Mesh, MeshBasicMaterial, Raycaster, Vector2, Vector3 } from 'three'
import { createLocker } from './locker.js'
import { createPose, cycle } from './pose.js'
import { createSound } from './sound.js'
import './hud.css'

// Keep a bounded pool of short-lived marks. Follow the hit surface when a
// door swings or a prop moves, without modifying the room's meshes.
function impacts(scene) {
  const ray = new Raycaster()
  const center = new Vector2()
  const normal = new Vector3(),
    forward = new Vector3(0, 0, 1)
  const geometry = new CircleGeometry(1, 12)
  function inScene(mesh) {
    for (let node = mesh; node; node = node.parent) {
      if (!node.visible) return false
      if (node === scene) return true
    }
    return false
  }
  let next = 0
  const pool = Array.from({ length: 48 }, () => {
    const mark = new Mesh(
      geometry,
      new MeshBasicMaterial({
        color: 0x110e0e,
        transparent: true,
        depthWrite: false,
        polygonOffset: true,
        polygonOffsetFactor: -2,
      }),
    )
    mark.visible = false
    mark.raycast = () => {}
    scene.add(mark)
    return { mark, local: new Vector3(), direction: new Vector3(), time: 0 }
  })
  function fire(view, count, spread) {
    view.updateMatrixWorld()
    for (let i = 0; i < count; i++) {
      const angle = Math.random() * Math.PI * 2
      const radius = Math.sqrt(Math.random()) * spread
      center.set((Math.cos(angle) * radius) / view.aspect, Math.sin(angle) * radius)
      ray.setFromCamera(center, view)
      const hit = ray.intersectObjects(scene.children, true).find((h) => h.face && inScene(h.object))
      if (!hit) continue
      const entry = pool[next]
      next = (next + 1) % pool.length
      entry.surface = hit.object
      entry.local.copy(hit.object.worldToLocal(hit.point))
      entry.direction.copy(hit.face.normal)
      entry.time = 4
      entry.mark.scale.setScalar(count > 1 ? 0.004 : 0.007)
    }
  }
  function update(dt) {
    for (const entry of pool) {
      if (entry.time <= 0) continue
      const { mark, surface } = entry
      entry.time -= dt
      mark.visible = entry.time > 0 && inScene(surface)
      if (!mark.visible) continue
      surface.localToWorld(mark.position.copy(entry.local))
      normal.copy(entry.direction).transformDirection(surface.matrixWorld)
      mark.quaternion.setFromUnitVectors(forward, normal)
      mark.position.addScaledVector(normal, 0.001)
      mark.material.opacity = Math.min(0.86, entry.time)
    }
  }
  return { fire, update }
}

// armed says whether guns may fire (not at home); blocked is called for a
// trigger pull when they may not. rounds gives the rounds owned for a gun.
export function createFirearms({ scene, canvas, camera, items, controls, grip, armed = () => true, blocked = () => {}, rounds = null }) {
  const pose = createPose()
  const locker = createLocker(items, pose.place)
  const sound = createSound()
  const marks = impacts(scene)
  const hud = document.createElement('div')
  hud.id = 'ammo'
  hud.innerHTML = '<span></span><b></b><small></small>'
  document.body.append(hud)
  const [label, count, hint] = hud.children
  let last,
    aiming = false
  const active = () => (controls.active() && !controls.changingPose ? locker.current() : null)
  function cancel() {
    last?.cancel()
    locker.current()?.cancel()
    aiming = false
  }
  function trigger() {
    const gun = active()
    if (!gun) return
    if (!armed()) return blocked()
    sound.enable()
    if (gun.press() === 'empty') sound.click()
  }
  canvas.addEventListener('contextmenu', (e) => {
    if (active()) e.preventDefault()
  })
  canvas.addEventListener('mousedown', (e) => {
    if (e.button === 2 && active()) aiming = true
    if (e.button === 0 && document.pointerLockElement === canvas) trigger()
  })
  document.addEventListener('mouseup', (e) => {
    if (e.button === 2) aiming = false
    if (e.button === 0) locker.current()?.release()
  })
  // Space is the jump: guns fire with the left button only.
  document.addEventListener('keydown', (e) => {
    if (e.repeat || !active()) return
    if (e.code === 'KeyR' && armed()) {
      sound.enable()
      if (locker.current().reload()) sound.click()
    }
    if (e.code === 'KeyF' && !e.shiftKey) aiming = true
  })
  document.addEventListener('keyup', (e) => {
    if (e.code === 'KeyF') aiming = false
  })
  window.addEventListener('blur', cancel)
  document.addEventListener('pointerlockchange', cancel)
  document.addEventListener('visibilitychange', cancel)

  const lens = camera.clone()
  function update(dt, view) {
    const gun = active()
    if (last !== gun) {
      if (last) {
        last.cancel()
        cycle(items.item(last.spec.id).object, last)
      }
      aiming = false
      last = gun
    }
    // Holstering cannot freeze a slide halfway through its recovery.
    for (const state of locker.actions.values()) {
      if (state === gun || state.age >= state.spec.interval + 0.1) continue
      state.cancel()
      state.update(dt)
      cycle(items.item(state.spec.id).object, state)
    }
    const before = gun?.loaded
    const shots = gun ? gun.update(dt) : 0
    if (shots) {
      const { spec } = gun
      const tight = spec.pellets ? 0.9 : 1 - pose.aim * 0.88
      // Use the sight line before applying this shot's recoil.
      lens.copy(view, false)
      lens.rotateX(pose.lift * 0.28)
      marks.fire(lens, shots, spec.spread * tight)
      sound.fire(spec)
    } else if (gun && before < gun.loaded) sound.click()
    pose.update(gun && items.item(gun.spec.id), gun, dt, aiming, shots, camera, grip)
    hud.hidden = !gun
    const scoped = gun?.spec.mode === 'Bolt' && pose.aim > 0.94 && view === camera
    document.body.classList.toggle('scoped', scoped)
    if (gun) {
      const { spec, loaded, spare } = gun
      if (pose.aim > 0.001 || pose.lift > 0.001) {
        lens.copy(view, false)
        lens.zoom = 1 + pose.aim * (spec.mode === 'Bolt' ? 2.3 : 0.32)
        lens.rotateX(pose.lift * 0.28)
        lens.updateProjectionMatrix()
        view = lens
      }
      const text = spec.name + '  ·  ' + spec.mode
      const ammo = !armed() && rounds
        ? rounds(spec.id) + ' rounds'
        : String(loaded).padStart(2, '0') + ' / ' + String(spare).padStart(2, '0')
      const keys = !armed()
        ? 'RMB Aim   ·   Fires beyond the door'
        : gun.reloading
        ? spec.singleLoad
          ? 'Loading round…'
          : 'Reloading…'
        : !loaded
          ? spare
            ? 'R   Reload'
            : 'Empty · Resupply at PC'
          : 'LMB Fire   ·   RMB Aim   ·   R Reload'
      if (label.textContent !== text) label.textContent = text
      if (count.textContent !== ammo) count.textContent = ammo
      if (hint.textContent !== keys) hint.textContent = keys
    }
    marks.update(dt)
    return { view, scoped }
  }
  return { locker, update, cancel }
}
