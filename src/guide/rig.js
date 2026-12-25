import {
  BufferGeometry, CanvasTexture, CircleGeometry, Float32BufferAttribute, Group, MathUtils, Mesh, MeshBasicMaterial,
  Quaternion, SRGBColorSpace, Vector3,
} from 'three'
import { guide } from './settings.js'

const { clamp, damp, lerp, smootherstep, smoothstep } = MathUtils
const up = new Vector3(0, 1, 0)
const wrap = angle => Math.atan2(Math.sin(angle), Math.cos(angle))

// The character on its own knows faces, idling and a few steps. The rig moves
// it from the outside, without changing its files: it walks with its boots
// planted, looks around, waves, falls over and moves its mouth.
export async function loadGuide(settings = guide) {
  const create = await settings.model()
  return createRig(create(), settings)
}

// The parts to move. A character can hand them over itself. Pip's have no
// names, so hers are found by where they sit in the model.
function findParts(model) {
  const groups = node => node?.children.filter(child => child.isGroup) ?? []
  const [body, ...hips] = groups(groups(model)[0])
  const inner = groups(body)
  if (inner.length !== 7 || hips.length !== 2) return {}
  const [head, , , rightArm, rightHand, leftArm, leftHand] = inner
  const [leftTail, , , rightTail] = groups(head)
  return {
    body, head, tails: [leftTail, rightTail],
    // Side -1 is her right.
    arms: [[rightArm, rightHand, -1], [leftArm, leftHand, 1]].map(([upper, fore, side]) => ({ upper, fore, side })),
    legs: hips.map(hip => ({ hip, knee: groups(hip)[0], foot: groups(groups(hip)[0])[0] })),
    // Where the upper arm joins the body, and how long it is.
    shoulder: { x: 77, y: 370, length: 103 },
  }
}

// A patch of skin over the painted mouth, with a mouth of its own that can
// open and close. It takes its shape and colour from the face underneath.
function createMouth(head, { y, width, height }) {
  const face = head?.children.find(part => part.isMesh && part.material.map?.image?.getContext)
  if (!face) return null
  const { position, normal, color, uv } = face.geometry.attributes
  const corner = [], normals = [], colors = [], uvs = []
  const near = i => position.getZ(i) > 0 && Math.abs(position.getX(i)) < width / 2 && Math.abs(position.getY(i) - y) < height / 2
  const { array } = face.geometry.index
  for (let i = 0; i < array.length; i += 3) {
    const triangle = [array[i], array[i + 1], array[i + 2]]
    if (!triangle.some(near)) continue
    for (const j of triangle) {
      // Lifted off the skin by a hair, so the two never flicker.
      corner.push(position.getX(j) + normal.getX(j) * 0.35, position.getY(j) + normal.getY(j) * 0.35, position.getZ(j) + normal.getZ(j) * 0.35)
      normals.push(normal.getX(j), normal.getY(j), normal.getZ(j))
      colors.push(color.getX(j), color.getY(j), color.getZ(j))
      uvs.push(position.getX(j) / width + 0.5, (position.getY(j) - y) / height + 0.5)
    }
  }
  const geometry = new BufferGeometry()
  for (const [name, values, size] of [['position', corner, 3], ['normal', normals, 3], ['color', colors, 3], ['uv', uvs, 2]]) {
    geometry.setAttribute(name, new Float32BufferAttribute(values, size))
  }

  const scale = 4.2 // pixels per unit of the model
  const w = Math.round(width * scale), h = Math.round(height * scale)
  const sheet = () => Object.assign(document.createElement('canvas'), { width: w, height: h })
  const canvas = sheet(), skin = sheet()
  const ctx = canvas.getContext('2d'), base = skin.getContext('2d')
  // The face is painted flat, from the front. Match the skin on both sides
  // of the mouth, row by row.
  const source = face.material.map.image
  const farthest = read => Array.from({ length: position.count }, (_, i) => i).reduce((a, b) => (Math.abs(read(b)) > Math.abs(read(a)) ? b : a))
  const [i, j] = [farthest(k => position.getX(k)), farthest(k => position.getY(k))]
  const px = x => Math.round((0.5 + x * (uv.getX(i) - 0.5) / position.getX(i)) * source.width)
  const py = v => Math.round((0.5 - v * (uv.getY(j) - 0.5) / position.getY(j)) * source.height)
  const left = px(-width / 2), top = py(y + height / 2)
  const sample = source.getContext('2d').getImageData(left, top, px(width / 2) - left, py(y - height / 2) - top)
  for (let row = 0; row < h; row++) {
    const line = Math.min(sample.height - 1, Math.floor(row / h * sample.height)) * sample.width * 4
    const mix = [0, 1, 2].map(c => (sample.data[line + 4 + c] + sample.data[line + (sample.width - 2) * 4 + c]) / 2)
    base.fillStyle = `rgb(${mix.map(Math.round).join()})`
    base.fillRect(0, row, w, 1)
  }
  // Fade the patch out before its edge.
  base.globalCompositeOperation = 'destination-in'
  base.filter = 'blur(5px)'
  base.fillRect(10, 10, w - 20, h - 20)

  const map = new CanvasTexture(canvas)
  map.colorSpace = SRGBColorSpace
  const material = face.material.clone()
  Object.assign(material, { map, transparent: true, depthWrite: false })
  const patch = new Mesh(geometry, material)
  patch.name = 'mouth'
  patch.visible = false
  patch.renderOrder = 1
  head.add(patch)

  // open and wide run from 0 to 1. bend curves a shut mouth: 1 smiles, -1 frowns.
  let last
  function show(open, wide, bend) {
    const level = Math.round(open * 9) / 9, spread = Math.round(wide * 4) / 4
    const key = `${level} ${spread} ${bend}`
    patch.visible = true
    if (key === last) return
    last = key
    ctx.setTransform(1, 0, 0, 1, 0, 0)
    ctx.clearRect(0, 0, w, h)
    ctx.drawImage(skin, 0, 0)
    ctx.setTransform(scale, 0, 0, scale, w / 2, h / 2)
    ctx.lineCap = ctx.lineJoin = 'round'
    if (level < 0.12) {
      ctx.beginPath()
      ctx.moveTo(-9, -bend * 2)
      ctx.quadraticCurveTo(0, bend * 5, 9, -bend * 2)
      ctx.lineWidth = 2.15
      ctx.strokeStyle = '#87454b'
      ctx.stroke()
    } else {
      const a = lerp(6, 14, spread) * lerp(0.86, 1, level), b = lerp(3, 17, level)
      const lift = b * lerp(0.95, 0.4, spread)
      const shape = new Path2D(`M${-a} 0 C${-a} ${-lift} ${a} ${-lift} ${a} 0 C${a} ${b * 1.1} ${-a} ${b * 1.1} ${-a} 0Z`)
      const g = ctx.createLinearGradient(0, -lift, 0, b)
      for (const [stop, tone] of [[0, '#702e40'], [0.5, '#d96c65'], [1, '#f98774']]) g.addColorStop(stop, tone)
      ctx.fillStyle = g
      ctx.fill(shape)
      ctx.save()
      ctx.clip(shape)
      ctx.beginPath()
      ctx.ellipse(0, b * 0.78, a * 0.8, b * 0.42, 0, 0, Math.PI * 2)
      ctx.fillStyle = '#ff9585'
      ctx.fill()
      ctx.restore()
      ctx.lineWidth = 1.65
      ctx.strokeStyle = '#7e3841'
      ctx.stroke(shape)
    }
    map.needsUpdate = true
  }
  return { show, hide() { patch.visible = false } }
}

// A soft shadow on the ground, laid along the slope.
export function createShadow() {
  const disc = new CircleGeometry(1, 28).rotateX(-Math.PI / 2)
  const colors = []
  for (let i = 0; i < disc.attributes.position.count; i++) colors.push(1, 1, 1, i ? 0 : 1)
  disc.setAttribute('color', new Float32BufferAttribute(colors, 4))
  return new Mesh(disc, new MeshBasicMaterial({ color: 0x13091f, vertexColors: true, opacity: 0.7, transparent: true, depthWrite: false }))
}

export function createRig(character, settings = guide) {
  const { model, pose } = character
  const parts = character.parts ?? findParts(model)
  const { animations, faces, size } = settings
  // What the tour would like to move but this character doesn't have.
  const missing = ['body', 'head', 'tails', 'arms', 'legs'].filter(name => !parts[name])

  const root = new Group()
  root.name = 'guide'
  const tilt = new Group() // leaning and falling turn her about her boots
  tilt.add(model)
  const shadow = createShadow()
  root.add(tilt, shadow)

  // Her paint is shared with furniture in the room. Give her copies, kept
  // out of the room's film look like the rest of the map she stands in.
  const paints = new Map()
  model.traverse(node => {
    if (!node.isMesh) return
    if (!paints.has(node.material)) paints.set(node.material, Object.assign(node.material.clone(), { toneMapped: false }))
    node.material = paints.get(node.material)
  })
  const mouth = createMouth(parts.head, settings.mouth)
  // Her colours can fade, from 0 to 1, and a shadow can fall over her.
  const fade = { value: 0 }, shade = { value: 0 }
  const dimmed = new Set()
  model.traverse(({ isMesh, material }) => {
    if (!isMesh || dimmed.has(material)) return
    dimmed.add(material)
    material.onBeforeCompile = shader => {
      Object.assign(shader.uniforms, { fade, shade })
      shader.fragmentShader = shader.fragmentShader
        .replace('#include <common>', '#include <common>\nuniform float fade, shade;')
        .replace('#include <dithering_fragment>', `#include <dithering_fragment>
          gl_FragColor.rgb = mix(gl_FragColor.rgb,vec3(dot(gl_FragColor.rgb,vec3(.3,.59,.11)))*vec3(.6,.64,.72),fade);
          gl_FragColor.rgb *= mix(vec3(1.),vec3(.17,.18,.27),shade);`)
    }
    material.customProgramCacheKey = () => 'guide'
  })

  const unit = model.children[0]?.scale.x ?? 1 // metres per unit of the model
  const legs = parts.legs?.map(leg => ({
    ...leg, height: leg.hip.position.y, link: -leg.knee.position.y,
    ankle: leg.hip.position.y + leg.knee.position.y + leg.foot.position.y,
  }))
  const eyes = parts.head ? (parts.head.position.y * unit) : size * 0.75
  let time = Math.random() * 10
  let cycle = 0
  let mood = 'happy', before = 'happy', blend = 1
  let headYaw = 0, headPitch = 0
  let talk = 0, going = 0
  // How far into each gesture she is, from 0 to 1. Each eases at its own speed.
  const gestures = { wave: 9, present: 8, reach: 7, offer: 7, shove: 16, limp: 5, cling: 6, nod: 1.6, curl: 6, swing: 5 }
  const eased = Object.fromEntries(Object.keys(gestures).map(name => [name, 0]))
  const swing = { x: 0, z: 0, vx: 0, vz: 0, yaw: 0, tilt: 0 }

  function cadence(speed) {
    const table = animations.steps
    if (speed <= table[0][0]) return table[0][1]
    for (let i = 1; i < table.length; i++) {
      const [a, slow] = table[i - 1], [b, fast] = table[i]
      if (speed <= b) return lerp(slow, fast, (speed - a) / (b - a))
    }
    return table.at(-1)[1]
  }

  // Two equal links from the hip to an ankle z ahead and lift off the floor.
  function placeLeg({ hip, knee, foot, height, link, ankle }, drop, z, lift, pitch) {
    hip.position.y = height + drop
    const down = hip.position.y - ankle - lift
    const bend = Math.acos(Math.min(1, Math.hypot(down, z) / (2 * link)))
    hip.rotation.x = -Math.atan2(z, down) - bend
    knee.rotation.x = 2 * bend
    foot.rotation.x = pitch - hip.rotation.x - knee.rotation.x
  }

  const elbow = new Vector3(), socket = new Vector3(), along = new Vector3(), turn = new Quaternion()
  // Something in her hands goes in here, in metres.
  const palms = new Group()
  palms.scale.setScalar(1 / unit)
  parts.body?.add(palms)
  const handOf = ({ fore }, to) => to.set(0, 118, 0).applyQuaternion(fore.quaternion).add(fore.position)
  // Ease an arm from the model's own pose to one with the upper arm and the
  // forearm along these directions.
  function placeArm({ upper, fore, side }, reach, point, weight) {
    if (weight < 0.001) return
    const { x, y, length } = parts.shoulder
    socket.set(side * x, y, 0)
    elbow.set(...reach).normalize().multiplyScalar(length).add(socket)
    fore.position.lerp(elbow, weight)
    fore.quaternion.slerp(turn.setFromUnitVectors(up, along.set(...point).normalize()), weight)
    upper.position.copy(fore.position)
    upper.quaternion.setFromUnitVectors(up, along.subVectors(socket, fore.position).normalize())
  }

  const { fall, lie, rise, dust, hop } = animations.trip
  const tripLength = fall + lie + rise + dust
  // The fall, t seconds in: how far over she is (0-1), a hop back up, and a shake.
  function tripAt(t) {
    if (t < fall) return { over: (t / fall) ** 2, up: 0, shake: 0 }
    t -= fall
    if (t < lie) return { over: 1 - 0.06 * Math.abs(Math.sin(15 * t)) * Math.exp(-7 * t), up: 0, shake: 0 }
    t -= lie
    if (t < rise) return { over: 1 - smootherstep(t / rise, 0, 0.8), up: 4 * hop * (t / rise) * (1 - t / rise), shake: 0 }
    t -= rise
    return { over: 0, up: 0, shake: Math.sin(t * 34) * 0.16 * (1 - smoothstep(t, 0, dust * 0.7)) }
  }

  // Draw her for this frame. s is where she is and what she is doing:
  // x, z, yaw and speed; mood; look, a point in the world; and, from 0 to 1,
  // the gestures above, lean, open and wide. trip is seconds since she
  // stumbled, hop a height, and talking keeps her mouth ready between words.
  // base is how high her boots are, sit bends her onto a seat and lie puts
  // her on her back, recline radians up from flat. rest sits her on the ground. toss is a throw, 0 to 1.
  function update(dt, s, ground = () => 0) {
    time += dt
    if (s.mood !== mood) {
      before = mood
      mood = s.mood
      blend = 0
    }
    blend = Math.min(1, blend + dt / animations.face)
    const floor = ground(s.x, s.z)
    const speed = s.speed ?? 0
    going = damp(going, smoothstep(speed, 0.08, 0.7), 14, dt)
    cycle = (cycle + cadence(speed) * dt / 2) % 1
    for (const [name, rate] of Object.entries(gestures)) eased[name] = damp(eased[name], s[name] ?? 0, rate, dt)
    const { wave, present, reach, offer, shove, limp, cling, nod, curl, swing: dangling } = eased
    const trip = s.trip == null ? null : tripAt(s.trip)
    const over = trip?.over ?? 0
    const { base = 0, sit = 0, lie = 0, recline = 0.14 } = s
    const rest = smootherstep(s.rest ?? 0, 0, 1)
    const grounded = 1 - smoothstep(base, 0.02, 0.3)
    const slope = Math.atan2(floor - ground(s.x + Math.sin(s.yaw) * 0.8, s.z + Math.cos(s.yaw) * 0.8), 0.8) * grounded
    const behind = lie && grounded ? Math.atan2(ground(s.x - Math.sin(s.yaw) * 0.8, s.z - Math.cos(s.yaw) * 0.8) - floor, 0.8) * grounded : 0

    root.position.set(s.x, floor + base, s.z)
    root.rotation.y = s.yaw + (trip?.shake ?? 0)
    // Face down with her boots still on the ground, along the slope. On her
    // back she goes the other way, with her head a little higher.
    tilt.rotation.set(over * (Math.PI / 2 - 0.2 + slope) - lie * (Math.PI / 2 - recline - behind) + 0.3 * shove + slope * rest, 0, s.lean ?? 0)
    tilt.position.y = (s.hop ?? 0) + (trip?.up ?? 0) + 0.05 * lie - animations.ground * rest
    const across = Math.atan2(ground(s.x + Math.cos(s.yaw) * 0.3, s.z - Math.sin(s.yaw) * 0.3) - floor, 0.3)
    shadow.rotation.set(lie ? -behind : slope, 0, across, 'ZXY')
    const lying = (over - lie) * size * 0.36
    shadow.scale.set(0.27, 1, 0.27 + Math.abs(lying))
    shadow.position.set(0, 0.02 - base - lying * Math.sin(lie ? -behind : slope), lying)
    shadow.material.opacity = 0.7 / (1 + 6 * (tilt.position.y - 0.05 * lie + animations.ground * rest + base))
    shadow.visible = base < 0.75

    // The model's own pose: face, head, hands and swinging arms. Its walk is
    // only sampled in the middle, where it repeats.
    pose({ time, face: faces[mood], from: faces[before], blend, step: 2 + 2 * cycle, walking: going })

    const { body, head, tails, arms } = parts
    let drop = 0
    if (legs) {
      const steps = cadence(speed)
      // Less of each stride is on the ground the faster she goes.
      const planted = lerp(0.64, 0.36, smoothstep(speed, 0.5, 2.4))
      const reach = speed * planted / steps / unit
      const long = 2 * legs[0].link
      const bob = animations.bounce / unit * lerp(0.4, -1, smoothstep(speed, 0.6, 2)) * going
      drop = Math.min(0, Math.sqrt(Math.max(0, long * long - reach * reach)) - long - Math.abs(bob))
        + bob * Math.cos(4 * Math.PI * (cycle - 0.25))
      const slack = 1 - Math.max(over, lie, sit, rest)
      legs.forEach((leg, i) => {
        // Each boot swings around the middle of its half of the stride.
        const p = (cycle - (i ? 0.75 : 0.25) - (1 - planted) / 2 + 2) % 1
        const swinging = p > planted ? (p - planted) / (1 - planted) : 0
        const z = (p < planted ? reach * (1 - 2 * p / planted) : reach * (2 * smoothstep(swinging, 0, 1) - 1)) * slack
        const arc = Math.sin(swinging * Math.PI)
        const step = ground(s.x + (Math.sin(s.yaw) * z + Math.cos(s.yaw) * leg.hip.position.x) * unit,
          s.z + (Math.cos(s.yaw) * z - Math.sin(s.yaw) * leg.hip.position.x) * unit) - floor
        const lift = (arc * animations.lift * going + clamp(step, -0.06, 0.06)) / unit * slack
        placeLeg(leg, drop * slack, z, lift, (0.55 * arc * Math.cos(swinging * Math.PI) * going + slope) * slack + over * 1.15)
        // Over the edge of a seat, swinging; over his arm; or loose on the ground.
        const dangle = 0.2 * Math.sin(time * 2.1 + i * 2.4) * (1 - nod)
        leg.hip.rotation.x += sit * (-1.5 - leg.hip.rotation.x) - lie * lerp(i ? 0.42 : 0.1, 1.15 + 0.1 * i, curl)
        leg.knee.rotation.x += sit * (1.32 + dangle - leg.knee.rotation.x) + lie * lerp(i ? 0.8 : 0.16, 1.5 + 0.12 * i, curl)
        leg.foot.rotation.x += sit * (0.12 - leg.foot.rotation.x) + lie * 0.3
        // Sitting on the ground, legs out in front and her boots tapping.
        leg.hip.rotation.x += rest * (-1.5 - leg.hip.rotation.x)
        leg.knee.rotation.x += rest * (0.12 - leg.knee.rotation.x)
        leg.foot.rotation.x += rest * (0.1 + 0.12 * Math.sin(time * 3 + i * 2.4) - leg.foot.rotation.x)
        leg.hip.rotation.z = lie * (1 - curl) * (i ? -0.1 : 0.16)
      })
    }
    if (body) {
      body.position.y += drop * (1 - Math.max(over, lie, sit, rest))
      body.rotation.x = 0.1 * smoothstep(speed, 0.8, 3) + 0.03 * talk + nod * (0.1 + 0.018 * Math.sin(time * 1.5)) - 0.12 * sit * (1 - nod)
      body.rotation.y += (s.toss == null ? 0 : 0.9 * Math.sin((s.toss - 0.35) * Math.PI)) - 0.1 * lie
      body.rotation.z = -0.16 * nod * (s.side ?? 1)
    }

    // Look: towards the point if there is one, as far as her neck goes.
    const limit = animations.look
    let toYaw = 0, toPitch = 0
    if (s.turn) [toYaw, toPitch] = s.turn // where a scene has put her head
    else if (s.look && !over && !lie) {
      const dx = s.look.x - s.x, dz = s.look.z - s.z
      toYaw = wrap(Math.atan2(dx, dz) - s.yaw)
      toYaw = Math.abs(toYaw) > 2.4 ? 0 : clamp(toYaw, -limit.turn, limit.turn)
      toPitch = clamp(-Math.atan2(s.look.y - floor - eyes, Math.hypot(dx, dz)), -limit.up, limit.down)
    }
    headYaw = damp(headYaw, toYaw, limit.speed, dt)
    headPitch = damp(headPitch, toPitch, limit.speed, dt)
    talk = damp(talk, s.open ?? 0, 18, dt)
    if (head) {
      const was = { x: head.rotation.x, y: head.rotation.y, z: head.rotation.z }
      const share = s.look ? 0.45 : 1 // how much of the mood's own turn to keep
      const loose = 1 - Math.max(nod, limp) // asleep or worse, her mood no longer moves it
      head.rotation.set((was.x * share - 0.07 * talk) * loose + headPitch - 0.35 * over + 0.34 * nod + 0.05 * limp,
        was.y * share * loose + headYaw, was.z * loose - 0.3 * nod * (s.side ?? 1) + 0.1 * limp, 'YXZ')
      // Hair hangs from her head and swings after her.
      const spin = wrap(s.yaw - swing.yaw) / (dt || 1)
      const pitching = (tilt.rotation.x - swing.tilt) / (dt || 1)
      swing.yaw = s.yaw
      swing.tilt = tilt.rotation.x
      const { stiffness, damping } = animations.hair
      swing.vx += (-stiffness * swing.x - damping * swing.vx - clamp(pitching, -8, 8) * 5) * dt
      swing.vz += (-stiffness * swing.z - damping * swing.vz + clamp(spin, -8, 8) * 3) * dt
      swing.x = clamp(swing.x + swing.vx * dt, -0.7, 0.7)
      swing.z = clamp(swing.z + swing.vz * dt, -0.6, 0.6)
      tails?.forEach(tail => {
        tail.rotation.x += (was.x - head.rotation.x) * 0.9 + swing.x - 0.3 * over + lie * lerp(0.12, 0.75, curl)
        tail.rotation.y += (was.y - head.rotation.y) * 0.48
        tail.rotation.z += swing.z + (tail === tails[0] ? -1 : 1) * 0.5 * limp
      })
    }

    if (arms && parts.shoulder) {
      const [right, left] = arms
      const flap = animations.wave.swing * Math.sin(time * animations.wave.speed)
      placeArm(right, [-0.8, 0.18, 0.62], [-0.32 + flap, 1, 0.12], wave)
      for (const arm of [right, left]) {
        const { side } = arm
        // Both arms back and forth, like someone with nothing to do.
        placeArm(arm, [side * 0.34, -0.9, 0.6 * Math.sin(time * 3.6)], [side * 0.1, -1, 0.25 + 0.8 * Math.sin(time * 3.6 - 0.4)], dangling)
        placeArm(arm, [side * 0.42, -0.55, 0.05], [side * 0.05, 0.12, 0.9], Math.max(sit, rest) * (1 - present) * (side < 0 ? 1 - wave : 1) * 0.9)
        placeArm(arm, [side * 0.95, -0.1, 0.42], [side * 0.8, 0.72, 0.42], present)
        placeArm(arm, [side * 0.42, 0.62, 0.62], [side * 0.05, 1, 0.42], reach)
        placeArm(arm, [side * 0.52, -0.66, 0.56], [-side * 0.52, 0.34, 0.86], offer)
        placeArm(arm, [side * 0.26, -0.1, 1], [side * 0.06, 0.16, 1], shove)
        // Loose at her sides, or around his neck with the near one.
        placeArm(arm, [side * 0.86, -0.5, -0.1], [side * (side < 0 ? 0.5 : 0.95), side < 0 ? -0.75 : 0.1, 0.12], limp)
        placeArm(arm, side === (s.side ?? 1) ? [side * 0.5, 0.5, 0.7] : [side * 0.45, -0.55, 0.65], side === (s.side ?? 1) ? [side * 0.35, 0.75, 0.55] : [-side * 0.6, 0.1, 0.7], cling)
        placeArm(arm, [side * 0.45, 0.8, 0.4], [side * 0.12, 1, 0.2], smoothstep(over, 0.05, 0.6))
      }
      // A throw: the arm goes back low, then round to the front.
      if (s.toss != null) {
        const t = smootherstep(s.toss, 0.3, 0.75), weight = smoothstep(s.toss, 0, 0.16) * (1 - smoothstep(s.toss, 0.82, 1))
        placeArm(right, [lerp(-0.95, 0.1, t), -0.34, lerp(-0.6, 0.95, t)], [lerp(-0.8, 0.4, t), lerp(-0.12, 0.1, t), lerp(-0.75, 0.9, t)], weight)
      }
      // What she holds sits between her hands.
      palms.position.copy(handOf(right, elbow)).add(handOf(left, socket)).multiplyScalar(0.5)
    }

    if (mouth) {
      const bend = { happy: 1, laugh: 1, calm: 0.7, shy: 0.35, sleepy: 0.1, wow: 0.2, scared: -0.6, hurt: -0.8 }[mood] ?? 0.5
      if (s.talking) mouth.show(s.open ?? 0, s.wide ?? 0.5, bend)
      else mouth.hide()
    }
    root.updateMatrixWorld(true)
  }

  return { root, model, parts, palms, paints: [...paints.values()], missing, update, tripLength, eyes, fade, shade }
}
