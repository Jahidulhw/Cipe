import {
  CircleGeometry, DataTexture, DoubleSide, Float32BufferAttribute, Group, LinearFilter, LinearMipmapLinearFilter, MathUtils,
  Mesh, MeshBasicMaterial, MeshStandardMaterial, Raycaster, RepeatWrapping, RingGeometry,
} from 'three'
import { combat, monsters } from '../../config.js'
import { createRandom } from '../random.js'
import { runner } from './runner.js'
import { brute } from './brute.js'
import { regent } from './regent.js'

const build = { runner, brute, boss: regent }
const { sin, cos, PI } = Math

// A seamless field of mottling, fine striations and pores shared by every
// joint. UVs on the antlers run along the grain of the bone.
function grain() {
  const n = 128, pixels = new Uint8Array(n * n * 4)
  const random = createRandom(177)
  const noise = Float32Array.from({ length: n*n }, () => random()-0.5)
  function sample(x, y, step) {
    const i = Math.floor(x / step)*step, j = Math.floor(y / step)*step
    const u = (x-i)/step, v = (y-j)/step
    const at = (a,b) => noise[a%n + b%n*n]
    return MathUtils.lerp(MathUtils.lerp(at(i,j),at(i+step,j),u),MathUtils.lerp(at(i,j+step),at(i+step,j+step),u),v)
  }
  for (let y = 0; y < n; y++) for (let x = 0; x < n; x++) {
    const i = (x + n*y)*4
    const tone = sample(x,y,16)*0.46 + sample(x,y,8)*0.23 + sample(x,y,4)*0.2 + sample(x,y,1)*0.16
    const striation = 0.07 * sin(PI*x/2 + sample(x,y,16)*6)
    const value = MathUtils.clamp(0.79 + tone + striation, 0.2, 1)
    pixels[i] = pixels[i+1] = pixels[i+2] = 255 * value
    pixels[i+3] = 255
  }
  const map = new DataTexture(pixels,n,n)
  map.wrapS = map.wrapT = RepeatWrapping
  map.magFilter = LinearFilter
  map.minFilter = LinearMipmapLinearFilter
  map.generateMipmaps = true
  map.needsUpdate = true
  return map
}

function stance(m, bones, wind, strike, recoil) {
  const { age, stride, walk = 0, type } = m
  const { chest, head, jaw } = bones
  const fast = type === 'runner', boss = type === 'boss'
  const breath = sin(age * (fast ? 5 : boss ? 1.7 : 2.9))
  const sway = cos(stride) * walk
  const drop = Math.abs(sin(stride)) * walk
  chest.rotation.z = sway * (fast ? 0.058 : 0.04)
  chest.rotation.y = sway * (fast ? 0.04 : 0.11)
  chest.rotation.x = -wind*0.19 + strike*(boss ? 0.73 : 0.26) - recoil*0.12
  chest.position.y = bones.chest.userData.rest + m.spec.height * (breath*0.004 - drop*0.014 - strike*0.035)
  head.rotation.x = 0.07*breath - wind*0.29 - strike*0.19 - recoil*0.24
  head.rotation.y = -chest.rotation.y + 0.056*sin(2*age)
  head.rotation.z = 0.07*sin(age*1.4) + wind*(boss ? 0.06 : 0.17)
  jaw.rotation.x = 0.075 + breath*0.055 + wind*0.47 + strike*0.13
  if (fast) {
    bones.tail.rotation.y = 0.28*sin(age*4) + 0.19*sway
    bones.tail.rotation.x = 0.15*breath
  }
  for (const s of [-1,1]) {
    const swing = s * sin(stride) * walk
    const lift = s * cos(stride) * walk
    if (fast) {
      for (const which of ['fore','hind']) {
        const sign = which === 'fore' ? 1 : -1
        const upper = bones[which+s], lower = bones[which+s+'paw']
        upper.rotation.x = sign*swing*0.51 + 0.1*wind
        lower.rotation.x = sign * Math.max(0, sign*lift) * 0.66
        upper.position.y = upper.userData.rest + Math.max(0, sign*lift)*0.099 - 0.045*swing*swing
      }
      continue
    }
    const leg = bones['leg'+s], arm = bones['arm'+s], fist = bones['fist'+s]
    leg.rotation.x = swing * (boss ? 0.35 : 0.43)
    leg.position.y = leg.userData.rest + (Math.max(0,lift)*0.047 - swing*swing*0.023) * m.spec.height
    if (boss) {
      bones['shin'+s].rotation.x = Math.max(0,lift)*0.45
      arm.rotation.x = -swing*0.24 - wind*2.38 - strike*1.03
      arm.rotation.z = s*(wind*0.48 - strike*0.15 + 0.043*breath)
      fist.rotation.x = -0.13 - wind*0.41 + 0.082*breath
    } else {
      arm.rotation.x = -swing*0.31 - (s > 0 ? 1.59*wind + strike*0.91 : 0.19*wind)
      arm.rotation.z = s*(0.036*breath + wind*0.19)
      fist.rotation.x = -0.32*wind + 0.13*sway
    }
  }
}

// Fit the warning to the same terrain and radius used for damage.
function slamRing(scene, radius, terrain) {
  const geometry = new RingGeometry(radius-0.145, radius, 96).rotateX(-PI/2)
  const paint = new MeshBasicMaterial({ color: 0xff4222, transparent: true, side: DoubleSide, depthWrite: false, toneMapped: false })
  const mesh = new Mesh(geometry, paint)
  let lastX, lastZ
  scene.add(mesh)
  return {
    update(m, wind, strike) {
      mesh.visible = wind > 0 || strike > 0
      if (!mesh.visible) return
      mesh.position.set(m.x, m.y, m.z)
      paint.opacity = wind ? 0.65 + 0.35*wind : strike
      paint.color.set(wind ? 0xff3516 : 0xffbf6a)
      if (!terrain || (lastX === m.x && lastZ === m.z)) return
      lastX = m.x
      lastZ = m.z
      const p = geometry.attributes.position
      for (let i=0; i<p.count; i++) {
        p.setY(i, terrain.elevation(m.x+p.getX(i),m.z+p.getZ(i))-m.y+0.06)
      }
      p.needsUpdate = true
    },
    dispose() { mesh.removeFromParent(); geometry.dispose(); paint.dispose() },
  }
}

export function createMonsterBody(scene, skins, terrain) {
  const parts = new Map()
  const texture = grain()
  const ray = new Raycaster()
  const disc = new CircleGeometry(1, 32).rotateX(-PI/2)
  const colors = []
  for (let i=0; i<disc.attributes.position.count; i++) colors.push(1,1,1,i ? 0 : 1)
  disc.setAttribute('color', new Float32BufferAttribute(colors,4))
  const shadow = new MeshBasicMaterial({ color: 0x13091f, vertexColors: true, opacity: 0.75, transparent: true, depthWrite: false })
  function makeBody(type) {
    const spec = monsters.types[type]
    const root = new Group()
    root.name = 'monster'
    const bones = {}
    if (!parts.has(type)) parts.set(type, build[type](skins[type]))
    const hide = new MeshStandardMaterial({ vertexColors: true, map: texture, roughness: 0.62,
      bumpMap: texture, bumpScale: spec.height*0.006, emissive: 0xffdfcb, emissiveIntensity: 0 })
    const glow = new MeshBasicMaterial({ vertexColors: true, toneMapped: false })
    for (const [name, part] of Object.entries(parts.get(type))) {
      const bone = new Mesh(part.flesh, hide)
      if (part.glow) bone.add(new Mesh(part.glow, glow))
      bone.name = name
      bone.position.copy(part.offset)
      bone.userData.rest = bone.position.y
      bones[name] = bone
      const base = part.parent ? bones[part.parent] : root
      base.add(bone)
    }
    const targets = Object.values(bones)
    const blob = new Mesh(disc,shadow)
    blob.scale.set(spec.radius*1.75,1,spec.radius*1.85)
    blob.position.y = 0.025
    root.add(blob)
    scene.add(root)
    const ring = spec.slam && slamRing(scene, spec.slam, terrain)
    return {
      sync(m) {
        root.rotation.y = m.facing
        root.position.set(m.x,m.y,m.z)
        const rise = MathUtils.smoothstep(m.age,0,monsters.spawn.rise)
        root.scale.setScalar(rise)
        if (terrain && rise > 0) {
          const dx = (terrain.elevation(m.x+spec.radius,m.z)-terrain.elevation(m.x-spec.radius,m.z))/(2*spec.radius)
          const dz = (terrain.elevation(m.x,m.z+spec.radius)-terrain.elevation(m.x,m.z-spec.radius))/(2*spec.radius)
          blob.rotation.z = Math.atan(dx*cos(m.facing)-dz*sin(m.facing))
          blob.rotation.x = -Math.atan(dx*sin(m.facing)+dz*cos(m.facing))
        }
        const recoil = m.flash / combat.flash
        const wind = m.winding ? 1 - m.winding / spec.windup : 0
        const strike = m.impact / (spec.recovery ?? spec.windup)
        hide.emissiveIntensity = recoil * 0.85
        glow.color.setRGB(1 + 2*wind, m.enraged ? 0.28 : 1 + wind, 1)
        // Accelerate into the strike so the claws land on the damage frame.
        const down = MathUtils.smoothstep(wind,0.77,1)
        const raised = MathUtils.smoothstep(wind,0,0.76) * (1-down)
        stance(m,bones,raised,down + MathUtils.smoothstep(strike,0,0.9),recoil)
        ring?.update(m,wind,strike)
      },
      // Aiming at a moving limb, antler or muzzle should register even
      // beyond the smaller navigation cylinder. Exclude the ground effects.
      rayDistance(origin, direction, limit) {
        root.updateMatrixWorld()
        ray.set(origin, direction)
        ray.far = limit
        return ray.intersectObjects(targets, false)[0]?.distance ?? Infinity
      },
      remove() {
        root.removeFromParent()
        ring?.dispose()
        hide.dispose()
        glow.dispose()
      },
    }
  }
  makeBody.dispose = () => {
    for (const rig of parts.values()) for (const part of Object.values(rig)) {
      part.flesh.dispose()
      part.glow?.dispose()
    }
    parts.clear()
    disc.dispose()
    shadow.dispose()
    texture.dispose()
  }
  return makeBody
}
