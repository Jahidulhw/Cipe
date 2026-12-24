import { Color, DynamicDrawUsage, IcosahedronGeometry, InstancedMesh, MathUtils, Matrix4, MeshPhongMaterial, Quaternion, SphereGeometry, Vector3 } from 'three'
import { blood } from './settings.js'

const { lerp } = MathUtils
const { atan2, ceil, cos, hypot, max, min, PI, sin, sqrt } = Math

// Drops and pieces in the air. They fall, and some leave a mark where they
// land. The same few hundred are used again and again. ground(x, z) is the
// height of the floor, and floor the lowest it can be seen, under which is
// water.
export function createSpray({ scene, ground, marks, floor = -Infinity, random = Math.random, spec = blood.spray }) {
  const wet = { specular: 0x9a6f6f, shininess: 90, toneMapped: false }
  const drops = new InstancedMesh(new SphereGeometry(1, 7, 5), new MeshPhongMaterial({ ...wet, color: spec.color, emissive: new Color(spec.color).multiplyScalar(0.3) }), spec.drops)
  const lump = new IcosahedronGeometry(1, 1), p = lump.attributes.position
  for (let i = 0; i < p.count; i++) {
    // The same dent for every corner in the same place, so it stays whole.
    const k = 1 + 0.32 * sin(p.getX(i) * 9.1 + 2) * cos(p.getY(i) * 7.7) + 0.2 * sin(p.getZ(i) * 13)
    p.setXYZ(i, p.getX(i) * k, p.getY(i) * k, p.getZ(i) * k)
  }
  lump.computeVertexNormals()
  const chunks = new InstancedMesh(lump, new MeshPhongMaterial({ ...wet, color: 0xffffff }), spec.chunks)
  const tones = spec.tones.map(([tone, share]) => [new Color(tone), share]), china = new Color(spec.china)
  function tone() {
    let left = random()
    return (tones.find(([, share]) => (left -= share) < 0) ?? tones[0])[0]
  }
  for (const mesh of [drops, chunks]) {
    mesh.instanceMatrix.setUsage(DynamicDrawUsage)
    mesh.frustumCulled = false
    scene.add(mesh)
  }
  for (let i = 0; i < spec.chunks; i++) chunks.setColorAt(i, tones[0][0])

  const make = n => Array.from({ length: n }, () => ({ at: new Vector3(), go: new Vector3(), spin: new Vector3(), turn: new Quaternion(), size: 0, long: 1, age: 0, bounced: 0, live: false }))
  const flying = make(spec.drops), lumps = make(spec.chunks)
  let next = 0, last = 0, frames = 0, busy = 0
  const matrix = new Matrix4(), scale = new Vector3(), turn = new Quaternion(), along = new Vector3(), way = new Vector3(), side = new Vector3(), forward = new Vector3(0, 0, 1), nothing = new Matrix4().makeScale(0, 0, 0)
  for (let i = 0; i < spec.drops; i++) drops.setMatrixAt(i, nothing)
  for (let i = 0; i < spec.chunks; i++) chunks.setMatrixAt(i, nothing)

  // A mark, unless there are plenty already.
  const room = () => random() < 1.15 - marks.list.length / blood.marks.most
  // A direction near this one. wide is how far off it may be, 1 for anywhere.
  function aim(to, toward, wide) {
    const a = random() * 2 * PI, z = 2 * random() - 1, r = sqrt(1 - z * z)
    return to.set(r * cos(a), z, r * sin(a)).lerp(toward, 1 - wide).normalize()
  }
  function throwDrop(at, toward, { speed, wide, size, lift = 0 }) {
    const drop = flying[next]
    next = (next + 1) % flying.length
    if (!drop.live) busy++
    drop.at.copy(at)
    aim(drop.go, toward, wide).multiplyScalar(speed * lerp(0.35, 1.15, random()))
    drop.go.y += lift * random()
    Object.assign(drop, { size: size * lerp(...spec.size, random() ** 2.4), long: lerp(1.2, 3.4, random()), age: 0, live: true })
  }

  function throwPiece(at, toward, color, { speed, wide, size, lift, long }) {
    const piece = lumps[last]
    if (!piece.live) busy++
    aim(piece.go, toward, wide).multiplyScalar(speed * lerp(0.4, 0.9, random()))
    piece.go.y += lift * lerp(0.7, 1.5, random())
    piece.at.copy(at).addScaledVector(piece.go, 0.02)
    piece.spin.set(random() - 0.5, random() - 0.5, random() - 0.5).multiplyScalar(26)
    piece.turn.random()
    Object.assign(piece, { size: size * lerp(...spec.piece, random() ** 1.6), long, age: 0, bounced: 0, live: true })
    chunks.setColorAt(last, color)
    chunks.instanceColor.needsUpdate = true
    last = (last + 1) % lumps.length
  }

  return {
    // It bursts out here. way is the direction it is thrown in, or null for
    // all around. Everything is in proportion to the setting.
    burst(at, { way: toward = null, count = 24, speed = 4, wide = null, size = 1, lift = 1.2, pieces = 0 } = {}) {
      const { amount } = marks.level
      if (!amount) return
      if (toward) way.copy(toward).normalize()
      else way.set(0, 1, 0)
      const spread = wide ?? (toward ? 0.42 : 0.9)
      for (let i = 0; i < ceil(count * amount); i++) throwDrop(at, way, { speed, wide: spread, size, lift })
      for (let i = 0; i < Math.round(pieces * amount); i++) throwPiece(at, way, tone(), { speed, wide: min(1, spread + 0.15), size, lift, long: lerp(0.45, 0.95, random()) })
    },
    // Bits of a china mask. There is no blood in those, so there are always
    // as many.
    chips(at, { way: toward, count = 7, speed = 2.6, size = 0.6 } = {}) {
      way.copy(toward).normalize()
      for (let i = 0; i < Math.round(count); i++) throwPiece(at, way, china, { speed, wide: 0.6, size, lift: 1.3, long: 0.28 })
    },
    // One drop falls off something.
    drip(at, size = 1) {
      if (marks.level.amount) throwDrop(at, way.set(0, -1, 0), { speed: 0.25, wide: 0.3, size, lift: 0 })
    },
    get live() { return busy },
    update(dt) {
      // Drawn a few times before they are needed, so their paint is ready.
      if (frames < 4) frames++
      drops.visible = chunks.visible = busy > 0 || frames < 4
      if (!busy) return
      busy = 0
      flying.forEach((drop, i) => {
        if (!drop.live) return
        const { at, go } = drop
        drop.age += dt
        go.y -= spec.gravity * dt
        at.addScaledVector(go, dt)
        const under = ground(at.x, at.z)
        if (at.y < under || at.y < floor || drop.age > spec.life) {
          drop.live = false
          drops.setMatrixAt(i, nothing)
          if (under > floor && drop.age < spec.life && random() < spec.leaves && room()) {
            const wide = drop.size * lerp(2.2, 3.6, random()), slant = min(1.9, 1 + hypot(go.x, go.z) / max(1, -go.y) * 0.5)
            marks.add('drop', at.x, at.z, { wide, long: wide * slant, yaw: atan2(go.x, go.z) })
          }
          return
        }
        busy++
        // Longer the faster it goes.
        const fast = go.length(), stretch = 1 + min(3.5, fast * 0.2) * drop.long * 0.5
        turn.setFromUnitVectors(forward, along.copy(go).divideScalar(fast || 1))
        drops.setMatrixAt(i, matrix.compose(at, turn, scale.set(drop.size / sqrt(stretch), drop.size / sqrt(stretch), drop.size * stretch)))
      })
      lumps.forEach((piece, i) => {
        if (!piece.live) return
        const { at, go, spin } = piece
        piece.age += dt
        if (piece.age > spec.rest) {
          piece.live = false
          chunks.setMatrixAt(i, nothing)
          return
        }
        busy++
        if (piece.bounced < 3) {
          go.y -= spec.gravity * dt
          at.addScaledVector(go, dt)
          turn.setFromAxisAngle(side.copy(spin).normalize(), spin.length() * dt)
          piece.turn.premultiply(turn)
          const under = ground(at.x, at.z) + piece.size * 0.35
          if (at.y < under) {
            at.y = under
            if (!piece.bounced && under > floor && room()) marks.add('drop', at.x, at.z, { wide: piece.size * lerp(1.6, 2.6, random()) })
            piece.bounced++
            go.set(go.x * 0.45, max(0.4, -go.y * 0.32), go.z * 0.45)
            spin.multiplyScalar(0.5)
          }
        }
        const left = 1 - max(0, (piece.age - spec.rest + 1.2) / 1.2)
        chunks.setMatrixAt(i, matrix.compose(at, piece.turn, scale.set(piece.size, piece.size * piece.long, piece.size * 0.8).multiplyScalar(left)))
      })
      for (const mesh of [drops, chunks]) mesh.instanceMatrix.needsUpdate = true
    },
    clear() {
      flying.forEach((drop, i) => { drop.live = false; drops.setMatrixAt(i, nothing) })
      lumps.forEach((piece, i) => { piece.live = false; chunks.setMatrixAt(i, nothing) })
      for (const mesh of [drops, chunks]) mesh.instanceMatrix.needsUpdate = true
      busy = 0
    },
    dispose() {
      for (const mesh of [drops, chunks]) {
        mesh.removeFromParent()
        mesh.geometry.dispose()
        mesh.material.dispose()
        mesh.dispose()
      }
    },
  }
}
