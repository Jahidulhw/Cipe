import { Box3, Ray, Vector3 } from 'three'
import { furniture, morning, opening as timing } from './config.js'
import { lines } from './opening-lines.js'

export function roomTask(save, doorOpen) {
  if (doorOpen) return lines.enter
  if (save.chapter === 'tour') return lines.eco
  if (save.chapter === 'finale') return lines.finale
  if (save.chapter !== 'truck') return lines.door
  if (!save.armory) return lines.install
  return save.needsGun ? lines.equip : save.enteredTruck ? lines.door : lines.chase
}

const checks = Object.keys(lines.objects)
export function createOpening(save, multiplayer = false) {
  const saved = new Set(save.inspected)
  if (saved.has('lights')) saved.add('light') // earlier morning task saves
  const seen = new Set()
  for (const id of checks) {
    if (!saved.has(id)) break
    seen.add(id)
  }
  let phase = multiplayer || save.opened ? 'done' : seen.size === checks.length ? 'pc' : 'look'
  let waited = 0, played = 0, flickers = 0, glitched = 0, humming = 0, clip
  function finish() {
    phase = 'door'
    clip = null
  }
  return {
    get phase() { return phase },
    get locked() { return phase !== 'door' && phase !== 'done' },
    get reacting() { return humming >= 1 && humming < 4 },
    get watching() { return Boolean(clip?.running()) },
    seen: id => seen.has(id),
    get count() { return seen.size },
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
        // A late start still gets six seconds of playback. Only use the
        // click deadline while the player is waiting for video.
        const playing = clip.playing()
        if (playing) played += dt
        const left = playing ? timing.playing - played : timing.clicked - waited
        if (left <= 0) {
          phase = 'glitch'
          // A reload during the interruption must not ask for another video.
          save.finishOpening()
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

const ray = new Ray(), point = new Vector3()
export function lookingInMirror(camera) {
  ray.origin.copy(camera.position)
  camera.getWorldDirection(ray.direction)
  return Boolean(ray.intersectBox(glass, point)) && point.distanceTo(ray.origin) < morning.mirrorReach
}
