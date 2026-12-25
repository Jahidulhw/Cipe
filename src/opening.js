import { Box3, Ray, Vector3 } from 'three'
import { furniture, opening as timing } from './config.js'
import { lines } from './opening-lines.js'

export function roomTask(save, doorOpen) {
  if (doorOpen) return lines.enter
  if (save.chapter === 'tour') return lines.eco
  if (save.chapter === 'finale') return lines.finale
  if (save.chapter !== 'truck') return lines.door
  if (!save.armory) return lines.install
  return save.needsGun ? lines.equip : lines.chase
}

const checks = ['light', 'mirror', 'pillow']
export function createOpening(save, multiplayer = false) {
  const seen = new Set()
  for (const id of checks) {
    if (!save.inspected.includes(id)) break
    seen.add(id)
  }
  let phase = multiplayer || save.opened ? 'done' : seen.size === checks.length ? 'pc' : 'look'
  let waited = 0, played = 0, flickers = 0, glitched = 0, humming = 0, clip
  function finish() {
    phase = 'door'
    clip = null
    save.finishOpening()
  }
  return {
    get phase() { return phase },
    get locked() { return phase !== 'door' && phase !== 'done' },
    get reacting() { return humming >= 1 && humming < 4 },
    get watching() { return Boolean(clip?.running()) },
    seen: id => seen.has(id),
    get next() { return checks[seen.size] },
    inspect(id) {
      if (phase !== 'look' || id !== checks[seen.size]) return false
      seen.add(id)
      save.inspect([...seen])
      if (seen.size === checks.length) phase = 'pc'
      return true
    },
    watch(video) {
      if (phase !== 'pc') return
      waited = played = flickers = 0
      clip = video
    },
    update(dt, { focused, standing, away, audible }) {
      if (phase === 'done') return
      if (audible && (phase === 'noise' || phase === 'door')) humming += dt
      if (phase === 'door') {
        if (away) phase = 'done'
        return
      }
      if (phase === 'pc' && focused && clip?.running()) {
        waited += dt
        if (clip.playing()) played += dt
        const left = Math.min(timing.playing - played, timing.clicked - waited)
        if (left <= 0) {
          phase = 'glitch'
          clip.interrupt()
        } else if (left <= timing.flickers[flickers]) {
          flickers++
          clip.flicker()
        }
      } else if (phase === 'glitch') {
        glitched += dt
        if (glitched >= timing.glitch) {
          phase = 'noise'
          clip.restore()
          clip = null
        }
      } else if (phase === 'noise' && standing) finish()
    },
  }
}

const { dresser } = furniture
const mirror = dresser.mirror
const glass = new Box3().setFromCenterAndSize(
  new Vector3(dresser.x, dresser.h + mirror.rise + mirror.h / 2, dresser.z + mirror.z),
  new Vector3(mirror.w, mirror.h, mirror.d),
)

export function lookingInMirror(camera) {
  const ray = new Ray(camera.position, camera.getWorldDirection(new Vector3()))
  const hit = ray.intersectBox(glass, new Vector3())
  return Boolean(hit && hit.distanceTo(ray.origin) < 2.4)
}
