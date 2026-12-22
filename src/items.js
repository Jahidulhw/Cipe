import {
  Box3, DirectionalLight, Euler, Group, HemisphereLight, PerspectiveCamera, Quaternion, Raycaster,
  Scene, SRGBColorSpace, Vector2, Vector3, WebGLRenderTarget,
} from 'three'
import { hands, lighting } from './config.js'

const up = new Vector3(0, 1, 0)
const down = new Vector3(0, -1, 0)
const center = new Vector2()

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
  function placedMeshes() {
    const list = []
    for (const item of items) if (item.state === 'placed') item.object.traverse(m => m.isMesh && list.push(m))
    return list
  }
  function cast(origin, direction, far, list) {
    ray.set(origin, direction)
    ray.near = 0
    ray.far = far
    return ray.intersectObjects(list, false)[0] ?? null
  }
  const owner = mesh => items.find(item => item.object.getObjectById(mesh.id))

  function add({ id, name, object, home, scale = 1, rest = new Quaternion(), homeSurface, hold = {} }) {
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
      id, name, object: pivot, scale, rest: rest.clone(), homeSurface, restBox, state: 'placed',
      home: { position: new Vector3(...home.position), quaternion: home.quaternion?.clone() ?? rest.clone() },
      hold: {
        size: (hold.size ?? hands.size) / Math.max(size.x, size.y, size.z),
        turn: new Quaternion().setFromEuler(new Euler(...(hold.turn ?? [-1.1, 0.35, 0.5]))),
        offset: new Vector3(...(hold.offset ?? hands.offset)),
      },
    }
    item.icon = (icon ?? renderIcon)(item)
    items.push(item)
    solids = null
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

  // Q sets the held item down on the surface in view, square to the player.
  function drop() {
    const item = held()
    if (!item) return false
    camera.getWorldPosition(eye)
    camera.getWorldDirection(look)
    const hit = cast(eye, look, hands.reach + 0.5, [...surfaces(), ...placedMeshes()])
    const normal = hit?.face ? hit.face.normal.clone().transformDirection(hit.object.matrixWorld) : null
    if (hit && item.homeSurface?.(hit.object)) return putDown(item, item.home.position, item.home.quaternion)
    if (!hit || normal.dot(up) < 0.7) return say('No room here')
    const yaw = new Euler().setFromQuaternion(camera.quaternion, 'YXZ').y
    const turn = new Quaternion().setFromAxisAngle(up, yaw)
    const spot = fit(item, hit.point, turn)
    if (!spot) return say('No room here')
    return putDown(item, spot, turn.multiply(item.rest))
  }

  // Check the item's footprint with a grid of rays from just above its top.
  // Every ray must land on the same level surface, with nothing in the way.
  function fit(item, point, turn) {
    const { min, max } = item.restBox
    const s = item.scale
    const height = (max.y - min.y) * s
    const top = point.y + height + 0.01
    const list = [...surfaces(), ...placedMeshes()]
    let base = -Infinity
    for (let i = 0; i <= 4; i++) {
      for (let j = 0; j <= 2; j++) {
        const local = new Vector3(min.x + (max.x - min.x) * (0.04 + 0.92 * i / 4), 0,
          min.z + (max.z - min.z) * (0.04 + 0.92 * j / 2)).multiplyScalar(s).applyQuaternion(turn)
        const hit = cast(new Vector3(point.x + local.x, top, point.z + local.z), down, height + 0.06, list)
        if (!hit || Math.abs(hit.point.y - point.y) > hands.level) return null
        base = Math.max(base, hit.point.y)
      }
    }
    return new Vector3(point.x, base - min.y * s, point.z)
  }

  function putDown(item, position, quaternion) {
    slots[slots.indexOf(item)] = null
    item.state = 'placed'
    pose(item, position, quaternion)
    solids = null
    refresh()
    return true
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
      rig.position.copy(camera.position)
      rig.quaternion.copy(camera.quaternion)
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
