import { AdditiveBlending, Mesh, MeshBasicMaterial, MeshLambertMaterial, RingGeometry, SphereGeometry } from 'three'
import { guide } from '../guide/settings.js'

const { atan2, hypot, max, min } = Math

// One stone through the air. Flat and fast it hops off the water, losing
// speed each time, until it sinks. ends is 'water' or 'sand' once it has.
export function createStone({ from, velocity, place, spec = guide.tour.stones, sure = false }) {
  const stone = { ...from, vx: velocity.x, vy: velocity.y, vz: velocity.z, hops: 0, ends: null }
  return Object.assign(stone, {
    // Moves on by dt. Returns 'hop', 'sink' or 'land' when something happens.
    step(dt) {
      if (stone.ends) return null
      stone.vy -= spec.gravity * dt
      stone.x += stone.vx * dt
      stone.y += stone.vy * dt
      stone.z += stone.vz * dt
      const wet = stone.z < place.coast(stone.x) + 0.2
      const floor = wet ? place.sea : place.elevation(stone.x, stone.z)
      if (stone.y > floor || stone.vy > 0) return null
      stone.y = floor
      if (!wet) {
        stone.ends = 'sand'
        return 'land'
      }
      const across = hypot(stone.vx, stone.vz), steep = atan2(-stone.vy, across)
      // She never misses.
      if (sure ? stone.hops >= spec.hers : steep > spec.steep || across < spec.least) {
        stone.ends = 'water'
        return 'sink'
      }
      const [flat, sharp] = spec.keep
      const keep = sure ? 0.88 : flat + (sharp - flat) * min(1, steep / spec.steep)
      stone.vx *= keep
      stone.vz *= keep
      stone.vy *= -(sure ? 0.8 : spec.bounce)
      stone.hops++
      return 'hop'
    },
  })
}

const pebble = new SphereGeometry(0.05, 12, 8).scale(1, 0.34, 0.8)
const ring = new RingGeometry(0.93, 1, 40).rotateX(-Math.PI / 2)

export const pebbleMesh = () => new Mesh(pebble, new MeshLambertMaterial({ color: '#8fa3b4' }))

// The stones in the air and the rings they leave on the water.
export function createStones({ scene, sounds, place }) {
  const flying = []
  const rings = Array.from({ length: 14 }, () => {
    const mesh = new Mesh(ring, new MeshBasicMaterial({ color: 0xffffff, transparent: true, opacity: 0, depthWrite: false, blending: AdditiveBlending, toneMapped: false }))
    mesh.visible = false
    scene.add(mesh)
    return { mesh, age: 9, size: 1 }
  })
  let next = 0
  function ripple({ x, z }, size) {
    for (const [late, scale] of [[0, 1], [-0.16, 0.62]]) {
      const one = rings[next++ % rings.length]
      Object.assign(one, { age: late, size: size * scale })
      one.mesh.position.set(x, place.sea + 0.035, z)
    }
  }
  function plip(hops) {
    sounds?.tone({ from: 420 + 70 * min(hops, 9), to: 1150 + 120 * min(hops, 9), length: 0.075, peak: 0.16 })
    sounds?.hiss({ from: 3200, to: 1500, length: 0.06, peak: 0.07, q: 0.8 })
  }
  function plop() {
    sounds?.tone({ from: 240, to: 640, length: 0.13, peak: 0.26 })
    sounds?.hiss({ from: 1300, to: 500, length: 0.2, peak: 0.12, q: 0.7 })
  }
  return {
    // From a hand, along a direction. Returns the stone, to watch.
    throw(from, { x, y, z }, { speed = guide.tour.stones.speed, sure = false } = {}) {
      const stone = createStone({ from, velocity: { x: x * speed, y: y * speed, z: z * speed }, place, sure })
      const mesh = pebbleMesh()
      mesh.position.set(from.x, from.y, from.z)
      scene.add(mesh)
      flying.push({ stone, mesh })
      sounds?.tossStone()
      return stone
    },
    update(dt) {
      for (const one of [...flying]) {
        const { stone, mesh } = one
        const event = stone.step(dt)
        mesh.position.set(stone.x, stone.y, stone.z)
        mesh.rotation.y += dt * 24
        if (event === 'hop') {
          ripple(stone, 1.1)
          plip(stone.hops)
        }
        if (event === 'sink') {
          ripple(stone, 1.7)
          plop()
        }
        if (event === 'land') sounds?.hiss({ from: 700, to: 260, length: 0.09, peak: 0.14, q: 0.8 })
        if (stone.ends) {
          if (stone.ends === 'water') mesh.removeFromParent()
          flying.splice(flying.indexOf(one), 1)
        }
      }
      for (const one of rings) {
        if (one.age > 1.4) continue
        one.age += dt
        const t = max(0, one.age / 1.4)
        one.mesh.visible = one.age > 0 && t < 1
        one.mesh.scale.setScalar(0.12 + one.size * (1 - (1 - t) ** 2))
        one.mesh.material.opacity = 0.55 * (1 - t) ** 1.5
      }
    },
  }
}
