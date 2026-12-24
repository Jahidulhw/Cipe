import { createMarks } from './marks.js'
import { blood } from './settings.js'
import { shapesTexture } from './shapes.js'
import { createStains } from './stains.js'

// Everything blood does in one world. uniforms are the ones its ground is
// drawn with, or null if that world has no blood in it.
export async function createBlood({ renderer, uniforms, layout, level = blood.standard, low = false, pause }) {
  const marks = createMarks({ ground: layout.terrain.elevation, level: blood.levels[level] })
  const stains = uniforms?.stains ? createStains({ renderer, uniforms, shapes: await shapesTexture(pause), low }) : null
  if (!stains) marks.level = blood.levels.off
  return {
    marks,
    get level() { return marks.level },
    set level(name) {
      if (!stains) return
      marks.level = blood.levels[name]
      marks.clear()
    },
    // Someone's shadow on the ground, or null.
    shade: (...how) => stains?.shade(...how),
    // at is where Cipe is.
    update(dt, at) {
      const changed = marks.update(dt)
      stains?.update(marks.list, at, changed)
    },
    dispose() { stains?.dispose() },
  }
}
