import { Group, MathUtils, MeshBasicMaterial, Quaternion, Vector3 } from 'three'
import { batch, block, cylinder, group, oval, paint, wire } from '../models/kit.js'

const { lerp, smoothstep } = MathUtils
const halfTurn = Math.PI / 2
const alignment = new Quaternion().setFromAxisAngle(new Vector3(0, 1, 0), halfTurn)
const step = (x, a, b) => smoothstep(x, a, b)
const pulse = (t, a, b, c, d) => step(t, a, b) * (1 - step(t, c, d))

// View-only gloves, separate from the object that lands in the world.
function glove(root, support, wrap = false) {
  const g = group(root)
  const cloth = paint('#252631', { roughness: 0.9 })
  const leather = paint('#473f39', { roughness: 0.63 })
  const seam = paint('#887562')
  // Tubes are open at the ends. Round off the fingertips and blend
  // their bases into the palm, even when the support hand moves to reload.
  function finger(radius, points) {
    wire(g, leather, radius, points)
    const d = 2 * radius
    for (const end of [points[0], points.at(-1)]) oval(g, leather, ...end, d, d, d, 10)
  }
  const sign = support ? -1 : 1
  const arm = group(g, -56, -49, 52 * sign)
  arm.rotation.z = support ? -1.05 : -0.64
  arm.rotation.x = -0.37 * sign
  cylinder(arm, cloth, 0, -168, 0, 58, 337, 39)
  for (const y of [-48, -29, -9]) cylinder(arm, cloth, 0, y, 0, 46, 19, 43)
  cylinder(arm, leather, 0, 0, 0, 40, 27)
  cylinder(arm, seam, 0, 10, 0, 40.4, 2)
  oval(g, leather, -22, -13, sign * 34, 95, 88, 54)
  block(g, cloth, -17, -11, sign * 54, 62, 57, 19, 9).rotation.z = 0.12
  for (let i = 0; i < 4; i++) {
    const y = 17 - i * 19
    const x = 25 - i * 3
    if (support) {
      finger(10, [
        [y, -25, -34],
        [y + 3, -37, 5],
        [y, -26, 35],
        [y, -7, 37],
      ])
    } else {
      finger(10, [
        [-2, y, 37],
        [x, y + 1, 24],
        [x + 8, y + 1, 6],
        [x, y, -15],
      ])
    }
  }
  // The supporting thumb points forward alongside the firing thumb.
  finger(13, wrap ? [
    [-28, -5, 39],
    [-9, 24, 39],
    [29, 28, 25],
  ] : [
    [-42, -12, sign * 18],
    [-22, 24, -sign * 26],
    [14, 28, -sign * 28],
  ])
  batch(g)
  g.scale.setScalar(0.001)
  return g
}

export function cycle(model, state) {
  const { age, progress, spec } = state
  const t = age / spec.interval
  const action = model.getObjectByName('cycle')
  const mag = model.getObjectByName('magazine')
  const travel = pulse(t, 0.17, 0.42, 0.54, 0.86)
  const move = pulse(progress, 0.1, 0.39, 0.55, 0.86)
  const slide = pulse(age, 0, 0.028, 0.036, 0.094)
  mag.position.y = -190 * move
  mag.position.x = spec.id === 'vale' ? -52 * move : 0
  if (spec.id === 'vale') action.position.x = -31 * (!state.loaded && progress < 0.82 ? 1 : slide)
  else if (spec.id === 'rook') {
    const rotation = ((spec.capacity - state.loaded - (1 - step(age, 0, 0.09))) * Math.PI) / 3
    action.rotation.x = rotation
    action.position.y = 7 * Math.cos(rotation) - 7
    action.position.z = 7 * Math.sin(rotation) - 51 * move
  } else if (spec.id === 'moraine') action.position.x = -86 * travel
  else if (spec.id === 'mesa') {
    action.rotation.z = 0.91 * travel
    action.position.x = 63 - 63 * Math.cos(action.rotation.z) - 54 * Math.sin(action.rotation.z)
    action.position.y = -54 + 54 * Math.cos(action.rotation.z) - 63 * Math.sin(action.rotation.z)
  } else if (spec.id === 'summit') {
    action.rotation.x = -1.05 * pulse(t, 0.1, 0.24, 0.81, 0.96)
    action.position.x = -104 * travel
  } else action.position.x = -33 * slide
  return action.position.x
}

export function createPose() {
  const rig = new Group()
  const right = glove(rig, false)
  const left = glove(rig, true)
  // Handguns: wrap the support hand around the firing hand.
  const wrap = glove(rig, false, true)
  wrap.scale.z *= -1
  wrap.position.set(-0.003, -0.092, -0.017)
  wrap.rotation.y = -0.22
  const flash = group(rig)
  const light = new MeshBasicMaterial({ color: 0xffdf87, toneMapped: false })
  for (let i = 0; i < 7; i++) {
    const ray = group(flash)
    ray.rotation.x = i * 2.4
    oval(ray, light, 0.033, 0.007, 0, 0.08, 0.011, 0.008).rotation.z = i * 0.13
  }
  batch(flash)
  const brass = paint('#dbab60', { metalness: 0.66, roughness: 0.35 })
  const red = paint('#a13323')
  const shell = group(rig)
  cylinder(shell, red, 0, 0, 0, 0.009, 0.058)
  cylinder(shell, brass, 0, 0.026, 0, 0.0095, 0.012)
  shell.rotation.z = halfTurn
  const cases = Array.from({ length: 6 }, () => {
    const casing = group(rig)
    cylinder(casing, brass, 0, 0, 0, 0.005, 0.027)
    cylinder(casing, brass, 0, 0.013, 0, 0.0057, 0.002)
    batch(casing)
    casing.visible = false
    return { casing, age: 1 }
  })
  let next = 0,
    previous
  const offset = new Vector3()
  let aim = 0,
    elapsed = 0,
    recoil = 0,
    lift = 0

  function update(item, state, dt, aiming, shot, camera, grip) {
    if (state !== previous) {
      previous = state
      rig.removeFromParent()
      aim = recoil = lift = 0
      for (const c of cases) c.age = 1
    }
    if (!state) {
      rig.removeFromParent()
      return
    }
    elapsed += dt
    const { spec, progress } = state
    aim = MathUtils.damp(aim, aiming && !state.reloading ? 1 : 0, 18, dt)
    recoil = recoil * Math.exp(-dt * 17) + (shot ? spec.kick : 0)
    lift = MathUtils.damp(lift, recoil, 32, dt)
    const model = item.object.children[0]
    const shift = cycle(model, state)
    const reload = Math.sin(progress * Math.PI)
    right.position.set(-0.018, -0.082, 0)
    const reach = (spec.support ?? 0) + (spec.mode === 'Pump' ? shift : 0)
    const loading = pulse(progress, 0, 0.23, 0.78, 1)
    wrap.visible = !spec.support && !progress
    left.visible = !wrap.visible
    if (spec.singleLoad) {
      left.position.set(lerp(reach * 0.001, 0.065, loading), -0.031 - 0.07 * loading, -0.014)
    } else if (spec.id === 'rook') {
      left.position.set(lerp(0, 0.05, loading), lerp(-0.09, -0.025, loading), lerp(-0.035, -0.09, loading))
    } else {
      const mag = model.getObjectByName('magazine')
      const x = spec.support ? 0.11 : -0.028
      left.position.set(
        lerp(reach * 0.001, x + mag.position.x * 0.001, loading),
        lerp(spec.support ? -0.031 : -0.09, -0.132 + mag.position.y * 0.001, loading),
        -0.014,
      )
    }
    shell.visible = spec.singleLoad && progress > 0.14 && progress < 0.81
    shell.position.set(0.075, -0.14 + 0.09 * step(progress, 0.2, 0.81), -0.035 * (1 - loading))
    shell.children[0].material = spec.mode === 'Pump' ? red : brass
    const delay = spec.singleLoad || spec.mode === 'Bolt' ? spec.interval * 0.39 : 0
    if (spec.id !== 'rook' && state.age >= delay && (shot || state.age - dt < delay)) {
      cases[next].age = 0
      next = (next + 1) % cases.length
    }
    for (const entry of cases) {
      const t = entry.age
      const { casing } = entry
      casing.visible = t < 0.39
      if (!casing.visible) continue
      casing.position.set(0.074 - 0.35 * t, 0.033 + 1.17 * t - 4.9 * t * t, 0.04 + 1.28 * t)
      casing.rotation.set(t * 26, t * 15, t * 34)
      entry.age += dt
    }
    flash.position.x = spec.muzzle * 0.001
    flash.visible = shot || state.age < 0.038
    flash.rotation.x = elapsed * 31
    if (item.carried && grip) {
      // The shoulder camera and mirror see the copy in Cipe's palm.
      cycle(item.carried, state)
      const world = item.carried
      grip.poseGun?.(camera, spec, reach, lift - reload * 0.4)
      grip.updateWorldMatrix(true, false)
      grip.getWorldQuaternion(world.quaternion).invert().multiply(camera.quaternion).multiply(alignment)
      world.rotateZ(lift - reload * 0.4)
      world.position.copy(
        offset.set(0.018, 0.08, 0).sub(model.position).multiplyScalar(world.scale.x).applyQuaternion(world.quaternion),
      )
    }
  }

  function place(item, parent) {
    const model = item.object.children[0]
    const { spec, progress } = item.action
    const reload = Math.sin(progress * Math.PI)
    const drift = Math.sin(elapsed * 1.7) * 0.002 * (1 - aim)
    const depth = 0.44
    const x = (0.132 + drift) * (1 - aim) - 0.042 * reload
    const y = lerp((spec.support ? -0.145 : -0.11) + drift, -spec.sight * 0.001, aim) + lift * 0.19 + 0.059 * reload
    rig.position.set(x, y, -depth + lift * 0.32 - 0.054 * reload)
    rig.rotation.set(
      0.098 * (1 - aim) + lift + 0.36 * reload,
      halfTurn + 0.14 * (1 - aim) - 0.32 * reload,
      -0.06 * (1 - aim) + 0.63 * reload,
      'ZXY',
    )
    if (previous === item.action && rig.parent !== parent) parent.add(rig)
    item.object.scale.setScalar(1)
    item.object.quaternion.copy(rig.quaternion)
    item.object.position.copy(rig.position).sub(offset.copy(model.position).applyQuaternion(rig.quaternion))
  }
  return {
    rig,
    gloves: [right, left, wrap],
    update,
    place,
    get aim() {
      return aim
    },
    get lift() {
      return lift
    },
  }
}
