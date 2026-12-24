import { Vector3 } from 'three'
import { createBalloon } from './balloon.js'
import { createClown } from './rig.js'

// The clown himself, with his balloon, in a world. The scenes say where he is
// and what he does. This draws him there and makes his sounds.
export function createActor({ scene, ground, speaker, seed = 1 }) {
  const palm = new Vector3(), chest = { x: 0, y: 0, z: 0 }, eye = new Vector3()
  // loud is how much his shoes and the toy in his back can be heard.
  const state = { x: 0, z: 0, yaw: 0, speed: 0, look: eye, hold: 1, wave: 0, reach: 0, loud: 0, toy: 0 }
  let shown = false, onStep = null, toy = null, frames = 0, carried = true, loose = null, watching = null
  const rig = createClown({
    build: 'tall', ground, seed,
    step(side, x, z, yaw) {
      const y = ground(x, z)
      if (state.loud) speaker?.play('squeak', { at: { x, y, z }, volume: state.loud, speed: 0.86 + 0.12 * Math.random() })
      onStep?.(side, x, y, z, yaw)
    },
  })
  const balloon = createBalloon()
  scene.add(rig.root, balloon.object)
  const show = on => {
    rig.root.visible = on
    balloon.object.visible = (on && carried) || Boolean(loose)
  }
  // Drawn a few times under the ground first, so he is ready when he is needed.
  const under = -40
  rig.root.traverse(node => { node.frustumCulled = false })

  function sounds() {
    if (state.toy > 0 && !toy?.playing) toy = speaker?.play('toy', { at: chest, loop: true, volume: state.toy, rise: 1.2 }) ?? null
    if (toy && state.toy !== toy.volume) {
      if (state.toy > 0) toy.to(state.toy, 0.4)
      else toy.stop(0.12)
      toy.volume = state.toy
    }
  }
  return {
    state, rig, balloon, chest,
    get shown() { return shown },
    get carries() { return carried },
    set onStep(does) { onStep = does },
    // Stand here at once, facing this way.
    appear(x, z, yaw, manner = {}) {
      Object.assign(state, { speed: 0, wave: 0, reach: 0, loud: 0, toy: 0, size: 1 }, manner, { x, z, yaw })
      Object.assign(chest, { x, y: ground(x, z) + 1.9, z })
      shown = true
      show(true)
      rig.update(0.5, state)
      if (carried) balloon.place(...rig.palm(1, palm).add({ x: 0, y: 1.5, z: 0 }).toArray())
    },
    vanish() {
      shown = false
      state.toy = state.loud = 0
      sounds()
      show(false)
    },
    // The toy in his back runs down and stops.
    windDown(seconds) {
      toy?.bend(0.3, seconds)
      toy?.stop(seconds)
      toy = null
      state.toy = 0
    },
    // It floats off from here with this flow of air, or he has it again.
    release(from, flow = { x: 0, y: 0.3, z: 0 }) {
      carried = false
      state.hold = 0
      loose = flow
      balloon.place(from.x, from.y, from.z)
      show(shown)
    },
    take() {
      carried = true
      loose = null
      state.hold = 1
      show(shown)
    },
    // It is gone. Returns where it was.
    burst() {
      carried = false
      loose = null
      state.hold = 0
      show(shown)
      return balloon.position.clone()
    },
    get flow() { return loose },
    // Look at whatever where() returns, or at Cipe again.
    watch(where) { watching = where },
    // Turn and walk towards a place at this speed.
    walk(dt, to, speed) {
      const goal = Math.atan2(to.x - state.x, to.z - state.z), turn = Math.atan2(Math.sin(goal - state.yaw), Math.cos(goal - state.yaw))
      state.yaw += turn * (1 - Math.exp(-3 * dt))
      state.speed = speed
      state.x += Math.sin(state.yaw) * speed * dt
      state.z += Math.cos(state.yaw) * speed * dt
    },
    // seen is what he looks at: Cipe's face.
    update(dt, seen) {
      eye.copy(watching?.() ?? seen)
      if (frames < 4) {
        frames++
        show(true)
        rig.update(dt, state)
        if (loose) balloon.update(dt, null, loose)
        else balloon.update(dt, rig.palm(1, palm))
        if (!shown) rig.root.position.y = balloon.object.position.y = under
        if (frames === 4) {
          rig.root.traverse(node => { node.frustumCulled = true })
          balloon.object.position.y = 0
          show(shown)
        }
        return
      }
      Object.assign(chest, { x: state.x, y: ground(state.x, state.z) + 1.9, z: state.z })
      sounds()
      if (loose) balloon.update(dt, null, loose)
      if (!shown) return
      rig.update(dt, state)
      if (carried) balloon.update(dt, rig.palm(1, palm))
    },
    dispose() {
      toy?.stop()
      rig.dispose()
      balloon.dispose()
    },
  }
}
