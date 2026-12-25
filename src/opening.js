import { Box3, Ray, Vector3 } from 'three'
import { furniture, morning } from './config.js'
import { lines } from './opening-lines.js'

export function roomTask(save, doorOpen) {
  if (doorOpen) return lines.enter
  if (save.chapter === 'tour') return lines.eco
  if (save.chapter === 'finale') return lines.finale
  if (save.chapter !== 'truck') return lines.door
  if (!save.armory) return lines.install
  return save.needsGun ? lines.equip : lines.chase
}

const tasks = Object.keys(lines.tasks)
export function createOpening(save, multiplayer = false) {
  // Tasks are done in order, so the saved ones only count up to the first gap.
  const gap = tasks.findIndex(id => !save.inspected.includes(id))
  let count = gap < 0 ? tasks.length : gap
  let phase = multiplayer || save.opened ? 'done' : count === tasks.length ? 'pc' : 'tasks'
  let elapsed = 0, started = false, clip
  function finish() {
    phase = 'door'
    clip = null
    save.finishOpening()
  }
  function complete(id) {
    if (phase !== 'tasks' || tasks[count] !== id) return false
    count++
    save.inspect(tasks.slice(0, count))
    if (count === tasks.length) phase = 'pc'
    return true
  }
  return {
    get phase() { return phase },
    get locked() { return phase !== 'door' && phase !== 'done' },
    get watching() { return Boolean(clip?.running()) },
    // How many tasks are done, and the one to do now.
    get count() { return count },
    get task() { return phase === 'tasks' ? tasks[count] : null },
    complete,
    watch(video) {
      if (phase !== 'pc') return
      elapsed = 0
      started = false
      clip = video
    },
    update(dt, { focused, standing, away, lightOn, holding }) {
      if (phase === 'done') return
      if (phase === 'tasks') {
        if (lightOn) complete('lights')
        if (holding === 'pillow') complete('pillow')
        return
      }
      if (phase === 'door') {
        if (away) phase = 'done'
        return
      }
      if (phase === 'pc' && focused && clip?.running()) {
        // Count from playback, or from selection if the embed never starts.
        if (!started && clip.playing()) {
          started = true
          elapsed = 0
        }
        elapsed += dt
        if (elapsed >= 20) {
          phase = 'noise'
          clip.interrupt()
          clip = null
        }
      } else if (phase === 'noise' && standing) finish()
    },
  }
}

// Whether he is close to the mirror and looking at its glass.
const mirrorBox = new Box3()
const ray = new Ray()
const point = new Vector3()
export function mirrorInView(camera) {
  const { dresser: d } = furniture, m = d.mirror
  mirrorBox.min.set(d.x - m.w / 2, d.h + m.rise, d.z + m.z - m.d / 2)
  mirrorBox.max.set(d.x + m.w / 2, d.h + m.rise + m.h, d.z + m.z + m.d / 2)
  ray.origin.copy(camera.position)
  camera.getWorldDirection(ray.direction)
  return Boolean(ray.intersectBox(mirrorBox, point)) && point.distanceTo(ray.origin) < morning.mirrorReach
}
