import {
  Box3, DirectionalLight, Euler, Group, HemisphereLight, PerspectiveCamera, Quaternion, Raycaster,
  Scene, SRGBColorSpace, Vector3, WebGLRenderTarget,
} from 'three'
import { hands, lighting, room } from './config.js'

const up = new Vector3(0, 1, 0)
const down = new Vector3(0, -1, 0)
const walls = { x: room.width / 2 - room.baseDepth, z: room.depth / 2 - room.baseDepth }

// Movable props share one system: look at one within reach and press E to
// pick it up into the hotbar, choose a slot with 1 to 5 or the wheel to hold
// it, and press Q to set it down on the surface in view. Each item has a home
// spot it returns to on reset, and optionally a surface that sends it home.
export function createItems({ scene, camera, renderer, ui = createItemUi(), icon }) {
  const items = []
  const slots = Array(hands.slots).fill(null)
  let selected = -1
  let target = null
  let message = 0

  // Held items are drawn in their own pass over the room so they never sink
  // into a wall the player is standing against.
  const handScene = new Scene()
  const sky = new HemisphereLight(0xfff2e4, 0x3b3246, 1.7)
  const key = new DirectionalLight(0xffeedd, 1.3)
  key.position.set(-0.4, 1, 0.6)
  handScene.add(sky, key)
  const rig = new Group()
  handScene.add(rig)

  const ray = new Raycaster()
  let solids = null
  // Everything an item can rest on or be hidden behind, except the items themselves.
  function surfaces() {
    if (solids) return solids
    const own = new Set()
    for (const item of items) item.object.traverse(mesh => own.add(mesh))
    solids = []
    scene.traverse(mesh => {
      if (!mesh.isMesh || own.has(mesh) || !mesh.visible) return
      if (mesh.material.transparent || mesh.material.isMeshBasicMaterial) return
      solids.push(mesh)
    })
    return solids
  }
  function placedMeshes(except) {
    const list = []
    for (const item of items) {
      if (item.state === 'placed' && item !== except && item.object.parent) item.object.traverse(m => m.isMesh && list.push(m))
    }
    return list
  }
  function cast(origin, direction, far, list) {
    ray.set(origin, direction)
    ray.near = 0
    ray.far = far
    return ray.intersectObjects(list, false)[0] ?? null
  }
  const owner = mesh => items.find(item => item.object.getObjectById(mesh.id))

  function add({ id, name, object, spot, scale = 1, rest = new Quaternion(), hold = {} }) {
    // Pivot the item about its own centre so it can be posed anywhere.
    object.updateMatrixWorld(true)
    const middle = new Box3().setFromObject(object, true).getCenter(new Vector3())
    const pivot = new Group()
    pivot.name = id
    scene.add(pivot)
    pivot.attach(object)
    object.position.sub(middle)
    // The pose it rests in, measured once at full size.
    pivot.quaternion.copy(rest)
    pivot.position.set(0, 0, 0)
    pivot.scale.setScalar(1)
    pivot.updateMatrixWorld(true)
    const restBox = new Box3().setFromObject(pivot, true)
    const size = restBox.getSize(new Vector3())
    const item = {
      id, name, object: pivot, scale, rest: rest.clone(), restBox, state: 'placed', fall: null,
      hold: {
        size: (hold.size ?? hands.size) / Math.max(size.x, size.y, size.z),
        turn: new Quaternion().setFromEuler(new Euler(...(hold.turn ?? [-1.1, 0.35, 0.5]))),
        offset: new Vector3(...(hold.offset ?? hands.offset)),
      },
    }
    item.icon = (icon ?? renderIcon)(item)
    items.push(item)
    pivot.removeFromParent()
    solids = null
    // Its home is where it settles when dropped onto its spot.
    item.home = land(item, spot.x, spot.z, spot.yaw ?? 0, spot.from ?? 2)
    goHome(item)
    refresh()
    return item
  }

  function pose(item, position, quaternion, parent = scene) {
    parent.add(item.object)
    item.object.position.copy(position)
    item.object.quaternion.copy(quaternion)
    item.object.scale.setScalar(item.scale)
    item.object.updateMatrixWorld(true)
    renderer.shadowMap.needsUpdate = true
  }
  function goHome(item) {
    item.state = 'placed'
    item.fall = null
    pose(item, item.home.position, item.home.quaternion)
  }
  function stow(item) {
    item.object.removeFromParent()
    renderer.shadowMap.needsUpdate = true
  }

  const held = () => (selected >= 0 ? slots[selected] : null)

  function select(index) {
    // Pressing the selected slot's key again puts the item away.
    selected = index === selected ? -1 : index
    showHeld()
    refresh()
  }
  function cycle(step) {
    const n = slots.length
    selected = selected < 0 ? (step > 0 ? 0 : n - 1) : (selected + step + n) % n
    showHeld()
    refresh()
  }
  function showHeld() {
    for (const item of slots) {
      if (!item) continue
      if (item === held()) {
        item.state = 'held'
        rig.add(item.object)
        place(item)
        item.object.quaternion.copy(item.hold.turn).multiply(item.rest)
        item.object.scale.setScalar(item.hold.size)
      } else {
        item.state = 'stowed'
        item.object.removeFromParent()
      }
    }
  }

  // The hands follow the camera.
  function follow() {
    camera.updateMatrixWorld()
    camera.matrixWorld.decompose(rig.position, rig.quaternion, new Vector3())
    rig.updateMatrixWorld(true)
  }

  // Keep the held item at the same spot on screen whatever the window shape.
  function place(item) {
    const [x, y, depth] = item.hold.offset.toArray()
    const half = depth * Math.tan(camera.fov * Math.PI / 360)
    item.object.position.set(x * half * camera.aspect, y * half, -depth)
  }

  function pickUp(item) {
    let slot = selected >= 0 && !slots[selected] ? selected : slots.indexOf(null)
    if (slot < 0) return say('Hands full')
    slots[slot] = item
    selected = slot
    stow(item)
    showHeld()
    refresh()
  }

  const eye = new Vector3()
  const look = new Vector3()
  // The item under the reticle, if it is within reach and not behind anything.
  function aim() {
    camera.getWorldPosition(eye)
    camera.getWorldDirection(look)
    const hit = cast(eye, look, hands.reach, placedMeshes())
    if (!hit) return null
    if (cast(eye, look, hit.distance - 0.01, surfaces())) return null
    return owner(hit.object)
  }

  // E picks up the item in view. Returns false so E can fall through to other uses.
  function interact() {
    const item = aim()
    if (!item) return false
    pickUp(item)
    return true
  }

  // Q lets go of the held item. It drops from the hand towards the spot in
  // view, or the foot of the wall in view, and settles on whatever is there.
  function drop() {
    const item = held()
    if (!item) return false
    camera.getWorldPosition(eye)
    camera.getWorldDirection(look)
    const hit = cast(eye, look, hands.reach, [...surfaces(), ...placedMeshes()])
    const point = hit ? hit.point.clone() : eye.clone().addScaledVector(look, hands.reach)
    const yaw = new Euler().setFromQuaternion(camera.quaternion, 'YXZ').y
    if (hit && hit.face) {
      const normal = hit.face.normal.clone().transformDirection(hit.object.matrixWorld)
      // Against a wall or the side of furniture, fall just in front of it.
      if (normal.y < 0.5) point.addScaledVector(normal.setY(0).normalize(), footprint(item, yaw).reach + 0.03)
    }
    // Let go from the hand, so it shows the whole way down.
    place(item)
    follow()
    const from = {
      position: item.object.getWorldPosition(new Vector3()),
      quaternion: item.object.getWorldQuaternion(new Quaternion()),
      scale: item.hold.size,
    }
    slots[slots.indexOf(item)] = null
    const to = land(item, point.x, point.z, yaw, Math.max(from.position.y, point.y + 0.05))
    item.state = 'falling'
    item.fall = { from, to, time: 0, length: Math.sqrt(2 * Math.max(0.05, from.position.y - to.position.y) / 9.8) }
    pose(item, from.position, from.quaternion)
    item.object.scale.setScalar(from.scale)
    solids = null
    refresh()
    return true
  }

  // The item's footprint for a heading: its half sizes along the room axes
  // and its reach from the centre to the farthest edge.
  function footprint(item, yaw) {
    const { min, max } = item.restBox
    const turn = new Quaternion().setFromAxisAngle(up, yaw)
    let x = 0, z = 0
    for (const [a, b] of [[min.x, min.z], [max.x, min.z], [min.x, max.z], [max.x, max.z]]) {
      const corner = new Vector3(a, 0, b).multiplyScalar(item.scale).applyQuaternion(turn)
      x = Math.max(x, Math.abs(corner.x))
      z = Math.max(z, Math.abs(corner.z))
    }
    return { x, z, reach: Math.max(x, z), turn }
  }

  // Where the item comes to rest when dropped from height top over (x, z):
  // it falls onto whatever is below its footprint and tilts to follow it,
  // up to hands.tilt, without passing through anything it lands on.
  function land(item, x, z, yaw, top) {
    const { min, max } = item.restBox
    const s = item.scale
    const { x: ex, z: ez, turn } = footprint(item, yaw)
    const margin = 0.03
    x = Math.min(Math.max(x, -walls.x + margin + ex), walls.x - margin - ex)
    z = Math.min(Math.max(z, -walls.z + margin + ez), walls.z - margin - ez)
    const list = [...surfaces(), ...placedMeshes(item)]
    const points = []
    for (let i = 0; i <= 6; i++) {
      for (let j = 0; j <= 3; j++) {
        const u = (min.x + (max.x - min.x) * (0.03 + 0.94 * i / 6)) * s
        const v = (min.z + (max.z - min.z) * (0.05 + 0.9 * j / 3)) * s
        const offset = new Vector3(u, 0, v).applyQuaternion(turn)
        const hit = cast(new Vector3(x + offset.x, top, z + offset.z), down, top + 0.01, list)
        points.push([u, v, hit ? hit.point.y : 0])
      }
    }
    // Fit a plane h = a + b u + c v to the support, then raise it to clear every sample.
    let su = 0, sv = 0, sh = 0, suu = 0, svv = 0, suh = 0, svh = 0
    for (const [u, v, h] of points) {
      su += u; sv += v; sh += h; suu += u * u; svv += v * v; suh += u * h; svh += v * h
    }
    const n = points.length
    const limit = Math.tan(hands.tilt)
    const slope = (sxy, sx, sy, sxx) => {
      const k = (sxy - sx * sy / n) / Math.max(1e-9, sxx - sx * sx / n)
      return Math.min(Math.max(k, -limit), limit)
    }
    const b = slope(suh, su, sh, suu)
    const c = slope(svh, sv, sh, svv)
    // Rest on the support, nestling into soft bumps by up to hands.nestle.
    // On a flat surface every sample agrees, so nothing sinks in.
    const heights = points.map(([u, v, h]) => h - b * u - c * v).sort((p, q) => p - q)
    const highest = heights.at(-1)
    const a = Math.max(highest - hands.nestle, heights[Math.floor(heights.length * 0.8)])
    const tilt = new Quaternion().setFromAxisAngle(new Vector3(0, 0, 1), Math.atan(b))
      .multiply(new Quaternion().setFromAxisAngle(new Vector3(1, 0, 0), -Math.atan(c)))
    const quaternion = turn.clone().multiply(tilt).multiply(item.rest)
    const normal = new Vector3(0, 1, 0).applyQuaternion(turn.clone().multiply(tilt))
    const position = new Vector3(x, a, z).addScaledVector(normal, -min.y * s / Math.max(0.5, normal.y))
    return { position, quaternion }
  }

  // Animate a dropped item falling into place.
  function fall(item, dt) {
    const f = item.fall
    f.time = Math.min(f.length, f.time + dt)
    const t = f.time / f.length
    const ease = 1 - (1 - t) ** 2
    item.object.position.lerpVectors(f.from.position, f.to.position, ease)
    item.object.position.y = f.from.position.y + (f.to.position.y - f.from.position.y) * t * t
    item.object.quaternion.slerpQuaternions(f.from.quaternion, f.to.quaternion, ease)
    item.object.scale.setScalar(f.from.scale + (item.scale - f.from.scale) * Math.min(1, t * 3))
    renderer.shadowMap.needsUpdate = true
    if (t < 1) return
    item.fall = null
    pose(item, f.to.position, f.to.quaternion)
    item.state = 'placed'
    solids = null
  }

  function say(text) {
    ui.say(text)
    message = hands.messageTime
    return false
  }

  function refresh() {
    ui.hotbar(slots.map(item => item?.icon ?? null), selected)
  }

  // Draw a small transparent picture of the item for its hotbar slot.
  function renderIcon(item) {
    const size = 96
    const stage = new Scene()
    stage.add(sky.clone(), key.clone())
    const view = new Group()
    stage.add(view)
    const copy = item.object.clone()
    copy.position.set(0, 0, 0)
    copy.quaternion.copy(item.hold.turn).multiply(item.rest)
    copy.scale.setScalar(1)
    view.add(copy)
    const box = new Box3().setFromObject(copy, true)
    copy.position.sub(box.getCenter(new Vector3()))
    const radius = box.getSize(new Vector3()).length() / 2
    const lens = new PerspectiveCamera(30, 1, 0.01, 10)
    lens.position.set(0, 0, radius / Math.tan(Math.PI / 12) * 1.02)
    const film = new WebGLRenderTarget(size, size, { samples: 4 })
    film.texture.colorSpace = SRGBColorSpace
    const before = renderer.getRenderTarget()
    const alpha = renderer.getClearAlpha()
    renderer.setClearAlpha(0)
    renderer.setRenderTarget(film)
    renderer.clear()
    renderer.render(stage, lens)
    const pixels = new Uint8Array(size * size * 4)
    renderer.readRenderTargetPixels(film, 0, 0, size, size, pixels)
    renderer.setRenderTarget(before)
    renderer.setClearAlpha(alpha)
    film.dispose()
    const canvas = document.createElement('canvas')
    canvas.width = canvas.height = size
    const ctx = canvas.getContext('2d')
    const image = ctx.createImageData(size, size)
    for (let y = 0; y < size; y++) {
      image.data.set(pixels.subarray((size - 1 - y) * size * 4, (size - y) * size * 4), y * size * 4)
    }
    ctx.putImageData(image, 0, 0)
    return canvas.toDataURL()
  }

  return {
    add,
    select,
    cycle,
    interact,
    drop,
    // Phase 3: Cipe catches the player for holding an item while he looks.
    get holding() { return held()?.id ?? null },
    isHolding: () => Boolean(held()),
    item: id => items.find(item => item.id === id),
    // Where an item would settle if dropped from height top over (x, z).
    restingPose: (id, x, z, yaw = 0, top = 2) => land(items.find(item => item.id === id), x, z, yaw, top),
    slots: () => slots.map(item => item?.id ?? null),
    get selected() { return selected },
    // Every item back to its home spot and empty hands, for a restarted round.
    reset() {
      slots.fill(null)
      selected = -1
      for (const item of items) goHome(item)
      solids = null
      refresh()
    },
    update(dt, { lightOn = true, active = true } = {}) {
      if (message > 0 && (message -= dt) <= 0) ui.say('')
      for (const item of items) if (item.fall) fall(item, dt)
      target = active ? aim() : null
      ui.prompt(target && slots.includes(null) ? 'Pick up' : '')
      const level = lightOn ? 1 : lighting.dark * 1.6
      sky.intensity = 1.7 * level
      key.intensity = 1.3 * level
    },
    // Draw the held item over the frame that was just rendered.
    render() {
      if (!held()) return
      place(held())
      follow()
      handScene.environment = scene.environment
      handScene.environmentIntensity = scene.environmentIntensity
      const auto = renderer.autoClear
      renderer.autoClear = false
      renderer.clearDepth()
      renderer.render(handScene, camera)
      renderer.autoClear = auto
    },
  }
}

// The hotbar, the pick-up prompt and short messages, in the menu's style.
export function createItemUi(root = document.body) {
  const bar = document.createElement('div')
  bar.id = 'hotbar'
  const cells = []
  for (let i = 0; i < hands.slots; i++) {
    const cell = document.createElement('div')
    cell.className = 'slot'
    cell.innerHTML = `<kbd>${i + 1}</kbd><img alt="" hidden>`
    bar.append(cell)
    cells.push(cell)
  }
  const prompt = document.createElement('div')
  prompt.id = 'prompt'
  prompt.innerHTML = '<kbd>E</kbd><span></span>'
  const note = document.createElement('div')
  note.id = 'toast'
  root.append(bar, prompt, note)
  return {
    hotbar(icons, selected) {
      icons.forEach((icon, i) => {
        const img = cells[i].querySelector('img')
        img.hidden = !icon
        if (icon) img.src = icon
        cells[i].classList.toggle('selected', i === selected)
        cells[i].classList.toggle('filled', Boolean(icon))
      })
    },
    prompt(text) {
      prompt.querySelector('span').textContent = text
      prompt.classList.toggle('shown', Boolean(text))
    },
    say(text) {
      note.textContent = text
      note.classList.toggle('shown', Boolean(text))
    },
  }
}
