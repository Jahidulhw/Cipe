import { Color, MathUtils, Matrix4, Vector3 } from 'three'
import { rayBox, strikeTruck } from './hull.js'
import { rayMonsters } from '../world/combat.js'
import { build } from './model.js'
import { truck } from './settings.js'
import { truckModel } from './vehicle.js'

const { clamp, lerp, smoothstep } = MathUtils
const { abs, max, min, sin, cos } = Math

// What shots and fists do to the truck. The clown in it only gets his
// head knocked about. say puts a line on the screen, and mocks(side) is called
// when he has been hit.
export function createDamage({ vehicle, driver, bits, speaker, getCrew, say = () => {}, mocks = () => {}, random = Math.random }) {
  const { hits, dents, smoke } = truck, { lights, tires, door } = vehicle, model = truckModel()
  const state = { open: door.open, tires, broken: lights.broken, out: lights.out }
  const inverse = new Matrix4(), from = new Vector3(), way = new Vector3(), back = new Vector3(), spot = new Vector3(), drift = new Vector3()
  const white = new Color('#e9ecef'), grey = new Color('#77736f'), black = new Color('#1b1a1c'), tone = new Color()
  for (const tire of tires) tire.health = hits.tire.health
  let last = null, wear = 0, told = false, voices = 0, steam = 0, pipe = 0, hurt = 0, spun = 0
  const between = ([least, most]) => lerp(least, most, random())
  const { wide, low, high, z } = build.doors
  const opening = [[-wide, low, z], [wide, high, z]]
  const frame = new Vector3(), impact = new Vector3()

  // Only a few at the same moment, or a shotgun is one big noise.
  function sound(name, at, options = {}) {
    if (voices >= 3) return
    voices++
    speaker.play(name, { at: { x: at.x, y: at.y, z: at.z }, plain: true, speed: 0.9 + 0.22 * random(), ...options })
  }
  const metal = (at, blunt, volume = 1) => {
    sound(blunt ? 'punch' : 'clang', at, { volume })
    if (blunt) return
    bits.sparks(at, back, { count: 7 + 6 * random(), speed: 5.5, wide: 0.6 })
    if (random() < 0.4) bits.bits(at, back, { count: 3, speed: 2.4, size: [0.01, 0.028], tone: 0xd9d3c3, flat: 0.15 })
  }
  const dent = (at, blunt) => vehicle.dent(at, blunt ? { r: between(dents.blunt) } : { r: between(dents.shot), hole: between(dents.hole), hot: 1 })

  // What each part does when it is hit, and how much that hurts the truck.
  const parts = {
    shell({ at }, point, blunt) {
      dent(at, blunt)
      metal(point, blunt)
    },
    door({ at, i }, point, blunt) {
      dent(at, blunt)
      metal(point, blunt)
      door.speed[i] += (door.goal ? 1 : 0) * 2 * (way.z < 0 ? 1 : -1)
    },
    glass({ at }, point) {
      vehicle.dent(at, { r: 0.1, hole: 0.2 })
      sound('smash', point, { volume: 0.6, speed: 1.2 + 0.2 * random() })
      bits.bits(point, back, { count: 8, speed: 2.6 })
    },
    cloth({ at }, point, blunt) {
      if (!blunt) vehicle.dent(at, { r: 0.12, hole: 0.24 })
      sound('flap', point, { volume: 0.6, speed: 1.4 })
    },
    icing({ at, i }, point, blunt) {
      if (!i && at.y < 2.72) vehicle.dent(at, { r: between(dents.shot), hole: blunt ? 0 : 0.2 })
      sound('splat', point)
      bits.bits(point, back, { count: 9, speed: 2.8, size: [0.014, 0.045], tone: i ? 0xb07c3c : 0xd99a96, flat: 0.7, lift: 2 })
    },
    key(_, point, blunt) {
      metal(point, blunt, 0.8)
      sound('ratchet', point, { volume: 0.5, speed: 1.9 })
      spun = 1.2
    },
    nose({ at }, point) {
      vehicle.dent(at, { r: 0.12 })
      sound('horn', point, { speed: 0.92 + 0.2 * random() })
      lights.chase = 3
    },
    lamp({ i }, point) {
      lights.broken[i] = true
      sound('smash', point)
      bits.bits(point, back, { count: 18, speed: 3.4, wide: 0.6, size: [0.01, 0.038], tone: i < 2 ? 0xe8eee8 : 0xa81c18 })
      bits.sparks(point, back, { count: 14, speed: 4, wide: 0.8, life: 0.45 })
      return 16
    },
    bulb({ i }, point) {
      lights.out[i] = true
      sound('tink', point)
      bits.bits(point, back, { count: 6, speed: 2, size: [0.006, 0.015], tone: 0xf3e6c8 })
      bits.sparks(point, back, { count: 5, speed: 2.4, wide: 0.9, life: 0.3 })
      return 3
    },
    tire({ i }, point, blunt, damage) {
      const tire = tires[i]
      if (blunt || tire.burst) sound('flap', point, { volume: 0.7 })
      if (blunt) return
      bits.bits(point, back, { count: tire.burst ? 4 : 7, speed: 2.6, size: [0.012, 0.04], tone: 0x202124, flat: 0.5 })
      if (tire.burst || (tire.health -= damage) > 0) return
      tire.burst = true
      voices = 0
      sound('blowout', point, { speed: 0.94 + 0.12 * random() })
      vehicle.kick(tire.side * 0.55, (tire.z ? 1 : -1) * 0.16, -0.5)
      for (let n = 0; n < 7; n++) bits.puff(point, { go: drift.copy(back).multiplyScalar(1.6 + random()), up: 0.3, size: 0.2, life: 1.1, tone: 0xb9b2a6, thick: 0.5, slows: 3 })
      return 30
    },
  }

  const target = {
    solid: true,
    // Where a shot along this ray meets the truck, or him.
    rayDistance(origin, direction, limit) {
      last = null
      if (!vehicle.root.parent) return Infinity
      inverse.copy(vehicle.body.matrixWorld).invert()
      from.copy(origin).applyMatrix4(inverse)
      const seen = strikeTruck(model, state, from, way.copy(direction).transformDirection(inverse), limit)
      const his = driver.rayDistance(origin, direction, seen?.t ?? limit)
      last = his < (seen?.t ?? limit) ? { what: 'driver', t: his } : seen
      if (door.goal) {
        // The open cargo bay protects the eyes inside. A passenger jumping
        // clear of the silhouette still diverts its own hits to the frame.
        const { inside, out } = getCrew()
        const far = last?.t ?? limit
        const bay = inside.length ? rayBox(opening, from, way, far) : Infinity
        const jumping = rayMonsters(out, origin, direction, min(bay, far), true)
        const t = jumping?.distance ?? bay
        if (t < far) {
          frame.copy(from).addScaledVector(way, t)
          frame.set((frame.x < 0 ? -1 : 1) * (wide + build.wide) / 2, clamp(frame.y, low, high), z)
          last = { what: 'shell', t, at: frame, impact: vehicle.world(frame, impact) }
        }
      }
      return last?.t ?? Infinity
    },
    get impact() { return last?.impact },
    // It lands where that ray met it. blunt is a fist or a can. Returns
    // whether that did anything to the truck.
    hit({ at, way: toward, damage = hits.blunt, blunt = false }) {
      if (!last) return false
      const { what } = last
      at = last.impact ?? at
      back.copy(toward).multiplyScalar(-0.8)
      back.y += 0.45
      back.normalize()
      way.copy(toward).transformDirection(inverse)
      if (what === 'driver') {
        const side = way.z > 0 ? 1 : -1
        driver.knock(side)
        sound('punch', at, { volume: 0.45, speed: 1.5 })
        mocks(side)
        if (!told) say("You can't hurt him. Shoot the truck!", 3)
        told = true
        return false
      }
      const more = parts[what](last, at, blunt, damage) ?? 0
      wear += more + (blunt ? damage * 0.5 : damage)
      hurt = min(1, hurt + 0.25 + damage / 90)
      // It rocks away from the blow.
      const push = (blunt ? 0.2 : 0.09) + min(0.4, damage / 260), { x, y, z } = last.at
      vehicle.kick((x * way.y - y * way.x) * push * 0.5, (y * way.z - z * way.y) * push * 0.12, way.y * push * 0.3)
      return true
    },
  }

  return {
    target,
    get wear() { return wear },
    // How badly it was hit just now, from 0 to 1, and whether the key is
    // still spinning from that.
    get hurt() { return hurt },
    get spun() { return spun > 0 },
    get flats() { return tires.filter(tire => tire.burst).length },
    // Smoke from under the hood, the more the worse it is, and from the
    // exhaust. speed is how fast it goes and push how hard it speeds up.
    update(dt, { speed, push = 0, running = true }) {
      voices = 0
      hurt = max(0, hurt - 2.2 * dt)
      spun -= dt
      lights.chase = max(1, lights.chase - 2 * dt)
      const { x, z } = vehicle.root.position, { y: yaw } = vehicle.root.rotation
      drift.set(sin(yaw), 0, cos(yaw)).multiplyScalar(speed * 0.35)
      if (wear > smoke.white) {
        steam += dt * lerp(...smoke.puffs, smoothstep(wear, smoke.white, smoke.black)) * (running ? 1 : 0.55)
        tone.lerpColors(white, grey, smoothstep(wear, smoke.white, smoke.grey)).lerp(black, smoothstep(wear, smoke.grey, smoke.black))
        const thick = lerp(0.42, 0.8, smoothstep(wear, smoke.white, smoke.black))
        for (; steam > 1; steam--) bits.puff(vehicle.world(spot.set((random() - 0.5) * 1.2, 1.44, 3.75 + 0.5 * random())), { go: drift, up: 1.05, size: 0.24, grows: 4.2, life: 2.5, tone, thick, slows: 1.1 })
      }
      if (running) {
        pipe += dt * smoke.exhaust * (1 + max(0, push) * 1.6 + abs(speed) * 0.12)
        for (; pipe > 1; pipe--) bits.puff(vehicle.world(spot.fromArray(build.pipe)), { go: way.set(-sin(yaw), 0, -cos(yaw)).multiplyScalar(0.7), up: 0.28, size: 0.09, grows: 4, life: 1.2, tone: 0x9c9da3, thick: 0.34, slows: 2 })
      }
      // A bare rim on the road.
      for (const tire of tires) {
        if (!tire.burst || random() > abs(speed) * dt * 5) continue
        const c = cos(yaw), s = sin(yaw)
        spot.set(x + tire.x * c + tire.z * s, 0.03, z - tire.x * s + tire.z * c)
        bits.sparks(spot, back.set(-s, 0.5, -c), { count: 3, speed: clamp(abs(speed), 2, 6), wide: 0.4 })
      }
    },
  }
}
