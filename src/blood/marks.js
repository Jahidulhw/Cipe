import { MathUtils } from 'three'
import { blood } from './settings.js'
import { cells } from './shapes.js'

const { lerp, smoothstep } = MathUtils
const { cos, floor, max, min, PI, sin, sqrt } = Math

// Every mark there is: where it lies, how big it has got and how much is left
// of it. There are never more than the cap. A mark is on the ground, or on a
// wall if it has a normal. ground(x, z) is the height of the floor.
export function createMarks({ ground = () => 0, random = Math.random, spec = blood.marks, level = blood.levels[blood.standard] } = {}) {
  const list = [] // oldest first
  let changed = true // since the last update
  const pick = kind => cells[kind][floor(random() * cells[kind].length)]

  // kind is one of the shapes, or 'press' for flattened grass. wide and long
  // are half its size. It grows from `from` of that over `grow` seconds.
  function add(kind, x, z, { y = ground(x, z), yaw = random() * 2 * PI, wide = 0.3, long = wide, strength = 1, from = 1, grow = 0, cell = null, normal = null, keep = false } = {}) {
    if (kind !== 'press' && !level.amount) return null
    // The oldest go first, and there is always one to use again.
    if (list.length >= spec.most) list.splice(max(0, list.findIndex(mark => !mark.keep)), 1)
    const mark = { kind, cell: kind === 'press' ? -1 : cell ?? pick(kind), x, y, z, yaw, wide, long, strength, from, grow, normal, keep, age: 0, going: 0, left: 1, size: from }
    list.push(mark)
    changed = true
    return mark
  }

  return {
    list, add,
    get level() { return level },
    set level(to) { level = to },
    // Where it hits the ground: a few big marks, and drops around them. way
    // is the direction it flies in, if any.
    splash(x, z, { size = 0.6, count = 1, drops = 6, way = null, reach = 1.2 } = {}) {
      const { amount, big } = level
      for (let i = 0; i < Math.round(count * amount + 0.49 * (amount > 0)); i++) {
        const a = way === null ? random() * 2 * PI : way + (random() - 0.5) * 1.1, far = i ? size * (0.5 + random()) : 0
        const wide = size * big * lerp(0.75, 1.15, random())
        add('splat', x + sin(a) * far, z + cos(a) * far, { wide, from: 0.72, grow: 0.12 })
      }
      for (let i = 0; i < Math.round(drops * amount); i++) {
        const a = way === null ? random() * 2 * PI : way + (random() - 0.5) * 1.3, far = size * 0.6 + reach * sqrt(random()), wide = big * lerp(0.025, 0.085, random() ** 2)
        add('drop', x + sin(a) * far, z + cos(a) * far, { wide, long: wide * lerp(1, 1.7, random()), yaw: a })
      }
    },
    // It spreads slowly.
    pool(x, z, { size = 0.6, seconds = 8, ...rest } = {}) {
      const wide = size * level.big
      return add('pool', x, z, { wide, long: wide * lerp(0.8, 1.1, random()), from: 0.22, grow: seconds, ...rest })
    },
    // Lying in the grass, or walking through it, flattens it.
    press: (x, z, { yaw = 0, wide = 0.4, long = 0.7, keep = false, strength = 1 } = {}) => add('press', x, z, { yaw, wide, long, keep, strength }),
    // A sole, left (1) or right (-1), pointing along yaw.
    print(kind, side, x, z, yaw, { wide, long, strength }) {
      return add(kind, x, z, { yaw, wide, long, strength, cell: cells[kind][side < 0 ? 0 : 1] })
    },
    // Is there blood right here? How much, from 0 to 1.
    under(x, z) {
      let most = 0
      for (const mark of list) {
        if (mark.kind === 'press' || mark.kind === 'boot' || mark.normal) continue
        const r = 0.62 * max(mark.wide, mark.long) * mark.size
        const d = ((mark.x - x) ** 2 + (mark.z - z) ** 2) / (r * r)
        if (d < 1) most = max(most, (1 - d) * 1.6 * mark.left * mark.strength)
      }
      return min(1, most)
    },
    // Returns whether any of them look different now.
    update(dt) {
      const crowd = list.length - (spec.most - spec.spare)
      for (const [i, mark] of list.entries()) {
        mark.age += dt
        const size = mark.grow ? lerp(mark.from, 1, 1 - (1 - min(1, mark.age / mark.grow)) ** 2.2) : 1
        if (size !== mark.size) { mark.size = size; changed = true }
        if (!mark.keep && (i < crowd || mark.age > spec.life || mark.going)) {
          mark.going += dt
          mark.left = 1 - smoothstep(mark.going, 0, spec.fade)
          changed = true
        }
      }
      for (let i = list.length - 1; i >= 0; i--) if (list[i].left <= 0) list.splice(i, 1)
      const was = changed
      changed = false
      return was
    },
    clear() {
      list.length = 0
      changed = true
    },
  }
}
