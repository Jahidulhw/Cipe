import { MathUtils, Vector3 } from 'three'
import { clownHunt as h, combat, escape } from '../config.js'
import { createClown } from '../clown/rig.js'
import { navigation } from '../world/monsters.js'
import { collide, nextStep, segmentClear } from '../world/space.js'
import { createVoice } from '../guide/voice.js'
import { guide } from '../guide/settings.js'
import { createCloseUp } from '../story/scare.js'
import { truck } from './settings.js'

const gap = (a, b) => Math.hypot(a.x - b.x, a.z - b.z)

// Choose reachable ground, well inside the fence. If the random samples
// miss (especially in a corner), keep the distance guarantee.
function site(layout, from, [near, far], random, avoid = [], away = null, accept = null) {
  const { grid, reach, terrain } = layout
  function candidate(i) {
    if (!Number.isFinite(reach[i])) return
    const p = grid.centre(i), d = gap(p, from)
    // A retreat should not take him straight through the player.
    if (away && (p.x - away.x) * (away.x - from.x) + (p.z - away.z) * (away.z - from.z) <= 0) return
    if (d >= near && d <= far && terrain.edge(p.x, p.z) >= h.edge &&
        avoid.every(actor => gap(actor, p) >= h.edge) && (!accept || accept(p, d))) return p
  }
  for (let n = 0; n < h.tries; n++) {
    const p = candidate(Math.floor(random() * reach.length))
    if (p) return p
  }
  for (let i = 0; i < reach.length; i++) {
    const p = candidate(i)
    if (p) return p
  }
}

export function createHunt({ renderer, trip, bodies, scene, layout, look, random, sounds, speaker, say }) {
  const head = new Vector3()
  const line = 'clown-call'
  const voice = createVoice({ sounds, settings: {
    ...guide, voice: { ...guide.voice, ...h.call },
    lines: { [line]: h.call.line }, sounds: {},
  } })
  let nextCall, silent, lampAge
  const { boxes, terrain, half } = layout
  const { close, approach } = h
  const previous = new Vector3()
  let evaded, rushing, cut, relocated, emerge, retry, alerted, watching
  let beat, breath, leaning, sniffed, breathing
  const rig = createClown({
    ground: terrain.elevation,
    step(side, x, z) {
      if (time > close.silence) speaker.play('boot', { at: { x, y: terrain.elevation(x, z), z } })
    },
  })
  const { hide, glow } = rig.paint
  const shadow = rig.root.children.at(-1).material, shade = shadow.opacity
  hide.alphaHash = glow.alphaHash = true
  function appear(amount) {
    hide.opacity = glow.opacity = amount
    shadow.opacity = shade * amount
  }
  rig.root.visible = false
  rig.paint.uniforms.blood.value = truck.seat.stained
  scene.add(rig.root)
  const closeUp = renderer && createCloseUp(rig, renderer)
  let active = false, scare = 0, exposed = 0
  // He never occupies a collision slot or joins the damageable horde.
  const state = { x: 0, z: 0, yaw: 0, speed: 0 }
  let nav, index, time, goal, memory, rethink, light = false, shot, distance, retreat, clock = 0
  const area = { x: 0, z: 0 }

  const strays = []
  function wander(cipe) {
    const { notice, roam } = h.strays
    for (const m of strays) {
      if (m.dead) continue
      m.body.fade(MathUtils.smoothstep(Math.min(time, h.duration - time), 0, h.transition.toyFade))
      if (gap(m, cipe) <= notice) m.goal = null // use the normal attack and windup
      else if (!m.goal || gap(m, m.goal) < h.arrive) m.goal = site(layout, m, roam, random)
    }
  }

  // Projection onto the viewing direction, independent of pitch or camera mode.
  function facing(cipe, yaw, point) {
    return (cipe.x - point.x) * Math.sin(yaw) + (cipe.z - point.z) * Math.cos(yaw)
  }

  function evade(cipe, yaw) {
    evaded = true
    relocated = false
    cut = approach.cut
    retry = 0
    voice.stop()
    breathing?.stop()
    say('')
    goal = state.look = null
    memory = retreat = rethink = leaning = exposed = alerted = watching = 0
    state.hunch = state.kneel = state.speed = 0
    sniffed = false
    const { behind, side } = approach, s = Math.sin(yaw), c = Math.cos(yaw)
    speaker.play('giggle', { at: {
      x: cipe.x + behind * s + side * c, y: cipe.y, z: cipe.z + behind * c - side * s,
    }, speed: h.synth.giggleSpeed })
  }

  function disappear(dt, cipe, yaw, view) {
    cut = Math.max(0, cut - dt)
    const elapsed = approach.cut - cut
    const fade = 1 - MathUtils.smoothstep(elapsed, 0, approach.fade)
    appear(Math.min(hide.opacity, fade))
    // Move only when fully invisible. In a corner with the whole yard in
    // view, wait for a blind spot instead of spawning in the player's gaze.
    if (!fade && !relocated && (retry -= dt) <= 0) {
      const destination = site(layout, cipe, h.spawn, random, [], null,
        (p, d) => facing(cipe, yaw, p) < -approach.margin * d)
      retry = approach.retry
      if (destination) {
        Object.assign(state, destination)
        state.yaw = Math.atan2(cipe.x - state.x, cipe.z - state.z)
        distance = gap(state, cipe)
        area.x = cipe.x
        area.z = cipe.z
        relocated = true
        emerge = time + cut
        rig.update(0, state)
      } else distance = Infinity
    }
    const restore = MathUtils.smoothstep(elapsed, approach.cut - approach.fade, approach.cut)
    look.flashlight?.(cipe, view, light ? fade + restore : 0)
  }

  function walk(dt, speed) {
    let aim = goal
    if (!segmentClear(boxes, state.x, state.z, goal.x, goal.z, h.radius)) {
      const field = nav.route(goal, clock)
      if (field[nav.grid.index(state.x, state.z)] > 0) aim = nextStep(nav.grid, field, state.x, state.z) ?? goal
    }
    const dx = aim.x - state.x, dz = aim.z - state.z
    const turn = Math.atan2(dx, dz) - state.yaw
    state.yaw += MathUtils.damp(0, Math.atan2(Math.sin(turn), Math.cos(turn)), h.turn, dt)
    const step = Math.min(1, speed * dt / (Math.hypot(dx, dz) || 1))
    const { x, z } = state
    state.x += step * dx
    state.z += step * dz
    collide(state, h.radius, boxes, half)
    terrain.limit(state, h.radius)
    state.speed = Math.hypot(state.x - x, state.z - z) / dt
  }

  function pose(dt, cipe, yaw) {
    rig.update(dt, state)
    rig.eyes(head)
    if (!leaning && !rushing && time >= nextCall && time <= h.duration - voice.clip(line).length) {
      nextCall += h.call.interval
      const seconds = voice.say(line)
      say(voice.caption.says, seconds + guide.voice.hold)
    }
    voice.update(dt, head, cipe, yaw)
  }

  function proximity(dt, cipe, view) {
    const near = 1 - MathUtils.smoothstep(distance, close.touch, close.near)
    // A gradual sag and recovery, never switching the beam off.
    const dip = close.dim * near * (1 + Math.sin(time * close.flicker)) / 2
    look.flashlight?.(cipe, view, light ? 1 - dip : 0)
    beat -= dt
    breath -= dt
    if (time < close.silence) return
    // He can cross the whole audible range within a single breath.
    // Its panner already follows his head. Let its gain follow him too.
    if (breathing?.playing) breathing.to(near, h.close.ease)
    if (!near) return
    if (beat <= 0) {
      speaker.play('heartbeat', { volume: near })
      beat = MathUtils.lerp(...close.beat, near)
    }
    if (!silent && breath <= 0 && !leaning) {
      breathing = speaker.play('breath', { at: head, volume: near })
      breath = close.breath
    }
  }

  function inspect(dt, cipe) {
    leaning += dt
    state.speed = 0
    state.look = cipe
    state.yaw = Math.atan2(cipe.x - state.x, cipe.z - state.z)
    const bend = MathUtils.smoothstep(leaning, 0, close.lean) *
      (1 - MathUtils.smoothstep(leaning, close.sniff, close.leave))
    state.hunch = bend
    state.kneel = close.crouch * bend
    if (!sniffed && leaning >= close.sniff) {
      sniffed = true
      breathing?.stop()
      if (!silent) speaker.play('sniff', { at: head })
    }
    if (leaning >= close.leave) withdraw(cipe)
  }

  function withdraw(cipe) {
    state.look = null
    state.hunch = state.kneel = leaning = memory = 0
    sniffed = false
    retreat = close.retreat
    goal = site(layout, cipe, h.spawn, random, [], state) ?? site(layout, cipe, h.spawn, random)
    rethink = h.rethink
  }

  function catchPlayer() {
    voice.stop()
    breathing?.stop()
    say('')
    rig.root.visible = false
    distance = Infinity
    memory = leaning = 0
    // The close-up shares the rig's materials.
    appear(1)
    hide.color.setScalar(1)
    glow.color.setScalar(1)
    scare = escape.scare.duration
    speaker.play('scream', { volume: h.caught.scream })
    trip.caught?.(combat.health * h.caught.loss, h.caught.floor)
  }

  function stop() {
    for (const m of strays) {
      if (m.dead || !trip.list.includes(m)) continue
      m.dismissed = true
      trip.dismiss(m)
    }
    strays.length = 0
    active = false
    scare = 0
    breathing?.stop()
    voice.stop()
    rig.root.visible = false
    light = shot = false
    look.flashlight?.(null, null, 0)
  }

  return {
    state, rig, stop, voice, catchPlayer,
    tickScare(dt) { scare = Math.max(0, scare - dt) },
    prepare: pause => voice.prepare(pause, [line]),
    get distance() { return distance },
    get light() { return light },
    get finishing() { return rushing && (rig.root.visible || scare > 0) },
    // Block only steps into him during the short fade or a close encounter.
    // Backing away always works, even with a fence at the player's back.
    blocks(from, to) {
      if (!rig.root.visible || !hide.opacity) return false
      const d = gap(to, state)
      return d < approach.clearance && d < gap(from, state)
    },
    get inspecting() { return leaning > 0 },
    get tracking() { return memory > 0 },
    get scare() { return scare },
    draw(aspect) {
      if (scare > 0) closeUp?.(1 - scare / escape.scare.duration, aspect)
    },
    toggle() { if (active) light = !light },
    shot() { if (rig.root.visible) shot = true },
    click() {
      active = light = true
      lampAge = 0
      speaker.play('click')
    },
    illuminate(dt, { cipe, view }) {
      lampAge += dt
      look.flashlight?.(cipe, view, light ? MathUtils.smoothstep(lampAge, 0, h.transition.lampRise) : 0)
    },
    start(lap, cipe, lit = false, yaw = 0) {
      active = true
      exposed = scare = 0
      index = lap
      silent = index === h.search.length - 1
      nextCall = silent ? Infinity : h.call.first
      beat = breath = leaning = state.hunch = state.kneel = 0
      sniffed = false
      state.look = null
      memory = rethink = retreat = 0
      evaded = rushing = false
      relocated = true
      time = cut = emerge = alerted = watching = 0
      previous.copy(cipe)
      appear(0)
      hide.color.setScalar(approach.shade)
      glow.color.setScalar(approach.eyes)
      // Sweep the area where the hunt began, then the last reported
      // noise. Quiet movement never updates the search area.
      area.x = cipe.x
      area.z = cipe.z
      goal = null
      light = lit
      shot = false
      nav ??= navigation(layout, boxes, h.radius)
      const rim = site(layout, cipe, h.spawn, random, [], null, (p, d) => {
        const forward = facing(cipe, yaw, p) / d
        return forward >= approach.edge && forward <= h.lamp.inner &&
          segmentClear(boxes, p.x, p.z, cipe.x, cipe.z, 0, cipe.y)
      })
      Object.assign(state, rim ?? site(layout, cipe, h.spawn, random), { speed: 0 })
      distance = gap(state, cipe)
      state.yaw = Math.atan2(cipe.x - state.x, cipe.z - state.z)
      if (index) {
        bodies.restock()
        const { types, spawn, speed, health, damage, windup } = h.strays
        for (const type of types) {
          const spec = { ...truck.monsters[type], steady: true, speed, health, damage, windup }
          const at = site(layout, cipe, spawn, random, strays)
          strays.push(trip.place(type, at, bodies(type), { spec, stray: true }))
        }
        wander(cipe)
      }
      rig.root.visible = true
      rig.update(0, state)
    },
    update(dt, { cipe, yaw, view, pace = 0, sprinting }) {
      if (!active || dt <= 0) return
      time += dt
      clock += dt
      wander(cipe)
      if (!rig.root.visible) {
        scare = Math.max(0, scare - dt)
        look.flashlight?.(cipe, view, light ? 1 : 0)
        return
      }
      // Measure Cipe's part of the closing distance. His own footsteps
      // must never make him vanish while Cipe is standing still.
      const closing = (gap(previous, state) - gap(cipe, state)) / dt
      previous.copy(cipe)
      if (cut || !relocated) {
        disappear(dt, cipe, yaw, view)
        return
      }
      distance = gap(state, cipe)
      const last = h.duration + (rushing ? approach.extra : 0)
      appear(MathUtils.smoothstep(time - emerge, 0, approach.emerge) *
        MathUtils.smoothstep(last - time, 0, approach.vanish))
      const approaching = closing > approach.closing || (closing > 0 && distance < close.touch)
      if (!rushing && time < h.duration - approach.vanish && distance <= approach.radius && approaching &&
          segmentClear(boxes, state.x, state.z, cipe.x, cipe.z)) {
        if (!evaded) {
          evade(cipe, yaw)
          shot = false
          disappear(dt, cipe, yaw, view)
          return
        }
        rushing = true
        leaning = state.hunch = state.kneel = 0
        voice.stop()
        say('')
      }
      if (rushing) {
        goal = cipe
        if (distance <= close.touch && segmentClear(boxes, state.x, state.z, cipe.x, cipe.z)) {
          catchPlayer()
          return
        }
        proximity(dt, cipe, view)
        walk(dt, approach.rush)
        pose(dt, cipe, yaw)
        return
      }
      const heard = shot || (sprinting && pace > h.moving && distance < h.hearing)
      alerted = heard ? h.memory : alerted - dt
      const seen = light && segmentClear(boxes, state.x, state.z, cipe.x, cipe.z, 0, cipe.y)
      shot = false
      proximity(dt, cipe, view)
      retreat -= dt
      if (!index && distance <= h.keepAway && retreat <= 0) {
        // Keep the first encounter across the yard, even when baited.
        withdraw(cipe)
        retreat = h.rethink
      }
      if (retreat > 0) {
        walk(dt, index ? h.chase[index] : approach.retreatSpeed)
        pose(dt, cipe, yaw)
        return
      }
      const closeEnough = index && distance <= close.touch &&
        segmentClear(boxes, state.x, state.z, cipe.x, cipe.z)
      // A short warning at arm's length gives time to freeze. A shot
      // right under his nose is unmistakable. Never clip the last scream.
      if (closeEnough) {
        if (!heard && !light && pace <= h.moving) {
          exposed = 0
          inspect(dt, cipe)
        } else {
          exposed += dt
          if ((heard || exposed >= h.caught.grace) && time < h.duration - escape.scare.duration) {
            catchPlayer()
            return
          }
          state.speed = 0
        }
        pose(dt, cipe, yaw)
        return
      }
      exposed = 0
      if (leaning) withdraw(cipe)
      if (heard || seen) {
        // Snapshot the cue. Walking away in the dark leaves it behind.
        area.x = cipe.x
        area.z = cipe.z
        goal = area
        rethink = memory = h.memory
      } else {
        memory -= dt
        rethink -= dt
      }
      if (rethink <= 0 || gap(state, goal) < h.arrive) {
        goal = index ? site(layout, area, h.searchArea, random) : site(layout, state, h.wander, random)
        rethink = h.rethink
        memory = 0
      }
      // In the beam he watches from its edge. Noise draws him straight in,
      // and turning away lets him creep up from the side.
      const watched = seen && alerted <= 0 && distance >= approach.radius && distance <= h.keepAway &&
        facing(cipe, yaw, state) >= approach.edge * distance
      watching = watched ? watching + dt : 0
      if (watched && watching < approach.watch) {
        state.speed = 0
        state.look = cipe
      } else {
        state.look = null
        walk(dt, memory > 0 ? h.chase[index] : h.search[index])
      }
      pose(dt, cipe, yaw)
    },
    dispose() {
      stop()
      rig.dispose()
    },
  }
}
