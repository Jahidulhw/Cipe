import { Frustum, Matrix4, Sphere, Vector3 } from 'three'
import { createClown } from '../clown/rig.js'
import { monsters, truckChase } from '../config.js'
import { segmentClear } from '../world/space.js'
import { rayBall } from './hull.js'
import { musicBoxModel } from './music-box.js'

const { sin, cos, hypot, min, max, atan2, PI } = Math
const { boxes: spec, wait } = truckChase

// Remove from the tail so the early pairs and the last wedged jack survive.
export function passengers(base, smashed) {
  const missed = spec.missed.slice(smashed)
  const keep = max(spec.minimum, base.length - smashed + missed.length) - 1
  return [...base.slice(0, keep - missed.length), ...missed, base.at(-1)]
}

export function landingSites(layout, previous, random) {
  const { grid, reach, boxes, terrain } = layout
  return spec.sites.map(group => {
    const available = group.filter(([x, z]) =>
      Number.isFinite(reach[grid.index(x, z)]) && terrain.edge(x, z) >= spec.clear &&
      segmentClear(boxes, x, z, x, z, spec.clear) &&
      previous.every(p => hypot(x - p.x, z - p.z) >= spec.apart))
    if (!available.length) throw new Error('No reachable music box landing')
    const [x, z] = available[Math.floor(random() * available.length)]
    return new Vector3(x, terrain.elevation(x, z) + spec.centre, z)
  })
}

export function createHunt({ scene, layout, trip, vehicle, speaker, bits, random, say, jump }) {
  const { trap, watch } = spec, model = musicBoxModel()
  const watcher = createClown({ whole: true, ground: layout.terrain.elevation })
  watcher.root.visible = false
  scene.add(watcher.root)
  const opaque = layout.boxes.filter(layout.opaque)
  const frustum = new Frustum(), matrix = new Matrix4(), sphere = new Sphere()
  const gaze = new Vector3()
  let sites = [], active = false, lap = 0, count = 0, elapsed = 0, next = 0
  let prompt = null, pending = null, toy = null, watched = false, check = 0
  let hasView = false, facing = 0, eye

  function visible(x, y, z, radius = 0) {
    const dx = x - eye.x, dz = z - eye.z
    sphere.center.set(x, y, z)
    sphere.radius = radius
    const inFrame = hasView ? frustum.intersectsSphere(sphere)
      : -sin(facing) * dx - cos(facing) * dz + radius > cos(wait.halfFov) * hypot(dx, dz)
    return inFrame && segmentClear(opaque, eye.x, eye.z, x, z, 0, y)
  }

  // Pick a clear, distant patch inside the player's current field of view.
  // Once he has left the frame there is no second appearance.
  function watchFromYard(dt, spot) {
    if (watched || elapsed < watch.after) return
    if (!watcher.root.visible) {
      if ((check -= dt) > 0) return
      check = watch.retry
      // Keep the driver and the figure on foot out of the same shot.
      if (visible(spot.x, wait.sight, spot.z, wait.margin)) return
      const { grid, reach } = layout
      let best = watch.facing
      for (let row = 0; row < grid.n; row += watch.stride) {
        for (let col = 0; col < grid.n; col += watch.stride) {
          const i = row * grid.n + col
          if (!Number.isFinite(reach[i])) continue
          const { x, z } = grid.centre(i), dx = eye.x - x, dz = eye.z - z, d = hypot(dx, dz)
          if (d < watch.near || d > watch.far) continue
          const dot = (sin(facing) * dx + cos(facing) * dz) / d
          if (dot <= best || !visible(x, watch.height, z) || !segmentClear(opaque, x, z, x, z, spec.clear)) continue
          best = dot
          gaze.set(x, watch.height, z)
          watcher.root.visible = true
        }
      }
      if (!watcher.root.visible) return
    }
    const { x, y, z } = gaze
    if (!visible(x, y, z) || visible(spot.x, wait.sight, spot.z)) {
      watched = true
      watcher.root.visible = false
      return
    }
    watcher.update(dt, { x, z, yaw: atan2(eye.x - x, eye.z - z), calm: true, look: eye, wound: 0 })
  }

  function remove(box) {
    box.song?.stop()
    box.song = null
    box.glow.visible = box.mesh.visible = false
    box.live = false
    box.held = 0
  }
  function smash(box) {
    if (!box.live) return false
    remove(box)
    prompt = null
    speaker.play('smash', { at: box.site })
    bits.puff(box.site, { tone: spec.tint, size: spec.centre })
    if (++count === boxes.length && trip.ammo?.(spec.ammo)) say('+' + spec.ammo + ' ammo')
    return true
  }
  const boxes = spec.sites.map(() => {
    const mesh = model.mesh.clone(), glow = model.glow.clone()
    scene.add(mesh, glow)
    const box = { mesh, glow, from: new Vector3() }
    box.target = {
      rayDistance: (o, d, limit) => box.live ? min(limit, rayBall(mesh.position, spec.radius, o, d)) : Infinity,
      hit: () => smash(box),
    }
    trip.targets.push(box.target)
    remove(box)
    return box
  })

  function drop(box) {
    vehicle.world(box.from.fromArray(spec.release), box.from)
    box.air = 0
    box.mesh.visible = true
    speaker.play('whoosh', { at: box.from })
  }
  function updateBox(box, dt, holding) {
    const { mesh, glow, site } = box
    if (!mesh.visible) return
    if (!box.live) {
      const t = min(1, (box.air += dt) / spec.flight)
      mesh.position.lerpVectors(box.from, site, t)
      mesh.position.y += spec.arc * 4 * t * (1 - t)
      mesh.rotation.x = PI * 2 * (t - 1)
      if (t < 1) return
      glow.visible = box.live = true
      speaker.play('knock', { at: site })
    }
    const distance = hypot(site.x - eye.x, site.z - eye.z)
    if (box.trap && !box.silent && distance <= trap.near) {
      box.silent = true
      box.song?.stop()
      speaker.play('ratchet', { at: site, speed: trap.warning })
      pending = { site, left: trap.delay }
    }
    if (!box.silent) {
      if (!box.song?.playing) box.song = speaker.play('hum', { at: site, loop: true, speed: spec.tempo })
      if ((box.bend -= dt) <= 0) {
        box.bend = spec.bend
        box.song?.bend(spec.tempo + spec.wobble * sin(elapsed * spec.drift + site.x), box.bend)
      }
    }
    glow.position.copy(site)
    glow.lookAt(eye)
    glow.translateZ(spec.radius[0])
    if (distance > spec.reach || !segmentClear(layout.boxes, eye.x, eye.z, site.x, site.z)) {
      box.held = 0
      return
    }
    box.held = holding ? box.held + dt : 0
    prompt = box.held / spec.hold
    if (box.held >= spec.hold) smash(box)
  }

  return {
    boxes, watcher,
    get active() { return active },
    get lap() { return lap },
    get count() { return count },
    get prompt() { return prompt },
    get elapsed() { return elapsed },
    get toy() { return toy },
    hidden: spot => !visible(spot.x, wait.sight, spot.z, wait.margin),
    begin(number) {
      sites = landingSites(layout, sites, random)
      const trapped = Math.floor(random() * boxes.length)
      boxes.forEach((box, i) => {
        Object.assign(box, { site: sites[i], trap: i === trapped, silent: false, bend: 0 })
        box.mesh.rotation.y = random() * PI
      })
      lap = number
      active = true
      toy = null
      elapsed = next = count = 0
    },
    view(cipe, yaw, view) {
      eye = cipe
      facing = yaw
      hasView = Boolean(view)
      if (!view) return
      view.updateMatrixWorld()
      frustum.setFromProjectionMatrix(matrix.multiplyMatrices(view.projectionMatrix, view.matrixWorldInverse))
    },
    update(dt, spot, holding) {
      if (dt <= 0) return
      if (pending && (pending.left -= dt) <= 0 && trip.list.length < monsters.max) {
        toy = jump(pending.site, lap)
        pending = null
      }
      if (!active) return
      elapsed += dt
      prompt = null
      const west = spot.x < spec.nextX
      if (next === 0 ? spot.x <= (lap === 1 ? spec.firstX : spec.nextX)
        : next < boxes.length && west && spot.z <= spec.westZ[next - 1]) drop(boxes[next++])
      model.glow.material.opacity = spec.glow + spec.flicker * sin(elapsed * spec.pulse)
      for (const box of boxes) updateBox(box, dt, holding)
      watchFromYard(dt, spot)
    },
    finish() {
      active = false
      prompt = null
      for (const box of boxes) remove(box)
      if (watcher.root.visible) watched = true
      watcher.root.visible = false
    },
    dispose() {
      this.finish()
      pending = null
      for (const box of boxes) {
        box.mesh.removeFromParent()
        box.glow.removeFromParent()
        trip.targets.splice(trip.targets.indexOf(box.target), 1)
      }
      model.dispose()
      watcher.dispose()
    },
  }
}
