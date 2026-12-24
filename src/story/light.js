import { AdditiveBlending, BufferAttribute, BufferGeometry, Points, PointsMaterial, Sprite, SpriteMaterial } from 'three'
import { glowTexture } from '../models/flower.js'

const { cos, max, min, PI, sin } = Math
const motes = 30

// Her light: a soft glow around her and small sparks rising through it. As
// it goes, the sparks leave one by one.
export function createLight({ scene, color = '#8ff5ff' }) {
  const paint = { map: glowTexture(), color, transparent: true, depthWrite: false, blending: AdditiveBlending, toneMapped: false }
  const halo = new Sprite(new SpriteMaterial({ ...paint, opacity: 0 }))
  const at = new Float32Array(motes * 3), tone = new Float32Array(motes * 3)
  const geometry = new BufferGeometry()
  geometry.setAttribute('position', new BufferAttribute(at, 3))
  geometry.setAttribute('color', new BufferAttribute(tone, 3))
  const sparks = new Points(geometry, new PointsMaterial({ ...paint, size: 0.055, vertexColors: true }))
  sparks.frustumCulled = false
  halo.visible = sparks.visible = false
  scene.add(halo, sparks)
  // Each spark: which way round her, how far out, how fast it climbs and when.
  const paths = Array.from({ length: motes }, () => ({ a: Math.random() * 2 * PI, r: 0.18 + 0.42 * Math.random() ** 0.7, rise: 0.16 + 0.2 * Math.random(), t: Math.random() * 6, on: 0 }))
  let time = 0, level = 0

  return {
    get level() { return level },
    // How bright, from 0 to 1, and where her heart is.
    update(dt, to, { x, y, z }) {
      time += dt
      level = to
      // A slow heartbeat, weaker as it fades.
      const beat = max(0, sin(time * 2.6)) ** 6 + 0.6 * max(0, sin(time * 2.6 - 0.9)) ** 6
      halo.position.set(x, y, z)
      halo.scale.setScalar(1.5 + 0.5 * level + 0.12 * beat)
      halo.material.opacity = level * (0.62 + 0.24 * beat)
      let lit = 0
      paths.forEach((p, i) => {
        p.t += dt * p.rise * 2
        if (p.t > 6 || p.on < 0.01) {
          // Another one, while there is light left for it.
          if (p.t > 6) p.t = 0
          p.keep = i / motes < level
        }
        p.on = min(1, max(0, p.on + dt * (p.keep && p.t < 5 ? 1.2 : -0.8)))
        lit += p.on
        const u = p.t / 6
        at.set([x + p.r * cos(p.a + time * 0.35), y - 0.25 + u * 1.7, z + p.r * sin(p.a + time * 0.35)], i * 3)
        const bright = p.on * (0.55 + 0.45 * sin(time * 3 + i))
        tone.set([bright, bright, bright], i * 3)
      })
      geometry.attributes.position.needsUpdate = geometry.attributes.color.needsUpdate = true
      halo.visible = level > 0.004
      sparks.visible = lit > 0.01
    },
    // Gone at once.
    out() {
      level = 0
      for (const p of paths) Object.assign(p, { on: 0, keep: false })
      halo.visible = sparks.visible = false
    },
    dispose() {
      halo.removeFromParent()
      sparks.removeFromParent()
      halo.material.dispose()
      geometry.dispose()
      sparks.material.dispose()
    },
  }
}
