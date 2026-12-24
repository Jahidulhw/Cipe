import {
  Box3, Color, DirectionalLight, DoubleSide, Euler, FloatType, Group, HemisphereLight, OrthographicCamera,
  MathUtils, Matrix4, PerspectiveCamera, Quaternion, Raycaster, Scene, ShaderMaterial, SRGBColorSpace, Vector3, WebGLRenderTarget,
} from 'three'
import { avatar, door, furniture, hands, lighting, room, throwing, windowCover } from './config.js'
import { footprint as plan } from './player.js'

const up = new Vector3(0, 1, 0)
const down = new Vector3(0, -1, 0)
// The unbent vertex positions of soft items.
const ownShapes = new WeakMap()
const walls = { x: room.width / 2 - room.baseDepth, z: room.depth / 2 - room.baseDepth }

// What a thrown item bounces off: each piece of furniture as a box over its
// floor footprint. The bed's box catches it instead, at the bedding.
const { dresser } = furniture
function onDresser(name, { x = 0, z, w, d, h, yaw = 0 }) {
  const c = Math.cos(dresser.yaw), s = Math.sin(dresser.yaw)
  return { name, bottom: dresser.h, top: dresser.h + h, ...plan({
    x: dresser.x + c * x + s * z, z: dresser.z - s * x + c * z, w, d, yaw: dresser.yaw + yaw,
  }) }
}
// The door moves the coats entry as it swings.
export const obstacles = [
  ...Object.entries(throwing.tops).map(([name, top]) => ({ name, ...plan(furniture[name]), bottom: 0, top })),
  onDresser('mirror', dresser.mirror),
  onDresser('books', dresser.books),
  { name: 'bed', ...plan(furniture.bed), bottom: 0, top: throwing.bedTop, bed: true },
  { name: 'shelves', ...plan(furniture.shelves), bottom: furniture.shelves.bottom, top: furniture.shelves.top },
  { name: 'coats', x: -room.width / 2 + 0.165, z: door.z, w: 0.33, d: door.width, bottom: 0.5, top: door.height },
  { name: 'curtain', x: room.width / 2 - (windowCover.rodDepth + windowCover.foldDepth) / 2, z: windowCover.z,
    w: windowCover.rodDepth + windowCover.foldDepth, d: windowCover.width + 2 * windowCover.overlap,
    bottom: windowCover.lift, top: windowCover.top + 0.05 },
]

// Movable props share one system: look at one within reach and press E to
// pick it up into the hotbar, choose a slot with 1 to 5 or the wheel to hold
// it, and press its number again to put it away. Dropped items land on the floor or the
// bed. Each item has a home spot it returns to on reset.
export function createItems({ scene, camera, renderer, ui = createItemUi(), icon, heightMap, grip }) {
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
  // Heights under a drop: rendered from above on the GPU when available.
  const heights = area => (heightMap ? heightMap(area) : drawnHeights(area))
  let solids = null
  // Everything an item can rest on or be hidden behind, except the items themselves.
  function surfaces() {
    if (solids) return solids
    const own = new Set()
    for (const item of items) item.object.traverse(mesh => own.add(mesh))
    solids = []
    scene.traverse(mesh => {
      if (!mesh.isMesh || own.has(mesh) || !mesh.visible || !ray.layers.test(mesh.layers)) return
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

  // away: it has a place here, but Cipe hasn't brought it home yet.
  function add({ id, name, object, spot, scale = 1, rest = new Quaternion(), hold = {}, rigid = false, away = false }) {
    // Its own geometry, since soft items bend when they land.
    object.traverse(mesh => { if (mesh.isMesh) mesh.geometry = mesh.geometry.clone() })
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
      id, name, object: pivot, scale, rigid, away, rest: rest.clone(), restBox, state: 'placed', fall: null,
      hold: {
        pose: hold.pose,
        hand: hold.hand ?? null, // drawn around it in his own view
        palm: hold.palm, // how it sits in his palm, seen by others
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
    if (spot) item.home = land(item, spot.x, spot.z, spot.yaw ?? 0, spot.top ?? room.height - 0.3, spot.on)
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
    item.fall = null
    if (!item.home || item.away) {
      item.state = 'stored'
      return stow(item)
    }
    item.state = 'placed'
    pose(item, item.home.position, item.home.quaternion)
    drape(item, item.home.shape)
  }
  function stow(item) {
    item.object.removeFromParent()
    drape(item, null)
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
    grip?.clear()
    for (const { hold: { hand } } of items) hand?.removeFromParent()
    if (held()?.hold.hand) rig.add(held().hold.hand)
    for (const item of slots) {
      if (!item) continue
      if (item === held()) {
        item.state = 'held'
        rig.add(item.object)
        place(item)
        item.object.quaternion.copy(item.hold.turn).multiply(item.rest)
        item.object.scale.setScalar(item.hold.size)
        if (grip) {
          // Share geometry and materials with the first-person overlay. Only
          // the world transform and visibility layers differ between passes.
          if (!item.carried) {
            item.carried = item.object.clone()
            item.carried.name = 'held-' + item.id
            item.carried.traverse(node => node.layers.set(furniture.dresser.mirror.bodyLayer))
            const size = item.scale / grip.getWorldScale(new Vector3()).x
            item.carried.position.setScalar(0)
            item.carried.quaternion.copy(item.rest)
            item.carried.scale.setScalar(size)
            item.hold.palm?.(item.carried, size)
          }
          grip.add(item.carried)
        }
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
    if (item.hold.pose) return item.hold.pose(item, rig)
    const [x, y, depth] = item.hold.offset.toArray()
    const half = depth * Math.tan(camera.fov * Math.PI / 360)
    item.object.position.set(x * half * camera.aspect, y * half, -depth)
  }

  function pickUp(item) {
    let slot = selected >= 0 && !slots[selected] ? selected : slots.indexOf(null)
    if (slot < 0) return say('Hands full')
    slots[slot] = item
    selected = slot
    item.fall = null
    stow(item)
    showHeld()
    refresh()
  }

  const eye = new Vector3()
  const look = new Vector3()
  const delta = new Vector3()
  // Converge the shoulder camera and eye ray near a loose prop. Blend by
  // angle, so passing over a narrow edge never snaps the camera in or out.
  function aimDistance() {
    camera.getWorldPosition(eye)
    camera.getWorldDirection(look)
    let focus = avatar.camera.focus
    for (const item of items) {
      if (item.state !== 'placed') continue
      delta.subVectors(item.object.position, eye)
      const distance = delta.length()
      if (distance < 0.2 || distance > hands.reach) continue
      const alignment = MathUtils.smoothstep(delta.dot(look) / distance, 0.86, 0.99)
      focus = MathUtils.lerp(focus, distance, alignment)
    }
    return focus
  }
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

  // Throw the held item from the hand along the view. It flies in an arc,
  // bounces off walls and furniture, and comes to rest on the floor or the bed.
  function drop() {
    const item = held()
    if (!item) return false
    place(item)
    follow()
    camera.getWorldPosition(eye)
    camera.getWorldDirection(look)
    const source = item.carried ?? item.object
    const from = {
      position: source.getWorldPosition(new Vector3()),
      quaternion: source.getWorldQuaternion(new Quaternion()),
      scale: source.getWorldScale(new Vector3()).x,
    }
    grip?.clear()
    // Start from the hand, or short of a wall the hand pokes into.
    const reach = from.position.clone().sub(eye)
    const blocked = cast(eye, reach.clone().normalize(), reach.length(), surfaces())
    if (blocked) from.position.copy(eye).addScaledVector(reach.normalize(), Math.max(0, blocked.distance - throwing.radius))
    const velocity = look.clone().multiplyScalar(throwing.speed).add(new Vector3(0, throwing.lift, 0))
    const flight = fly(from.position, velocity)
    const yaw = Math.atan2(-velocity.x, -velocity.z)
    const to = settle(item, flight.end, yaw, flight.surface)
    slots[slots.indexOf(item)] = null
    item.state = 'falling'
    const axis = new Vector3(velocity.z, 0, -velocity.x).normalize()
    item.fall = { from, to, path: flight.path, time: 0, length: flight.time, axis }
    pose(item, from.position, from.quaternion)
    item.object.scale.setScalar(from.scale)
    solids = null
    refresh()
    return true
  }

  // Follow a thrown item until it reaches the floor or the bedding.
  function fly(start, velocity) {
    const r = throwing.radius
    const p = start.clone(), v = velocity.clone()
    p.x = Math.min(Math.max(p.x, -walls.x + r), walls.x - r)
    p.z = Math.min(Math.max(p.z, -walls.z + r), walls.z - r)
    const step = 1 / 240
    const path = [p.clone()]
    for (let t = step; t < 8; t += step) {
      v.y -= throwing.gravity * step
      p.addScaledVector(v, step)
      // Walls and ceiling.
      for (const [axis, limit] of [['x', walls.x], ['z', walls.z]]) {
        if (Math.abs(p[axis]) > limit - r) {
          p[axis] = Math.sign(p[axis]) * (limit - r)
          v[axis] *= -throwing.bounce
        }
      }
      if (p.y > room.height - r) { p.y = room.height - r; v.y *= -throwing.bounce }
      // Furniture: bounce off the sides, get knocked off the tops.
      for (const box of obstacles) {
        const cx = Math.min(Math.max(p.x, box.x - box.w / 2), box.x + box.w / 2)
        const cz = Math.min(Math.max(p.z, box.z - box.d / 2), box.z + box.d / 2)
        const cy = Math.min(Math.max(p.y, box.bottom), box.top)
        const away = new Vector3(p.x - cx, p.y - cy, p.z - cz)
        const gap = away.length()
        if (gap >= r) continue
        const onTop = p.y >= box.top - 0.02 && away.y >= Math.hypot(away.x, away.z)
        // The bed catches it from above, or from the side above its frame.
        if (box.bed && (onTop || p.y > throwing.bedSide)) {
          path.push(p.clone())
          return { path, time: t, end: p.clone(), surface: 'bed' }
        }
        if (onTop) {
          // The back edge of the dresser is blocked by glass, and the wall
          // behind it can trap a throw. Send it back out over the drawers.
          p.y = box.top + r
          const speed = Math.max(1.2, Math.hypot(v.x, v.z))
          if (box.name === 'dresser' || box.name === 'mirror' || box.name === 'books') {
            v.set(Math.sin(dresser.yaw) * speed, Math.abs(v.y) * throwing.bounce, Math.cos(dresser.yaw) * speed)
            continue
          }
          // Other furniture sheds the item over the nearest edge.
          const edges = [[box.x + box.w / 2 - p.x, 1, 0], [p.x - (box.x - box.w / 2), -1, 0],
            [box.z + box.d / 2 - p.z, 0, 1], [p.z - (box.z - box.d / 2), 0, -1]]
          const [, ex, ez] = edges.sort((a, b) => a[0] - b[0])[0]
          v.set(ex * speed, Math.abs(v.y) * throwing.bounce, ez * speed)
          continue
        }
        // A side or underside: push out and bounce back.
        const normal = gap > 1e-6 ? away.divideScalar(gap) : new Vector3(Math.sign(p.x - box.x) || 1, 0, 0)
        p.addScaledVector(normal, r - gap)
        const into = v.dot(normal)
        if (into < 0) v.addScaledVector(normal, -(1 + throwing.bounce) * into)
      }
      if (p.y <= r) {
        p.y = r
        path.push(p.clone())
        return { path, time: t, end: p.clone(), surface: 'floor' }
      }
      path.push(p.clone())
    }
    return { path, time: 8, end: p.clone(), surface: 'floor' }
  }

  // Where a thrown item settles: on the bed inside its edges, or on the floor
  // clear of the walls and of every piece of furniture's footprint.
  function settle(item, end, yaw, surface) {
    const { x: ex, z: ez } = footprint(item, yaw)
    const m = throwing.margin
    let { x, z } = end
    if (surface === 'bed') {
      const bed = obstacles.find(box => box.bed)
      x = Math.min(Math.max(x, bed.x - bed.w / 2 + m + ex), bed.x + bed.w / 2 - m - ex)
      z = Math.min(Math.max(z, bed.z - bed.d / 2 + m + ez), bed.z + bed.d / 2 - m - ez)
      return land(item, x, z, yaw, room.height - 0.3, 'bed')
    }
    const floorBoxes = obstacles.filter(box => box.bottom < 0.3)
    const clear = (cx, cz) => Math.abs(cx) <= walls.x - m - ex && Math.abs(cz) <= walls.z - m - ez &&
      floorBoxes.every(box => Math.abs(cx - box.x) >= box.w / 2 + ex + m || Math.abs(cz - box.z) >= box.d / 2 + ez + m)
    // The nearest free spot, searching outwards in rings.
    let spot = clear(x, z) ? [x, z] : null
    for (let ring = 1; !spot && ring < 80; ring++) {
      const radius = ring * 0.03
      const count = Math.ceil(2 * Math.PI * radius / 0.03)
      for (let k = 0; k < count && !spot; k++) {
        const a = k / count * 2 * Math.PI
        if (clear(x + radius * Math.cos(a), z + radius * Math.sin(a))) spot = [x + radius * Math.cos(a), z + radius * Math.sin(a)]
      }
    }
    ;[x, z] = spot ?? [0, 0]
    return land(item, x, z, yaw, 0.3, 'floor')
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
  function land(item, x, z, yaw, top, support) {
    const { min, max } = item.restBox
    const s = item.scale
    const { x: ex, z: ez, turn } = footprint(item, yaw)
    const margin = 0.03
    x = Math.min(Math.max(x, -walls.x + margin + ex), walls.x - margin - ex)
    z = Math.min(Math.max(z, -walls.z + margin + ez), walls.z - margin - ez)
    // The height of whatever is highest below top, everywhere under the item.
    const field = heights({
      x0: x - ex - 0.06, x1: x + ex + 0.06, z0: z - ez - 0.06, z1: z + ez + 0.06, top,
      item, hidden: new Set(meshesOf(item)), only: support ? supports(support) : null,
    })
    const unturn = turn.clone().invert()
    const toLocal = (wx, wz) => new Vector3(wx - x, 0, wz - z).applyQuaternion(unturn)
    const toWorld = (u, v) => new Vector3(u, 0, v).applyQuaternion(turn).add(new Vector3(x, 0, z))
    const u0 = min.x * s, u1 = max.x * s, v0 = min.z * s, v1 = max.z * s
    // Every cell under the footprint, in the item's own axes.
    const under = []
    for (let j = 0; j < field.rows; j++) {
      for (let i = 0; i < field.cols; i++) {
        const local = toLocal(field.x0 + (i + 0.5) * field.dx, field.z0 + (j + 0.5) * field.dz)
        if (local.x >= u0 && local.x <= u1 && local.z >= v0 && local.z <= v1) {
          under.push([local.x, local.z, field.h[j * field.cols + i]])
        }
      }
    }
    // A rigid prop stands upright on its base and never squashes like the pillow.
    if (item.rigid) {
      const height = Math.max(...under.map(([, , h]) => h))
      return { position: new Vector3(x, height - min.y * s, z), quaternion: turn.multiply(item.rest) }
    }
    // Fit a plane h = a + b u + c v to the support and lift it clear of all of it.
    let su = 0, sv = 0, sh = 0, suu = 0, svv = 0, suh = 0, svh = 0
    for (const [u, v, h] of under) {
      su += u; sv += v; sh += h; suu += u * u; svv += v * v; suh += u * h; svh += v * h
    }
    const n = under.length
    const limit = Math.tan(hands.tilt)
    const slope = (sxy, sx, sy, sxx) => {
      const k = (sxy - sx * sy / n) / Math.max(1e-9, sxx - sx * sx / n)
      return Math.min(Math.max(k, -limit), limit)
    }
    const b = slope(suh, su, sh, suu)
    const c = slope(svh, sv, sh, svv)
    // The item is soft: from that plane its underside sags onto everything
    // below, smoothed so it bends rather than creases, and never into it.
    const cols = Math.ceil((u1 - u0) / hands.grain) + 1
    const rows = Math.ceil((v1 - v0) / hands.grain) + 1
    const ground = new Float32Array(cols * rows)
    const below = new Float32Array(cols * rows)
    for (let j = 0; j < rows; j++) {
      for (let i = 0; i < cols; i++) {
        const u = u0 + (u1 - u0) * i / (cols - 1), v = v0 + (v1 - v0) * j / (rows - 1)
        const w = toWorld(u, v)
        below[j * cols + i] = heightAt(field, w.x, w.z)
        ground[j * cols + i] = below[j * cols + i] - b * u - c * v
      }
    }
    // Lift the plane clear of the support everywhere under the item, edges included.
    const a = Math.max(...under.map(([u, v, h]) => h - b * u - c * v), ...ground)
    const tilt = new Quaternion().setFromAxisAngle(new Vector3(0, 0, 1), Math.atan(b))
      .multiply(new Quaternion().setFromAxisAngle(new Vector3(1, 0, 0), -Math.atan(c)))
    const quaternion = turn.clone().multiply(tilt).multiply(item.rest)
    const normal = new Vector3(0, 1, 0).applyQuaternion(turn.clone().multiply(tilt))
    const position = new Vector3(x, a, z).addScaledVector(normal, -min.y * s / Math.max(0.5, normal.y))
    // Where its real, round underside ends up once posed, and how far each
    // part of it then has to sag to rest on what is below.
    const low = underside(item, position, quaternion, { u0, u1, v0, v1, cols, rows, x, z, unturn })
    // Only its underside settles: the rounded rim keeps its curve instead of
    // flopping down like a sheet.
    const drop = ground.map((h, k) => {
      const i = k % cols, j = Math.floor(k / cols)
      const plane = a + b * (u0 + (u1 - u0) * i / (cols - 1)) + c * (v0 + (v1 - v0) * j / (rows - 1))
      const round = Number.isFinite(low[k]) ? Math.min(Math.max(0, low[k] - plane), hands.round) : 0
      return Math.min(0, h - a - round)
    })
    let sag = drop
    for (let pass = 0; pass < hands.smoothing; pass++) {
      const next = new Float32Array(sag.length)
      for (let j = 0; j < rows; j++) {
        for (let i = 0; i < cols; i++) {
          let sum = 0, count = 0
          for (let dj = -1; dj <= 1; dj++) {
            for (let di = -1; di <= 1; di++) {
              const ii = i + di, jj = j + dj
              if (ii < 0 || jj < 0 || ii >= cols || jj >= rows) continue
              sum += sag[jj * cols + ii]
              count++
            }
          }
          next[j * cols + i] = Math.max(drop[j * cols + i], sum / count)
        }
      }
      sag = next
    }
    const shape = { u0, u1, v0, v1, cols, rows, sag: Array.from(sag, d => Math.max(d, -hands.sag)), x, z, unturn, field }
    return { position, quaternion, shape }
  }

  // Every vertex of an item, unbent and squashed, posed at position and
  // quaternion, in world space.
  function squashed(item, position, quaternion, visit) {
    const s = item.scale
    const unrest = item.rest.clone().invert()
    const bottom = item.restBox.min.y
    const squash = hands.squash / s
    const toWorld = new Matrix4().compose(position, quaternion, new Vector3(s, s, s))
    const v = new Vector3()
    item.object.updateMatrixWorld(true)
    item.object.traverse(mesh => {
      if (!mesh.isMesh) return
      const position = mesh.geometry.attributes.position
      const own = ownShapes.get(position) ?? position.array
      const toItem = mesh.matrix.clone()
      for (let node = mesh.parent; node !== item.object; node = node.parent) toItem.premultiply(node.matrix)
      const world = new Float32Array(position.count * 3)
      for (let k = 0; k < position.count; k++) {
        v.fromArray(own, k * position.itemSize).applyMatrix4(toItem).applyQuaternion(item.rest)
        v.y = Math.max(v.y - squash, bottom)
        v.applyQuaternion(unrest).applyMatrix4(toWorld).toArray(world, k * 3)
      }
      visit(mesh, world)
    })
  }

  // The lowest point of the posed item over each point of a grid in its own
  // horizontal axes: every triangle drawn from below.
  function underside(item, position, quaternion, { u0, u1, v0, v1, cols, rows, x, z, unturn }) {
    const low = new Float32Array(cols * rows).fill(Infinity)
    const du = (u1 - u0) / (cols - 1), dv = (v1 - v0) / (rows - 1)
    const a = new Vector3(), b = new Vector3(), c = new Vector3()
    const flat = p => p.set(p.x - x, p.y, p.z - z).applyQuaternion(unturn)
    squashed(item, position, quaternion, (mesh, world) => {
      const index = mesh.geometry.index
      const count = index ? index.count : world.length / 3
      for (let t = 0; t < count; t += 3) {
        const [i, j, k] = index ? [index.getX(t), index.getX(t + 1), index.getX(t + 2)] : [t, t + 1, t + 2]
        flat(a.fromArray(world, i * 3)); flat(b.fromArray(world, j * 3)); flat(c.fromArray(world, k * 3))
        const ci0 = Math.max(0, Math.ceil((Math.min(a.x, b.x, c.x) - u0) / du))
        const ci1 = Math.min(cols - 1, Math.floor((Math.max(a.x, b.x, c.x) - u0) / du))
        const cj0 = Math.max(0, Math.ceil((Math.min(a.z, b.z, c.z) - v0) / dv))
        const cj1 = Math.min(rows - 1, Math.floor((Math.max(a.z, b.z, c.z) - v0) / dv))
        if (ci0 > ci1 || cj0 > cj1) continue
        const area = (b.x - a.x) * (c.z - a.z) - (c.x - a.x) * (b.z - a.z)
        if (Math.abs(area) < 1e-12) continue
        for (let cj = cj0; cj <= cj1; cj++) {
          const pv = v0 + cj * dv
          for (let ci = ci0; ci <= ci1; ci++) {
            const pu = u0 + ci * du
            const wa = ((b.x - pu) * (c.z - pv) - (c.x - pu) * (b.z - pv)) / area
            const wb = ((c.x - pu) * (a.z - pv) - (a.x - pu) * (c.z - pv)) / area
            const wc = 1 - wa - wb
            if (wa < -1e-9 || wb < -1e-9 || wc < -1e-9) continue
            const y = wa * a.y + wb * b.y + wc * c.y
            if (y < low[cj * cols + ci]) low[cj * cols + ci] = y
          }
        }
      }
    })
    return low
  }

  // The support height at (x, z): the highest of the four cells around it,
  // so the item never dips into a sharp edge that falls between cells.
  function heightAt(field, x, z) {
    const fx = Math.min(Math.max((x - field.x0) / field.dx - 0.5, 0), field.cols - 1)
    const fz = Math.min(Math.max((z - field.z0) / field.dz - 0.5, 0), field.rows - 1)
    const i = Math.min(Math.floor(fx), field.cols - 2), j = Math.min(Math.floor(fz), field.rows - 2)
    const at = (ii, jj) => field.h[jj * field.cols + ii]
    return Math.max(at(i, j), at(i + 1, j), at(i, j + 1), at(i + 1, j + 1))
  }

  // The dresser supports the decoy at home only. Throws still land on the bed or floor.
  const supportSets = {}
  function supports(kind) {
    if (supportSets[kind]) return supportSets[kind]
    const roots = { bed: ['addBed'], dresser: ['addStorage'], floor: ['floor', 'addRug'] }[kind]
    const set = new Set()
    for (const name of roots) {
      scene.getObjectByName(name)?.traverse(mesh => {
        if (mesh.isMesh && !mesh.material.transparent && !owner(mesh)) set.add(mesh)
      })
    }
    return (supportSets[kind] = set)
  }

  function meshesOf(item) {
    const list = []
    item.object.traverse(mesh => mesh.isMesh && list.push(mesh))
    return list
  }

  // Without a GPU, draw the same height map in software: every triangle of
  // the support, seen from above, keeping the highest surface below top.
  function drawnHeights({ x0, x1, z0, z1, top, item, only, step = hands.mapStep }) {
    const cols = Math.max(2, Math.ceil((x1 - x0) / step)), rows = Math.max(2, Math.ceil((z1 - z0) / step))
    const dx = (x1 - x0) / cols, dz = (z1 - z0) / rows
    const h = new Float32Array(cols * rows)
    const list = only ? [...only] : [...surfaces(), ...placedMeshes(item)]
    const box = new Box3()
    const a = new Vector3(), b = new Vector3(), c = new Vector3()
    for (const mesh of list) {
      mesh.updateWorldMatrix(true, false)
      if (!mesh.geometry.boundingBox) mesh.geometry.computeBoundingBox()
      box.copy(mesh.geometry.boundingBox).applyMatrix4(mesh.matrixWorld)
      if (box.max.x < x0 || box.min.x > x1 || box.max.z < z0 || box.min.z > z1 || box.min.y > top) continue
      const position = mesh.geometry.attributes.position
      const world = new Float32Array(position.count * 3)
      for (let k = 0; k < position.count; k++) a.fromBufferAttribute(position, k).applyMatrix4(mesh.matrixWorld).toArray(world, k * 3)
      const index = mesh.geometry.index
      const count = index ? index.count : position.count
      for (let t = 0; t < count; t += 3) {
        const [i, j, k] = index ? [index.getX(t), index.getX(t + 1), index.getX(t + 2)] : [t, t + 1, t + 2]
        a.fromArray(world, i * 3); b.fromArray(world, j * 3); c.fromArray(world, k * 3)
        const ci0 = Math.max(0, Math.ceil((Math.min(a.x, b.x, c.x) - x0) / dx - 0.5))
        const ci1 = Math.min(cols - 1, Math.floor((Math.max(a.x, b.x, c.x) - x0) / dx - 0.5))
        const cj0 = Math.max(0, Math.ceil((Math.min(a.z, b.z, c.z) - z0) / dz - 0.5))
        const cj1 = Math.min(rows - 1, Math.floor((Math.max(a.z, b.z, c.z) - z0) / dz - 0.5))
        if (ci0 > ci1 || cj0 > cj1) continue
        const area = (b.x - a.x) * (c.z - a.z) - (c.x - a.x) * (b.z - a.z)
        if (Math.abs(area) < 1e-12) continue
        for (let cj = cj0; cj <= cj1; cj++) {
          const pz = z0 + (cj + 0.5) * dz
          for (let ci = ci0; ci <= ci1; ci++) {
            const px = x0 + (ci + 0.5) * dx
            const wa = ((b.x - px) * (c.z - pz) - (c.x - px) * (b.z - pz)) / area
            const wb = ((c.x - px) * (a.z - pz) - (a.x - px) * (c.z - pz)) / area
            const wc = 1 - wa - wb
            if (wa < -1e-9 || wb < -1e-9 || wc < -1e-9) continue
            const y = wa * a.y + wb * b.y + wc * c.y
            if (y <= top && y > h[cj * cols + ci]) h[cj * cols + ci] = y
          }
        }
      }
    }
    return { x0, z0, dx, dz, cols, rows, h }
  }

  // How far the underside sags at (u, v), between the sampled points.
  function sagAt({ u0, u1, v0, v1, cols, rows, sag }, u, v) {
    const fu = Math.min(Math.max((u - u0) / (u1 - u0), 0), 1) * (cols - 1)
    const fv = Math.min(Math.max((v - v0) / (v1 - v0), 0), 1) * (rows - 1)
    const i = Math.min(Math.floor(fu), cols - 2), j = Math.min(Math.floor(fv), rows - 2)
    const du = fu - i, dv = fv - j
    const at = (ii, jj) => sag[jj * cols + ii]
    return (at(i, j) * (1 - du) + at(i + 1, j) * du) * (1 - dv) + (at(i, j + 1) * (1 - du) + at(i + 1, j + 1) * du) * dv
  }

  // Bend a soft item to a landing shape, or back to its own shape with none.
  // Call it after posing the item where it landed.
  function drape(item, shape) {
    if (item.rigid) return
    const s = item.scale
    const unrest = item.rest.clone().invert()
    // Its weight flattens the round underside onto what it lies on.
    const bottom = item.restBox.min.y
    const squash = hands.squash / s
    item.object.updateMatrixWorld(true)
    const toWorld = item.object.matrixWorld
    const fromWorld = toWorld.clone().invert()
    const v = new Vector3(), flat = new Vector3()
    item.object.traverse(mesh => {
      if (!mesh.isMesh) return
      const position = mesh.geometry.attributes.position
      if (!ownShapes.has(position)) ownShapes.set(position, position.array.slice())
      position.array.set(ownShapes.get(position))
      if (shape) {
        const toItem = mesh.matrix.clone()
        for (let node = mesh.parent; node !== item.object; node = node.parent) toItem.premultiply(node.matrix)
        const back = toItem.clone().invert()
        for (let k = 0; k < position.count; k++) {
          // Squash in the item's resting frame, where up is out of its underside.
          v.fromBufferAttribute(position, k).applyMatrix4(toItem).applyQuaternion(item.rest)
          v.y = Math.max(v.y - squash, bottom)
          v.applyQuaternion(unrest).applyMatrix4(toWorld)
          // Sag straight down onto the support measured under this exact spot.
          flat.set(v.x - shape.x, 0, v.z - shape.z).applyQuaternion(shape.unturn)
          v.y += sagAt(shape, flat.x, flat.z)
          // Wherever it still meets something, it presses around it rather than through.
          v.y = Math.max(v.y, heightAt(shape.field, v.x, v.z))
          v.applyMatrix4(fromWorld).applyMatrix4(back)
          position.setXYZ(k, v.x, v.y, v.z)
        }
      }
      position.needsUpdate = true
      mesh.geometry.computeBoundingBox()
      mesh.geometry.computeBoundingSphere()
    })
  }

  // Play a thrown item's flight, tumbling once, and ease it into its resting pose.
  function fall(item, dt) {
    const f = item.fall
    f.time = Math.min(f.length, f.time + dt)
    const t = f.length ? f.time / f.length : 1
    const index = Math.min(f.path.length - 1, Math.round(t * (f.path.length - 1)))
    const ease = t * t * (3 - 2 * t)
    const end = f.path.at(-1)
    item.object.position.copy(f.path[index]).addScaledVector(f.to.position.clone().sub(end), ease)
    item.object.quaternion.slerpQuaternions(f.from.quaternion, f.to.quaternion, ease)
      .premultiply(new Quaternion().setFromAxisAngle(f.axis, 2 * Math.PI * ease))
    item.object.scale.setScalar(f.from.scale + (item.scale - f.from.scale) * Math.min(1, t * 4))
    renderer.shadowMap.needsUpdate = true
    if (t < 1) return
    item.fall = null
    pose(item, f.to.position, f.to.quaternion)
    drape(item, f.to.shape)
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
    // A locker item has a single identity, even after being thrown into the room.
    equip(id) {
      const item = items.find(i => i.id === id && !i.home)
      if (!item) return false
      const slot = slots.indexOf(item)
      if (slot < 0) {
        if (!slots.includes(null)) return false
        pickUp(item)
      } else if (selected !== slot) select(slot)
      return true
    },
    // Into his hand, whatever else he carries. With no slot left, something
    // that has its own place in the room goes back there.
    take(id) {
      const item = items.find(i => i.id === id)
      if (!item) return false
      if (!slots.includes(item) && !slots.includes(null)) {
        const slot = slots.findIndex(i => i.home)
        if (slot < 0) return false
        const other = slots[slot]
        slots[slot] = null
        goHome(other)
      }
      item.away = false
      const slot = slots.indexOf(item)
      if (slot < 0) pickUp(item)
      else if (slot !== selected) select(slot)
      solids = null
      return true
    },
    // Into a free hotbar slot without changing what is in hand.
    give(id) {
      const item = items.find(i => i.id === id && !i.home)
      if (!item) return false
      if (slots.includes(item)) return true
      const slot = slots.indexOf(null)
      if (slot < 0) return false
      slots[slot] = item
      item.fall = null
      stow(item)
      showHeld()
      refresh()
      return true
    },
    store(id) {
      const item = items.find(i => i.id === id && !i.home)
      if (!item) return false
      const slot = slots.indexOf(item)
      if (slot >= 0) slots[slot] = null
      if (slot === selected) selected = -1
      goHome(item)
      showHeld()
      refresh()
      return true
    },
    select,
    cycle,
    aimDistance,
    interact,
    drop,
    // Phase 3: Cipe catches the player for holding an item while he looks.
    get holding() { return held()?.id ?? null },
    isHolding: () => Boolean(held()),
    item: id => items.find(item => item.id === id),
    // Where an item would settle if dropped from height top over (x, z).
    restingPose: (id, x, z, yaw = 0, support = 'bed') => land(items.find(item => item.id === id), x, z, yaw, room.height - 0.3, support),
    // The flight of a throw, for checks: where it ends and on what.
    flight: (start, velocity) => fly(new Vector3(...start), new Vector3(...velocity)),
    slots: () => slots.map(item => item?.id ?? null),
    get selected() { return selected },
    // Whether a thrown item is still in the air.
    get moving() { return items.some(item => item.fall) },
    // Every item back to its home spot and empty hands, for a restarted round.
    reset() {
      grip?.clear()
      slots.fill(null)
      selected = -1
      for (const item of items) goHome(item)
      solids = null
      refresh()
    },
    // prompt is what E does otherwise, shown when no item is in view.
    update(dt, { lightOn = true, active = true, prompt = '' } = {}) {
      if (message > 0 && (message -= dt) <= 0) ui.say('')
      for (const item of items) if (item.fall) fall(item, dt)
      target = active ? aim() : null
      ui.prompt(target && slots.includes(null) ? 'Pick up' : active ? prompt : '')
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

// A height map of the room seen from above: one orthographic render of
// everything below a height, storing each surface's world height. Thousands
// of samples in a few milliseconds, where rays through the merged furniture
// meshes take most of a second.
export function createHeightMap(renderer, scene) {
  const material = new ShaderMaterial({
    vertexShader: `varying float height;
      void main() {
        vec4 world = modelMatrix * vec4(position, 1.0);
        height = world.y;
        gl_Position = projectionMatrix * viewMatrix * world;
      }`,
    fragmentShader: `varying float height;
      void main() { gl_FragColor = vec4(height, 0.0, 0.0, 1.0); }`,
    side: DoubleSide,
  })
  const lens = new OrthographicCamera()
  lens.up.set(0, 0, -1)
  return ({ x0, x1, z0, z1, top, hidden, only, step = hands.mapStep }) => {
    const cols = Math.max(2, Math.ceil((x1 - x0) / step)), rows = Math.max(2, Math.ceil((z1 - z0) / step))
    const target = new WebGLRenderTarget(cols, rows, { type: FloatType, depthBuffer: true })
    lens.left = (x0 - x1) / 2
    lens.right = (x1 - x0) / 2
    lens.top = (z1 - z0) / 2
    lens.bottom = (z0 - z1) / 2
    lens.near = 0
    lens.far = top + 0.05
    lens.position.set((x0 + x1) / 2, top, (z0 + z1) / 2)
    lens.lookAt((x0 + x1) / 2, 0, (z0 + z1) / 2)
    lens.updateProjectionMatrix()
    lens.updateMatrixWorld()
    // Leave out the items, glows, decals and see-through parts.
    const off = []
    scene.traverse(mesh => {
      if (!mesh.isMesh || !mesh.visible) return
      if (hidden?.has(mesh) || (only && !only.has(mesh)) || mesh.material.transparent || mesh.material.isMeshBasicMaterial) {
        mesh.visible = false
        off.push(mesh)
      }
    })
    const before = { target: renderer.getRenderTarget(), alpha: renderer.getClearAlpha(),
      color: renderer.getClearColor(new Color()), shadows: renderer.shadowMap.needsUpdate,
      override: scene.overrideMaterial, background: scene.background }
    scene.overrideMaterial = material
    scene.background = null
    renderer.shadowMap.needsUpdate = false
    renderer.setRenderTarget(target)
    renderer.setClearColor(0x000000, 1)
    renderer.clear()
    renderer.render(scene, lens)
    const pixels = new Float32Array(cols * rows * 4)
    renderer.readRenderTargetPixels(target, 0, 0, cols, rows, pixels)
    renderer.setRenderTarget(before.target)
    renderer.setClearColor(before.color, before.alpha)
    renderer.shadowMap.needsUpdate = before.shadows
    scene.overrideMaterial = before.override
    scene.background = before.background
    for (const mesh of off) mesh.visible = true
    target.dispose()
    // Row 0 of the pixels is the bottom of the view, which is the +Z edge.
    const h = new Float32Array(cols * rows)
    for (let j = 0; j < rows; j++) {
      for (let i = 0; i < cols; i++) h[j * cols + i] = Math.max(0, pixels[((rows - 1 - j) * cols + i) * 4])
    }
    return { x0, z0, dx: (x1 - x0) / cols, dz: (z1 - z0) / rows, cols, rows, h }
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
      prompt.querySelector('kbd').textContent = text.startsWith('E:') ? '' : 'E'
      prompt.querySelector('span').textContent = text
      prompt.classList.toggle('shown', Boolean(text))
    },
    say(text) {
      note.textContent = text
      note.classList.toggle('shown', Boolean(text))
    },
  }
}
