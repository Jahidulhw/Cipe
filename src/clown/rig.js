import { Bone, Float32BufferAttribute, Group, MathUtils, Matrix4, Mesh, Skeleton, SkinnedMesh, Sphere, Uint16BufferAttribute, Vector3 } from 'three'
import { mergeGeometries } from 'three/addons/utils/BufferGeometryUtils.js'
import { createShadow } from '../guide/rig.js'
import { createRandom } from '../world/random.js'
import { sculptClown } from './model.js'
import { createPaint } from './paint.js'
import { clown } from './settings.js'

const { clamp, damp, lerp, smoothstep } = MathUtils
const { abs, acos, atan2, cos, floor, hypot, max, min, PI, sin, sqrt } = Math
const wrap = angle => atan2(sin(angle), cos(angle))
const sides = [-1, 1] // his right, then his left
const still = [0, 0, 0]

// Each build is modelled once and kept.
const shapes = new Map(), wholes = new Map()
export function clownShape(build) {
  if (!shapes.has(build)) shapes.set(build, sculptClown(clown.builds[build]))
  return shapes.get(build)
}
// All of one in a single mesh, moved by its bones, for when there are many.
// Each vertex belongs to one bone, and is measured from it.
function clownWhole(build) {
  if (!wholes.has(build)) wholes.set(build, mergeGeometries(Object.values(clownShape(build).parts).map(({ flesh }, i) => {
    const piece = flesh.clone(), n = piece.attributes.position.count
    piece.setAttribute('skinIndex', new Uint16BufferAttribute(Uint16Array.from({ length: n * 4 }, (_, k) => (k % 4 ? 0 : i)), 4))
    piece.setAttribute('skinWeight', new Float32BufferAttribute(Float32Array.from({ length: n * 4 }, (_, k) => (k % 4 ? 0 : 1)), 4))
    return piece
  })))
  return wholes.get(build)
}
// Free what the graphics card holds of them. They are sent again when needed.
export function releaseShapes() {
  for (const { parts } of shapes.values()) for (const { flesh, glow } of Object.values(parts)) {
    flesh.dispose()
    glow?.dispose()
  }
  for (const whole of wholes.values()) whole.dispose()
}

// Where an arm can go, for side s: the shoulder forward, around and outward,
// the elbow forward and outward, the wrist three ways, and how far the
// fingers curl. beat runs from -1 to 1.
const poses = {
  hang: s => [0.05, 0, s * 0.06, -0.14, 0, 0, 0, 0, 0.14],
  hold: s => [-0.3, 0, s * 0.2, -1.72, 0, 0.3, 0, 0, 1.35],
  wave: (s, beat) => [-0.15, 0, s * 2.45, 0, s * (0.3 + 0.45 * beat), 0, s * 1.35, s * 0.3 * beat, -0.06],
  reach: s => [-1.46, 0, s * 0.05, -0.1, 0, -0.4, 0, 0, 0.3],
  raise: s => [-2.75, 0, s * 0.22, -0.5, 0, -0.2, 0, 0, 0.5],
  strike: s => [-0.66, 0, -s * 0.12, -0.16, 0, 0.1, 0, 0, 0.8],
  // One long arm out to the side, and then across in front of him.
  wide: s => [-1.25, 0, s * 1.3, -0.3, 0, -0.1, 0, 0, 0.1],
  across: s => [-1.4, 0, -s * 0.95, -0.15, 0, -0.1, 0, 0, 0.5],
  limp: s => [-0.28, 0, s * 0.02, -0.12, 0, 0.2, 0, 0, 0.35],
  // Bent over a wheel: one hand on it, and the other arm out of the window.
  // sill is how far up from hanging straight down the upper arm and the rest
  // of it are.
  drive: s => [-0.82, 0, s * 0.12, -2.4, 0, 0, 0, 0, 1.1],
  drape: (s, beat, { sill: [upper, lower] }) => [-0.55, 0, s * upper, 0, s * (lower - upper), 0, 0, s * 0.1, 0.2],
  bang: (s, beat, { sill: [upper, , door] }) => [-0.55, 0, s * upper, 0, s * (door - upper), 0, 0, 0, 1.3],
  hail: (s, beat, { sill: [upper] }) => [-0.55, 0, s * upper, 0, s * (3 + 0.4 * beat - upper), 0, s * 0.6, s * 0.3 * beat, -0.06],
}
// Which arms each gesture moves, and how fast he gets into it.
const gestures = {
  hold: [[1], 5], wave: [[-1], 4], reach: [sides, 5], raise: [sides, 12], strike: [sides, 26],
  wide: [[-1], 12], across: [[-1], 26], limp: [sides, 5],
  drive: [[1], 6], drape: [[-1], 5], bang: [[-1], 34], hail: [[-1], 6],
}

// One clown. He is moved from the outside: update() draws him where s says he
// is and what he is doing. ground(x, z) is the height of the floor, and
// step(side, x, z, yaw) is called each time a boot comes down. whole draws
// him as one mesh.
export function createClown({ build = 'tall', ground = () => 0, step = null, seed = 1, whole = false } = {}) {
  const { walk, twitch, tilt, neck, key } = clown
  const shape = clownShape(build), paint = createPaint(shape), random = createRandom(seed)
  const { hip, knee, ankle } = shape, thigh = hip - knee, calf = knee - ankle, long = thigh + calf
  const root = new Group(), body = new Group(), bones = {}
  root.name = 'clown'
  const shadow = createShadow()
  root.add(body, shadow)
  for (const [name, part] of Object.entries(shape.parts)) {
    const bone = whole ? new Bone() : new Mesh(part.flesh, paint.hide)
    if (part.glow) bone.add(new Mesh(part.glow, paint.glow))
    bone.name = name
    bone.position.copy(part.offset)
    bones[name] = bone
    ;(part.parent ? bones[part.parent] : body).add(bone)
  }
  if (whole) {
    const all = Object.values(bones), mesh = new SkinnedMesh(clownWhole(build), paint.hide)
    mesh.bind(new Skeleton(all, all.map(() => new Matrix4())), new Matrix4())
    mesh.boundingSphere = new Sphere(new Vector3(0, shape.height / 2, 0), shape.height * 1.1)
    root.add(mesh)
  }
  paint.uniforms.seed.value = random() * 7
  const { chest, head } = bones
  // How far he sticks out in front and behind, for when he lies down.
  const torso = shape.parts.chest.flesh
  torso.computeBoundingBox()
  const front = torso.boundingBox.max.z, behind = -torso.boundingBox.min.z
  const wide = clown.builds[build].shoulder + 0.18

  const between = ([least, most]) => least + random() * (most - least)
  let time = random() * 10, cycle = random(), going = 0, tick = 0, wound = random() * 24
  const eased = Object.fromEntries(Object.keys(gestures).map(name => [name, 0]))
  const arms = Object.fromEntries(sides.map(s => [s, { aim: poses.hang(s), now: poses.hang(s) }]))
  const face = { aim: [0, 0, 0], now: [0, 0, 0] } // his head: down, around, over
  const lean = { now: 0, to: 0, left: between(tilt.hold) }
  const jerk = { on: false, left: between(twitch.every), more: 0, head: [0, 0, 0], chest: [0, 0], arm: 0, side: 1 }

  function twitches(dt) {
    jerk.left -= dt
    if (jerk.left > 0) return
    jerk.on = !jerk.on
    if (jerk.on) {
      const by = size => (random() * 2 - 1) * size
      jerk.left = between(twitch.lasts)
      jerk.head = [by(0.16), by(0.34), by(0.42)]
      jerk.chest = [by(0.1), by(0.07)]
      jerk.arm = random() < 0.45 ? by(0.7) : 0
      jerk.side = random() < 0.5 ? -1 : 1
    } else if (jerk.more > 0) {
      jerk.more--
      jerk.left = 0.04 + 0.07 * random()
    } else {
      jerk.more = floor(random() * twitch.most)
      jerk.left = between(twitch.every)
    }
  }
  function leans(dt, on) {
    lean.left -= dt
    if (lean.left <= 0) {
      lean.to = lean.to ? 0 : (random() < 0.5 ? -1 : 1) * tilt.angle * (0.6 + 0.4 * random())
      lean.left = between(tilt.hold)
    }
    lean.now = damp(lean.now, on * lean.to, tilt.ease, dt)
  }

  // Hip, knee and ankle for a boot this far ahead of the hip and off the floor.
  function placeLeg(s, height, ahead, up, pitch) {
    const leg = bones['leg' + s], shin = bones['shin' + s], foot = bones['foot' + s]
    const down = height - ankle - up, reach = min(hypot(down, ahead), long * 0.9998)
    leg.rotation.x = -atan2(ahead, down) - acos(clamp((thigh ** 2 + reach ** 2 - calf ** 2) / (2 * thigh * reach), -1, 1))
    shin.rotation.x = PI - acos(clamp((thigh ** 2 + calf ** 2 - reach ** 2) / (2 * thigh * calf), -1, 1))
    foot.rotation.x = pitch - leg.rotation.x - shin.rotation.x
    leg.position.y = height
  }

  // s: x, z, yaw and speed; look, a point in the world; from 0 to 1 the
  // gestures above, hunch and kneel, and slump, down on his heels; fall, to 1
  // on his face or -1 on his back; size, and calm, without twitches; wound, how
  // fast the key turns; and knock, how far his head is knocked: down, around
  // and over. sill is for an arm out of a window.
  // cycle, if given, is how far through his steps he is, and up how far he is
  // off the ground.
  function update(dt, s) {
    const { x, z, yaw = 0, speed = 0, kneel = 0, slump = 0, fall = 0, hunch = 0 } = s
    time += dt
    const level = ground(x, z)
    going = damp(going, smoothstep(speed, 0.04, 0.3 * sqrt(hip)), 9, dt)
    twitches(dt)
    leans(dt, s.calm ? 0 : 1)

    // The faster he goes for legs his size, the longer his steps.
    const brisk = smoothstep(speed / sqrt(9.8 * hip), 0.35, 1.3)
    const stride = hip * lerp(walk.step, walk.run, brisk), planted = lerp(...walk.planted, brisk)
    const before = cycle
    cycle = s.cycle ?? cycle + speed * dt / (2 * stride)
    const reach = stride * planted * going
    const down = abs(fall), upright = 1 - max(kneel, down)
    const settle = sqrt(max(0.01, long ** 2 - min(reach, long * 0.8) ** 2)) - long - (0.008 + walk.bob * going) * hip
    const bob = walk.bob * hip * going * cos(4 * PI * (cycle - planted / 2))
    const knees = thigh * lerp(0.97, 0.5, slump * (1 - down)) + 0.07
    const height = lerp(hip + settle + bob, knees, kneel)
    const over = -cos(2 * PI * (cycle - planted / 2)) * going * upright // his weight, from boot to boot
    const slopeAt = (dx, dz) => atan2(level - ground(x + dx * 0.5, z + dz * 0.5), 0.5)
    const slope = slopeAt(sin(yaw), cos(yaw))

    root.position.set(x, level + (s.up ?? 0), z)
    root.rotation.y = yaw
    root.scale.setScalar(s.size ?? 1)
    // Down flat, along the ground.
    const across = slopeAt(cos(yaw), -sin(yaw))
    body.rotation.set(fall * (PI / 2 - 0.06) + slope * down, 0, -across * down, 'ZXY')
    body.position.y = 0.85 * down * (fall > 0 ? front : behind)

    sides.forEach((side, i) => {
      const at = cycle + i / 2, p = at - floor(at)
      if (step && speed > 0.1 && floor(at) > floor(before + i / 2)) step(side, x + sin(yaw) * reach + cos(yaw) * side * 0.09, z + cos(yaw) * reach - sin(yaw) * side * 0.09, yaw)
      const swing = p > planted ? (p - planted) / (1 - planted) : 0
      const ahead = (p < planted ? reach * (1 - 2 * p / planted) : reach * (2 * smoothstep(swing, 0, 1) - 1)) * upright
      const arc = sin(PI * swing) * going * upright
      const rise = clamp(ground(x + sin(yaw) * ahead, z + cos(yaw) * ahead) - level, -0.12, 0.12) * upright
      placeLeg(side, height, ahead, arc * walk.lift * hip + rise, arc * 0.75 * cos(PI * swing) - 0.22 * arc + slope * upright)
      bones['leg' + side].rotation.z = side * 0.03 * going
      if (!kneel) return
      // On both knees, with his shins flat on the ground.
      const fold = max(0.13, acos(min(1, (knees - 0.07) / thigh)))
      const leg = bones['leg' + side], shin = bones['shin' + side], foot = bones['foot' + side]
      leg.rotation.x = lerp(leg.rotation.x, -fold, kneel)
      shin.rotation.x = lerp(shin.rotation.x, lerp(PI / 2 + fold, 0.13, down), kneel)
      foot.rotation.x = lerp(foot.rotation.x, lerp(0.75, 1.1, down), kneel)
      leg.rotation.z = lerp(leg.rotation.z, side * 0.12, kneel)
    })

    // Everything above his legs moves in jumps.
    tick += dt * walk.jumps
    const jump = tick >= 1
    tick -= floor(tick)
    for (const [name, [, rate]] of Object.entries(gestures)) eased[name] = damp(eased[name], s[name] ?? 0, rate, dt)
    if (jump || s.sharp) {
      const beat = sin(time * clown.wave), swing = cos(2 * PI * cycle) * going * lerp(0.2, 0.75, brisk)
      for (const side of sides) {
        const pose = poses.hang(side)
        pose[0] += -side * swing + 0.02 * sin(time * 1.3 + side)
        pose[3] -= 0.12 * going + 0.8 * brisk * going
        for (const [name, [moved]] of Object.entries(gestures)) {
          if (eased[name] < 0.004 || !moved.includes(side)) continue
          poses[name](side, beat, s).forEach((to, i) => { pose[i] += (to - pose[i]) * eased[name] })
        }
        arms[side].aim = pose
      }
      let turn = 0, down = 0
      if (s.look) {
        const dx = s.look.x - x, dz = s.look.z - z
        turn = clamp(wrap(atan2(dx, dz) - yaw), -neck.turn, neck.turn)
        const eyes = shape.eyes + min(0, height - hip)
        down = clamp(-atan2(s.look.y - level - eyes * (s.size ?? 1), hypot(dx, dz)), -neck.up, neck.down)
      }
      const droop = max(s.limp ?? 0, 0)
      face.aim = [lerp(down, 0.62, droop) - hunch * 0.3, turn * (1 - droop), lean.now + 0.3 * droop]
    }
    const ease = 1 - Math.exp(-(s.sharp ? 60 : 30) * dt)
    for (const side of sides) {
      const { aim, now } = arms[side]
      aim.forEach((to, i) => { now[i] += (to - now[i]) * ease })
      const shake = jerk.on && !s.calm && side === jerk.side ? jerk.arm : 0
      bones['arm' + side].rotation.set(now[0] - Math.abs(shake) * 0.35, now[1], now[2] + side * Math.abs(shake) * 0.2)
      bones['fore' + side].rotation.set(now[3] - Math.abs(shake), 0, now[4])
      bones['hand' + side].rotation.set(now[5] + shake, now[6], now[7])
      bones['fingers' + side].rotation.z = -side * now[8]
    }
    const jolt = jerk.on && !s.calm ? 1 : 0
    face.aim.forEach((to, i) => { face.now[i] += (to - face.now[i]) * ease })
    chest.position.set(over * walk.sway * hip, height, 0)
    const sweep = eased.across - eased.wide
    chest.rotation.set(0.05 + 0.5 * hunch + 0.12 * brisk * going + 0.3 * (s.limp ?? 0) * kneel + eased.strike * 0.42 - eased.raise * 0.16 + jolt * jerk.chest[0],
      -0.13 * cos(2 * PI * cycle) * going + 0.7 * sweep, -over * 0.045 + jolt * jerk.chest[1], 'YXZ')
    const [nod, spin, roll] = s.knock ?? still
    head.rotation.set(face.now[0] - chest.rotation.x * 0.8 + jolt * jerk.head[0] + nod, face.now[1] - chest.rotation.y + jolt * jerk.head[1] + spin, face.now[2] - chest.rotation.z + jolt * jerk.head[2] + roll, 'YXZ')
    // The key clicks round, a tooth at a time.
    wound += dt * key.clicks * (s.wound ?? 1)
    const whole = floor(wound)
    bones.key.rotation.z = key.turn * (whole + smoothstep(wound - whole, 0, 0.22))

    shadow.rotation.set(slope, 0, -across, 'ZXY')
    shadow.position.y = 0.02
    shadow.scale.set(wide, 1, wide * (1 + 1.4 * down))
    root.updateMatrixWorld(true)
  }

  return {
    root, bones, shape, paint, update,
    get cycle() { return cycle },
    get twitching() { return jerk.on },
    // Start a jerk now.
    startle() {
      jerk.on = false
      jerk.left = 0
      jerk.more = 2
    },
    // A point in his fist, at the end of his fingers, or on his chin.
    palm: (side, to = new Vector3()) => bones['hand' + side].localToWorld(to.set(-side * 0.03, -0.1, 0.02).multiplyScalar(clown.builds[build].hand)),
    fingertip: (side, to = new Vector3()) => bones['fingers' + side].localToWorld(to.set(0, -0.19, 0).multiplyScalar(clown.builds[build].hand)),
    chin: (to = new Vector3()) => head.localToWorld(to.set(0, shape.eyes - 0.27 * shape.scale - shape.parts.head.pivot.y, 0.09 * shape.scale)),
    eyes: (to = new Vector3()) => head.localToWorld(to.set(0, shape.eyes - shape.parts.head.pivot.y, 0.1)),
    dispose() {
      root.removeFromParent()
      paint.dispose()
      shadow.geometry.dispose()
      shadow.material.dispose()
    },
  }
}
