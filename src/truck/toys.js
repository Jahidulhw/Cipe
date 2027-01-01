import {
  CircleGeometry, Float32BufferAttribute, MathUtils, Mesh, MeshBasicMaterial, Raycaster, Vector3,
} from 'three'
import { GLTFLoader } from 'three/addons/loaders/GLTFLoader.js'
import { combat, player, truckChase } from '../config.js'
import { createWarning } from '../clown/warning.js'
import { createPaint } from '../clown/paint.js'
import { clown } from '../clown/settings.js'
import { truck } from './settings.js'

const { abs, cos, exp, max, min, sin } = Math
const { smoothstep } = MathUtils
const sides = [['L', -1], ['R', 1]]
const loadModel = async type => (await new GLTFLoader().loadAsync(`/models/truck/${type}.glb`)).scene

// The pivots are part of the exports. Stride follows distance travelled, so
// a puppet stuck behind the fence doesn't keep marching in place.
function pose(toy, m) {
  const { parts: p, base, type, offset } = toy
  const walk = m.walk ?? 0, step = m.stride + offset, t = m.age + offset
  const turn = sin(step) * walk, crouch = m.kneel ?? 0, jump = m.raise ?? 0
  const wind = m.winding ? 1 - m.winding / m.spec.windup : 0
  const strike = m.impact / m.spec.windup, recoil = m.flash / combat.flash
  const back = smoothstep(wind, 0, .75) * (1 - smoothstep(wind, .75, 1))
  const snap = smoothstep(wind, .75, 1) + strike * strike
  p.body.position.y = base
  p.head.rotation.x = -.16 * back + .24 * snap - .35 * recoil
  p.head.rotation.y = .13 * sin(t * 2)
  p.head.rotation.z = .12 * sin(t * 3.2) + .33 * back
  if (p.key) p.key.rotation.z = -clown.key.turn * Math.floor(t * clown.key.clicks + m.stride * 2)

  if (type === 'puppet') {
    // Loose strings pull the wrists up before the lower jaw clacks shut.
    p.body.position.y += .041 * abs(turn) - .093 * crouch
    p.body.rotation.z = .11 * turn
    p.body.rotation.x = .09 - .25 * back + .4 * snap
    p.jaw.rotation.x = .12 + .095 * sin(t * 13) + .78 * back
    for (const [side, s] of sides) {
      p['leg' + side].rotation.x = .61 * s * turn - crouch * .76
      p['arm' + side].rotation.x = -.72 - .56 * s * turn - jump - .94 * snap
      p['arm' + side].rotation.z = s * (.16 + back * 1.1)
      p['fore' + side].rotation.x = -.4 - .32 * cos(t * 7 + s) - .45 * back
    }
  } else if (type === 'rabbit') {
    // Both feet leave together. The broken ear lags behind the good one.
    const hop = max(0, sin(step)) * walk
    p.body.position.y += .19 * hop - .065 * crouch
    p.body.rotation.x = .2 * hop + .55 * snap - .24 * back
    p.earL.rotation.x = -.25 * cos(step) * walk + .32 * snap
    p.earR.rotation.z = -.36 * sin(step - .8) * walk - .4 * snap
    for (const [side, s] of sides) {
      p['leg' + side].rotation.x = -.58 * hop
      p['arm' + side].rotation.x = -.38 - .66 * hop - jump - 1.35 * snap
      p['arm' + side].rotation.z = s * (.08 + .8 * back)
    }
  } else if (type === 'balloon') {
    // Suspended by its knot. The streamers trail the turn and the lunge.
    p.body.position.y += .089 + .078 * sin(t * 4) - .07 * crouch
    p.body.rotation.z = .16 * sin(t * 3.7)
    p.body.rotation.x = .16 * walk - .38 * back + .52 * snap
    for (const [side, s] of sides) {
      p['ribbon' + side].rotation.x = .38 * walk + .27 * cos(t * 5 + s) + .63 * snap
      p['arm' + side].rotation.z = s * (.16 * sin(t * 5) + .74 * back)
      p['arm' + side].rotation.y = s * (.8 * back - .85 * snap)
    }
  } else {
    // The box wedges shut in the van. Its lid clears the spring first.
    const free = !m.den || Boolean(m.leaves)
    const age = free ? m.age - (toy.released ??= m.age) : 0
    const pop = smoothstep(age, .095, .28)
    const stretch = pop * (1 + .29 * sin((age - .15) * 24) * exp(-age * 3)
      + .085 * sin(t * 7) - .56 * back + .38 * snap - .14 * recoil)
    p.lid.rotation.x = -2.05 * smoothstep(age, 0, .15) + .1 * sin(t * 5) * pop
    p.crank.rotation.x = -m.stride * 2 - t * (free ? 1 : 7)
    p.spring.scale.y = max(.001, stretch)
    p.bust.scale.setScalar(max(.001, pop))
    p.bust.position.y = p.spring.position.y + toy.length * stretch
    p.bust.rotation.z = .15 * turn + .08 * sin(t * 5)
    p.bust.rotation.x = .55 * snap - .25 * back
    for (const [side, s] of sides) {
      p['arm' + side].rotation.y = s * (.68 * back - .81 * snap)
      p['arm' + side].rotation.z = s * (.25 * turn + .68 * back)
    }
  }
}

// One load per design and one independent set of moving parts per passenger.
// The truck owns them through the jump, the fight and the fall.
export async function createToys({ scene, speaker, blood, ground = () => 0, pause = async () => {}, loadToy = loadModel, crew = truck.crew }) {
  const models = new Map(), all = [], resources = new Set()
  for (const type of new Set(crew)) {
    const model = await loadToy(type)
    models.set(type, model)
    model.updateMatrixWorld()
    model.traverse(node => {
      if (!node.isMesh) return
      const geometry = node.geometry
      resources.add(geometry).add(node.material)
      // The driver's paint is sampled in the unposed model, so cracks and
      // cloth stay on their own moving parts. glTF prefixes custom attributes.
      geometry.setAttribute('tag', geometry.attributes._tag)
      geometry.setAttribute('rest', geometry.attributes.position.clone().applyMatrix4(node.matrixWorld))
    })
    await pause()
  }

  const disk = new CircleGeometry(1, 20).rotateX(-Math.PI / 2)
  const rgba = []
  for (let i = 0; i < disk.attributes.position.count; i++) rgba.push(1, 1, 1, i ? 0 : 1)
  disk.setAttribute('color', new Float32BufferAttribute(rgba, 4))
  const shade = new MeshBasicMaterial({ color: 0x1a0a28, transparent: true, vertexColors: true, opacity: .72, depthWrite: false })
  resources.add(disk).add(shade)
  for (const [i, type] of crew.entries()) {
    const root = models.get(type).clone(), parts = {}, targets = []
    // The eye pivot marks the right socket on the mask.
    const eye = root.getObjectByName('eyes').getWorldPosition(new Vector3())
    const { height } = truck.monsters[type]
    const paint = createPaint({ height, eyes: eye.y, scale: eye.x / .057, sleeve: [0, height] })
    paint.hide.alphaHash = paint.glow.alphaHash = true
    paint.uniforms.seed.value = i * .17
    resources.add(paint)
    root.traverse(node => {
      if (!node.isMesh) return
      parts[node.name] = node
      node.material = node.name === 'eyes' ? paint.glow : paint.hide
      targets.push(node)
    })
    const shadow = new Mesh(disk, shade)
    root.name = 'toy'
    root.userData.type = type
    root.visible = shadow.visible = false
    scene.add(root, shadow)
    all.push({
      type, root, parts, paint, targets, shadow, offset: i * 1.73,
      base: parts.body.position.y, length: parts.bust && parts.bust.position.y - parts.spring.position.y,
    })
  }

  // Only one leader can be in play. Its target is locked at the first
  // ratchet click, so the painted danger area always matches the hit.
  const warningArea = createWarning({ scene, ground })
  warningArea.hide()
  resources.add(warningArea)
  const ray = new Raycaster()
  function makeBody(type) {
    const toy = all.find(one => one.type === type && !one.claimed)
    const { root, paint, shadow, targets, parts } = toy
    paint.hide.opacity = paint.glow.opacity = 1
    const { warning } = truckChase, hitColor = paint.hide.emissive.getHex()
    let winding = false
    toy.claimed = true
    root.visible = true
    function first(origin, direction, limit) {
      root.updateMatrixWorld()
      ray.set(origin, direction)
      ray.far = limit
      return ray.intersectObjects(targets, false)[0]
    }
    return {
      bleeds: true,
      aim(m, target) {
        if (!m.leader) return
        const { range, arc, landing } = m.leader
        const yaw = Math.atan2(target.x - m.x, target.z - m.z)
        const centre = landing ? target : m
        m.zone = { x: centre.x, z: centre.z, yaw, arc, reach: landing ?? range }
        m.dive = { dx: target.x - m.x, dz: target.z - m.z, progress: 0 }
        m.fixed = true
        m.facing = yaw
      },
      advanceAttack(m, remaining) {
        const { travel, rise } = m.leader
        const u = smoothstep(1 - remaining / m.spec.windup, travel, 1)
        m.x += (u - m.dive.progress) * m.dive.dx
        m.z += (u - m.dive.progress) * m.dive.dz
        m.up = remaining ? rise * sin(Math.PI * u) : 0
        m.dive.progress = u
      },
      reaches(m, target) {
        if (!m.leader) return true
        const { x, z, yaw, arc, reach } = m.zone
        const dx = target.x - x, dz = target.z - z
        if (m.leader.jump && target.y - ground(target.x, target.z) > player.eyeHeight + m.leader.jump) return false
        const d = Math.hypot(dx, dz)
        return d <= reach && (!arc || dx * sin(yaw) + dz * cos(yaw) >= d * cos(arc))
      },
      fade(amount) { paint.hide.opacity = paint.glow.opacity = amount },
      sync(m) {
        if (toy.fall) {
          toy.fall = null
          root.rotation.z = 0
          root.scale.setScalar(1)
        }
        root.visible = true
        root.position.set(m.x, m.y, m.z)
        root.rotation.y = m.facing
        shadow.visible = !m.up
        shadow.position.set(m.x, m.y + .012, m.z)
        shadow.scale.setScalar(m.spec.radius * 1.6)
        paint.hide.color.setScalar(m.shade ?? 1)
        // Amber builds through the wind-up. Keep the red flash for hits.
        if (m.winding && !winding) {
          // The ratchet sample releases at one second. Match the lunge.
          speaker?.play('ratchet', { at: root.position, speed: 1 / m.spec.windup })
        }
        winding = m.winding > 0
        if (winding && !m.flash) {
          paint.hide.emissive.setHex(warning.color)
          paint.hide.emissiveIntensity = MathUtils.lerp(warning.glow, warning.peak, 1 - m.winding / m.spec.windup)
        } else {
          paint.hide.emissive.setHex(hitColor)
          paint.flash(m.flash / combat.flash)
        }
        pose(toy, m)
        if (m.leader) {
          const { tint } = m.leader
          if (!m.flash && !m.winding) {
            paint.hide.emissive.setHex(tint)
            paint.hide.emissiveIntensity = m.impact ? 0 : truckChase.leaderGlow
          }
          if (!m.zone) return
          const wind = m.winding ? 1 - m.winding / m.spec.windup : 0
          const strike = m.impact / m.spec.windup
          warningArea.show({ ...m.zone, wind, strike })
          if (!m.winding) m.fixed = false
          if (!m.winding && !m.impact) m.zone = null
        }
      },
      rayDistance: (origin, direction, limit) => first(origin, direction, limit)?.distance ?? Infinity,
      isHead(origin, direction) {
        const hit = first(origin, direction, Infinity)?.object
        return hit === parts.head || hit?.parent === parts.head
      },
      remove(m) {
        if (m.leader) warningArea.hide()
        shadow.visible = false
        paint.hide.emissive.setHex(hitColor)
        if (!m.dead || m.dismissed) { root.visible = false; return }
        const up = m.up ?? 0
        toy.fall = { time: 0, up, ground: m.y - up }
        paint.flash(0)
        speaker?.play(type === 'balloon' ? 'pop' : 'squeal', {
          at: { x: m.x, y: m.y + .8, z: m.z }, speed: type === 'jack' ? .72 : 1.15, plain: true,
        })
      },
    }
  }

  // Only called between deliveries when the last passenger is dead.
  // The next sync resets the fall, and the jack pops up afresh.
  makeBody.restock = () => {
    for (const toy of all) {
      toy.claimed = false
      toy.released = null
    }
  }
  makeBody.update = dt => {
    if (dt <= 0) return
    const { topple, lies, pool, spreads } = clown.horde
    for (const toy of all) {
      const { root, fall, type } = toy
      if (!fall || !root.visible) continue
      const t = fall.time += dt
      const height = max(0, fall.up - 4.9 * t * t)
      root.position.y = fall.ground + height - .35 * max(0, t - lies)
      root.rotation.z = 1.48 * smoothstep(t, 0, topple)
      if (type === 'balloon') root.scale.setScalar(1 - .86 * smoothstep(t, 0, .2))
      if (!fall.landed && height === 0 && t >= topple) {
        fall.landed = true
        const { x, z } = root.position
        blood?.marks.pool(x, z, { size: type === 'jack' ? pool.stout : pool.small, seconds: spreads })
      }
      if (t > lies + 1.6) root.visible = false
    }
  }
  makeBody.dispose = () => {
    for (const { root, shadow } of all) {
      root.removeFromParent()
      shadow.removeFromParent()
    }
    for (const item of resources) item.dispose()
  }
  return makeBody
}
