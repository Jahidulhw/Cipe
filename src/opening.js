import { Box3, Ray, Vector3 } from 'three'
import { furniture } from './config.js'
import { lines } from './opening-lines.js'

export function roomTask(save, doorOpen) {
  if (doorOpen) return lines.enter
  if (save.chapter === 'tour') return lines.eco
  if (save.chapter === 'finale') return lines.finale
  if (save.chapter !== 'truck') return lines.door
  if (!save.armory) return lines.install
  return save.needsGun ? lines.equip : lines.chase
}

const checks = Object.keys(lines.objects)
export function createOpening(save, multiplayer = false) {
  const seen = new Set(checks.filter(id => save.inspected.includes(id)))
  let phase = multiplayer || save.opened ? 'done' : seen.size === checks.length ? 'pc' : 'look'
  let elapsed = 0, started = false, clip
  function finish() {
    phase = 'door'
    clip = null
    save.finishOpening()
  }
  return {
    get phase() { return phase },
    get locked() { return phase !== 'door' && phase !== 'done' },
    get watching() { return Boolean(clip?.running()) },
    seen: id => seen.has(id),
    inspect(id) {
      if (phase !== 'look' || seen.has(id) || !checks.includes(id)) return false
      seen.add(id)
      save.inspect([...seen])
      if (seen.size === checks.length) phase = 'pc'
      return true
    },
    leavePC() {
      if (phase === 'pc') phase = 'noise'
    },
    approachDoor() {
      if (phase === 'pc') finish()
    },
    watch(video) {
      if (phase !== 'pc') return
      elapsed = 0
      started = false
      clip = video
    },
    update(dt, { focused, standing, away }) {
      if (phase === 'done') return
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

// Use the actual pillow bounds and the dimensions of the two fixed fixtures.
export function inspectionTarget(camera, pillow, opening) {
  if (opening.phase !== 'look') return null
  const { shelves: s, dresser: d } = furniture, m = d.mirror
  const ray = new Ray(camera.position, camera.getWorldDirection(new Vector3()))
  const boxes = {
    shelf: new Box3().setFromCenterAndSize(new Vector3(s.x, (s.bottom + s.top) / 2, s.z), new Vector3(s.d, s.top - s.bottom, s.w)),
    mirror: new Box3().setFromCenterAndSize(new Vector3(d.x, d.h + m.rise + m.h / 2, d.z + m.z), new Vector3(m.w, m.h, m.d)),
    pillow,
  }
  let nearest = 2.4, target = null
  for (const id of checks) {
    const hit = ray.intersectBox(boxes[id], new Vector3())
    if (hit && hit.distanceTo(ray.origin) < nearest) {
      nearest = hit.distanceTo(ray.origin)
      target = id
    }
  }
  return opening.seen(target) ? null : target
}
