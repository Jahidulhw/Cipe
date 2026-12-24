import { MathUtils, Vector3 } from 'three'
import { createBoots } from './boots.js'
import { createMarks } from './marks.js'
import { createMist } from './mist.js'
import { blood } from './settings.js'
import { shapesTexture } from './shapes.js'
import { createSpray } from './spray.js'
import { createStains } from './stains.js'
import { createWallMarks } from './walls.js'

const { clamp, lerp } = MathUtils
const { atan2, hypot, min, PI, random } = Math

// Everything blood does in one world. look is how that world is drawn. If its
// ground can't be stained there is no blood in it at all.
export async function createBlood({ renderer, scene, look, layout, level = blood.standard, low = false, pause }) {
  const { uniforms } = look, { elevation } = layout.terrain, { map } = layout
  const marks = createMarks({ ground: elevation, level: blood.levels[level] })
  const shapes = uniforms?.stains ? await shapesTexture(pause) : null
  if (!shapes) marks.level = blood.levels.off
  const stains = shapes && createStains({ renderer, uniforms, shapes, low })
  await stains?.compile()
  const onWalls = shapes && createWallMarks({ scene, shapes, sun: uniforms.sun.value.toArray() })
  const spray = shapes && createSpray({ scene, ground: elevation, marks, floor: layout.water })
  const mist = shapes && createMist({ scene })
  const wall = map.walls?.(layout) ?? null
  const boots = createBoots({ marks, elsewhere: look.bloody })
  const lens = shapes ? look.lens ?? null : null
  if (lens) lens.uniforms.lensShapes.value = shapes
  const way = new Vector3(), spot = new Vector3(), head = { x: 0, y: 0, z: 0 }

  // Onto whatever stands behind that point, along way.
  function land(at, toward, { count = 1, spread = 0.5, size = 1 } = {}) {
    if (!wall || !marks.level.amount) return
    for (let i = 0; i < Math.round(count * marks.level.amount + 0.4); i++) {
      way.copy(toward).normalize()
      way.set(way.x + (random() - 0.5) * spread, way.y + (random() - 0.4) * spread, way.z + (random() - 0.5) * spread).normalize()
      const hit = wall(at, way, blood.walls.reach)
      if (!hit) continue
      const wide = size * marks.level.big * lerp(...blood.walls.size, random()) * lerp(1, 0.6, hit.distance / blood.walls.reach)
      marks.add('splat', hit.x, hit.z, { y: hit.y, wide, from: 0.6, grow: 0.1, normal: { x: hit.nx, y: hit.ny, z: hit.nz, bend: hit.bend } })
    }
  }
  // Onto the screen, if it was close to his face.
  function near(at, much = 1) {
    const d = hypot(at.x - head.x, at.y - head.y, at.z - head.z)
    if (lens && marks.level.amount && d < blood.lens.near * much) lens.splash(clamp(1.25 - d / (blood.lens.near * much), 0, 1), marks.level)
  }

  return {
    marks, spray, land,
    get level() { return marks.level },
    set level(name) {
      if (!shapes) return
      marks.level = blood.levels[name]
      if (marks.level.amount) return
      marks.clear()
      spray.clear()
      mist.clear()
      lens?.clear()
    },
    // Someone's shadow on the ground, or null.
    shade: (...how) => stains?.shade(...how),
    // Someone who bleeds is hit at a point, in a direction. heavy is a blow
    // that takes a piece off, dead whether it was the last.
    hit(at, toward, { damage = 18, dead = false, heavy = false, scale = 1 } = {}) {
      if (!marks.level.amount) return
      const hard = min(1, damage / 60), flat = atan2(toward.x, toward.z), gone = dead && heavy
      way.copy(toward)
      way.y += 0.12
      spray.burst(at, { way, count: (12 + 34 * hard + (dead ? 30 : 0) + (gone ? 60 : 0)) * scale, speed: 3.4 + 3 * hard, wide: gone ? 0.62 : 0.4, size: scale, lift: gone ? 2.6 : 1.2, pieces: gone ? 15 * scale : 0 })
      mist.puff(at, { way, count: gone ? 4 : dead ? 2 : 1, size: scale * (gone ? 1.25 : 0.6 + 0.4 * hard), speed: 1 + hard })
      const far = 0.35 + 0.7 * random(), last = dead ? (gone ? 1.7 : 1.35) : 1
      marks.splash(at.x + toward.x * far, at.z + toward.z * far, { size: (0.24 + 0.22 * hard) * scale * last, count: dead ? 2.6 : 0.6 + hard, drops: dead ? 9 : 3, way: flat, reach: 1.3 + 0.8 * hard })
      land(at, spot.copy(toward), { count: dead ? 3 : 1, size: scale * (gone ? 1.35 : 1) })
      near(at)
    },
    // Something full of it bursts, all around.
    burst(at, { size = 1, count = 110, speed = 4.6 } = {}) {
      if (!marks.level.amount) return
      const floor = elevation(at.x, at.z)
      spray.burst(at, { count, speed, wide: 0.92, size: size * 1.1, lift: 1.4 })
      mist.puff(at, { count: 4, size: size * 1.3 })
      if (floor > (layout.water ?? -Infinity)) marks.splash(at.x, at.z, { size: 0.62 * size, count: 3, drops: 9, reach: 1.7 * size })
      for (let i = 0; i < 5; i++) {
        const a = random() * 2 * PI
        land(at, spot.set(Math.sin(a), random() * 0.6 - 0.2, Math.cos(a)))
      }
      near(at, 1.5)
    },
    // at is where Cipe's eyes are, speed how fast he goes and air how far he
    // is off the ground.
    update(dt, at, speed = 0, air = 0) {
      Object.assign(head, { x: at.x, y: at.y, z: at.z })
      if (dt > 0) {
        boots.update(at, speed, air)
        spray?.update(dt)
        mist?.update(dt)
        lens?.update(dt)
      }
      const changed = marks.update(dt)
      stains?.update(marks.list, at, changed)
      onWalls?.update(marks.list)
    },
    // Nothing left of it.
    clear() {
      marks.clear()
      spray?.clear()
      mist?.clear()
      lens?.clear()
      boots.clean()
    },
    dispose() {
      stains?.dispose()
      onWalls?.dispose()
      spray?.dispose()
      mist?.dispose()
      lens?.clear()
    },
  }
}
