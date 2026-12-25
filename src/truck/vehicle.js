import { DynamicDrawUsage, Group, InstancedBufferAttribute, InstancedMesh, MathUtils, Matrix4, Mesh, Quaternion, Vector3 } from 'three'
import { build, modelTruck } from './model.js'
import { createGlows, createPaint } from './paint.js'
import { truck } from './settings.js'

const { clamp, damp, lerp } = MathUtils
const { abs, atan, exp, floor, max, min, PI, sin } = Math

// It is modelled once and kept.
let model = null
export const truckModel = () => model
// Free what the graphics card holds of it. It is sent again when needed.
function releaseTruck() {
  for (const part of Object.values(model?.parts ?? {})) part.dispose()
}

const warm = [1, 0.72, 0.36], red = [1, 0.12, 0.07]

// The truck itself: where it stands, how it sways on its springs, its lights,
// its doors and its dents. look supplies optional lighting, and eyes how many
// pairs of them can glow in the dark inside it.
export async function createVehicle({ scene, look, ground = () => 0, eyes = 0, pause = async () => {}, random = Math.random }) {
  model ??= await modelTruck(pause)
  const { ride, doors: hung } = truck, { parts, pivots, lamps, bulbs } = model
  const light = look?.uniforms ?? {}
  const paint = createPaint(light), { uniforms } = paint
  const root = new Group(), body = new Group(), meshes = {}
  root.name = 'truck'
  root.add(body)
  for (const name of ['body', 'doorL', 'doorR', 'key', 'glass']) {
    const mesh = meshes[name] = new Mesh(parts[name], name === 'glass' ? paint.glass : paint.body)
    mesh.name = name
    mesh.position.fromArray(pivots[name])
    body.add(mesh)
  }
  // Two at the front and two at the back, his side first.
  const tires = [3.1, 0].flatMap(z => [-1, 1].map(side => ({ side, z, x: side * build.track, turn: random() * 6, flat: 0, burst: false })))
  const rolls = new InstancedBufferAttribute(new Float32Array(16), 4).setUsage(DynamicDrawUsage)
  parts.wheel.setAttribute('roll', rolls)
  const wheels = new InstancedMesh(parts.wheel, paint.wheels, 4)
  wheels.instanceMatrix.setUsage(DynamicDrawUsage)
  wheels.frustumCulled = false
  root.add(wheels)

  // What glows: its lamps, the bulbs around the sign, and eyes in the dark.
  const front = lamps.map(({ at, facing }, i) => ({ at: at.clone().setZ(at.z + facing * 0.03), size: i < 2 ? 0.62 : 0.36, color: i < 2 ? [1, 0.86, 0.6] : red, on: 0 }))
  const dots = bulbs.map(({ at }) => ({ at, size: 0.17, color: warm, on: 0 }))
  const stares = Array.from({ length: eyes * 2 }, () => ({ at: new Vector3(0, 1, 0), size: 0.075, color: [1, 0.8, 0.42], on: 0 }))
  const glows = createGlows([...front, ...dots, ...stares])
  body.add(glows.mesh)

  const sway = { roll: 0, pitch: 0, lift: 0 }, speeds = { roll: 0, pitch: 0, lift: 0 }
  const lights = { power: 1, brake: 0, chase: 1, broken: lamps.map(() => false), out: bulbs.map(() => false), dark: bulbs.map(() => 0) }
  const door = { goal: 0, open: [0, 0], speed: [0, 0] }
  let next = 0, time = 0, bump = 0
  const matrix = new Matrix4(), spin = new Quaternion(), up = new Vector3(0, 1, 0), place = new Vector3(), whole = new Vector3(1, 1, 1)
  const { guest, guestLow, guestHigh, eyes: beams, warm: glow, tail } = light
  const projects = guest && guestLow && guestHigh && beams && glow && tail

  function springs(dt, { speed, push, bend }) {
    // Where it would come to rest: over to the outside of a corner, nose down
    // when it brakes, and down on its flat tires.
    const down = tires.map(({ flat }) => flat * ride.sinks), across = (down[0] + down[2] - down[1] - down[3]) / 2, rear = (down[2] + down[3]) / 2
    const rest = {
      roll: speed * speed * bend * ride.lean + across / (2 * build.track),
      pitch: -push * ride.dip + ((down[0] + down[1]) / 2 - rear) / build.axles[1],
      lift: -rear,
    }
    for (const way of Object.keys(sway)) {
      speeds[way] += ((rest[way] - sway[way]) * ride.stiff - speeds[way] * ride.damp) * dt
      sway[way] += speeds[way] * dt
    }
  }
  function swing(dt) {
    for (const i of [0, 1]) {
      // They bounce back a little when they are all the way open, and one is
      // always slower than the other.
      const goal = door.goal * hung.open * (i ? 0.93 : 1)
      door.speed[i] += ((goal - door.open[i]) * hung.stiff * (i ? 0.8 : 1) - door.speed[i] * hung.damp) * dt
      door.open[i] += door.speed[i] * dt
      if (door.open[i] < 0) {
        door.open[i] = 0
        door.speed[i] = abs(door.speed[i]) * 0.2
      }
    }
    meshes.doorL.rotation.y = -door.open[0]
    meshes.doorR.rotation.y = door.open[1]
  }
  function shine(dt) {
    const { power } = lights, dark = uniforms.dusk.value
    lamps.forEach((_, i) => {
      const flicker = 0.93 + 0.07 * sin(time * 31 + i) * sin(time * 13.7)
      const on = lights.broken[i] ? -1 : i < 2 ? power * flicker : max(0.4 * power, lights.brake)
      uniforms.lamp.value[i] = on
      front[i].on = max(0, on) * lerp(i < 2 ? 0.3 : 0.35, 1, dark)
    })
    bulbs.forEach((_, i) => {
      // One in three is bright, and they run around the board.
      const step = time * 5 * lights.chase - i, bright = lights.out[i] ? -1 : max(0, power - lights.dark[i]) * ((floor(step) % 3 + 3) % 3 === 0 ? 1 : 0.42)
      uniforms.bulbs.value[i] = bright
      dots[i].on = max(0, bright) * lerp(0.12, 0.85, dark)
    })
    glows.update()
    if (dt > 0) for (const kick of uniforms.kicks.value) kick.y *= exp(-3 * dt / truck.dents.cools)
    // What the ground gets of it.
    if (!projects) return
    for (const i of [0, 1]) beams.value[i].set(lamps[i].at.x, lamps[i].at.y, lamps[i].at.z, max(0, uniforms.lamp.value[i]) * 3.6)
    glow.value.set(-1.7, 2.5, 1.1, 1.25 * uniforms.bulbs.value.reduce((sum, on) => sum + max(0, on), 0) / bulbs.length)
    tail.value.set(0, 0.95, -1.5, 0.55 * (max(0, uniforms.lamp.value[2]) + max(0, uniforms.lamp.value[3])))
    guest.value.copy(root.matrixWorld).invert()
  }

  return {
    root, body, meshes, uniforms, lamps, bulbs, tires, lights, stares, sway, door,
    get wheels() { return wheels },
    show(on) {
      if (on) scene.add(root)
      else root.removeFromParent()
      if (!projects) return
      guestLow.value.fromArray(build.solid[0]).multiplyScalar(on ? 1 : 0)
      guestHigh.value.fromArray(build.solid[1]).multiplyScalar(on ? 1 : 0)
    },
    // A push to its springs.
    kick(roll = 0, pitch = 0, lift = 0) {
      for (const [way, push] of Object.entries({ roll, pitch, lift })) speeds[way] = clamp(speeds[way] + push, -ride.most[way], ride.most[way])
    },
    // at is on the truck with its doors shut. hole is the share of the dent
    // that goes right through, and hot how much that glows.
    dent(at, { r, hole = 0, hot = 0 }) {
      uniforms.dents.value[next].set(at.x, at.y, at.z, r)
      uniforms.kicks.value[next].set(hole, hot, 0, 0)
      uniforms.dentCount.value = max(uniforms.dentCount.value, next + 1)
      next = (next + 1) % truck.dents.most
    },
    // spot is where it stands on the ground: x, z, yaw, and how much its way
    // bends there. speed is below zero backwards, push how fast that changes,
    // and shakes is how much the engine rattles it. thump(tire) is called each
    // time a flat one comes around.
    update(dt, { x, z, yaw, bend = 0 }, { speed = 0, push = 0, shakes = 0, turning = 0, thump = null }) {
      time += dt
      if (dt > 0) {
        springs(min(dt, 0.033), { speed, push, bend })
        swing(min(dt, 0.033))
        bump -= abs(speed) * dt
        if (bump < 0) {
          bump = 1.5 + 5 * random()
          speeds.lift -= ride.bumps * random() * min(1, abs(speed) / 6)
          speeds.roll += (random() - 0.5) * 0.12 * min(1, abs(speed) / 6)
        }
      }
      root.position.set(x, ground(x, z), z)
      root.rotation.y = yaw
      body.position.y = sway.lift + shakes * 0.0022 * sin(time * 61)
      body.rotation.set(sway.pitch, 0, sway.roll + shakes * 0.0016 * sin(time * 47))
      meshes.key.rotation.y += turning * dt
      const steer = atan(build.axles[1] * bend)
      tires.forEach((tire, i) => {
        const before = floor(tire.turn / (2 * PI))
        tire.turn += speed * dt / build.tire
        tire.flat = damp(tire.flat, tire.burst ? 1 : 0, 6, dt)
        if (tire.burst && floor(tire.turn / (2 * PI)) !== before) {
          speeds.lift -= 0.22
          speeds.roll += tire.side * 0.16
          thump?.(tire)
        }
        // A wheel on the left is the same one turned round.
        const facing = (i < 2 ? steer : 0) + (tire.side > 0 ? PI : 0)
        wheels.setMatrixAt(i, matrix.compose(place.set(tire.x, build.tire - 0.115 * tire.flat, tire.z), spin.setFromAxisAngle(up, facing), whole))
        rolls.setXYZW(i, -tire.side * tire.turn, tire.flat, 0, 0)
      })
      wheels.instanceMatrix.needsUpdate = rolls.needsUpdate = true
      root.updateMatrixWorld(true)
      shine(dt)
    },
    // A point in the world as one on the truck, and back.
    local: (p, to = new Vector3()) => body.worldToLocal(to.copy(p)),
    world: (p, to = new Vector3()) => body.localToWorld(to.copy(p)),
    dispose() {
      root.removeFromParent()
      if (projects) {
        guestLow.value.set(0, 0, 0)
        guestHigh.value.set(0, 0, 0)
      }
      wheels.dispose()
      glows.dispose()
      paint.dispose()
      releaseTruck()
    },
  }
}
