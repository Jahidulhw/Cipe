import assert from 'node:assert/strict'
import { Group, PerspectiveCamera } from 'three'
import { createMarks } from '../src/blood/marks.js'
import { blood as bloodSettings } from '../src/blood/settings.js'
import { createActor } from '../src/clown/actor.js'
import { createEyes } from '../src/clown/eyes.js'
import { bay, player, world } from '../src/config.js'
import { createPlace } from '../src/guide/place.js'
import { guide } from '../src/guide/settings.js'
import { createBody, createTour } from '../src/guide/tour.js'
import { createVoice } from '../src/guide/voice.js'
import { createChapters, starts } from '../src/story/chapters.js'
import { createPosture } from '../src/story/posture.js'
import { createProps } from '../src/story/props.js'
import { createLayout } from '../src/world/layout.js'
import { createHorde } from '../src/world/monsters.js'
import { createRandom } from '../src/world/random.js'
import { nextStep } from '../src/world/space.js'
import { worlds } from '../src/worlds/index.js'

export const aeroBay = worlds.find(map => map.id === guide.tour.map)
export const wrap = angle => Math.atan2(Math.sin(angle), Math.cos(angle))
export const gap = (a, b) => Math.hypot(a.x - b.x, a.z - b.z)
const dt = 1 / 60

// Plays her story as someone would, at 60 frames a second and without sound.
// He follows her, and does what the game asks of him with E and the mouse.
// plan can say otherwise, each frame: where he looks, where he walks to and
// how fast, and whether he does as asked. from and until name parts, and
// gore is the blood setting. In the last part he runs home, and it ends there.
export async function play(plan = () => ({}), { stop = 200, after = false, each, from = null, until = 'ledge', seed = 5, gore = bloodSettings.standard } = {}) {
  const layout = createLayout(seed, 0, aeroBay)
  const place = createPlace(layout)
  const voice = createVoice({ load: async () => null })
  await voice.prepare()
  const body = createBody(), posture = createPosture(), palms = new Group()
  const scene = { add() {} }, music = { hushed: false, hush(on = true) { this.hushed = on } }
  // Sounds, by name: how often each was played, and whether it still goes on.
  const heard = {}
  const speaker = { play(name, { loop } = {}) {
    const sound = heard[name] ??= { times: 0, on: false }
    sound.times++
    sound.on = Boolean(loop)
    return { get playing() { return sound.on }, to() {}, bend() {}, stop() { sound.on = false } }
  } }
  const actor = createActor({ scene, ground: place.elevation, speaker, seed })
  const marks = createMarks({ ground: place.elevation, level: bloodSettings.levels[gore] })
  const blood = { marks, level: marks.level, shade() {} }
  const his = { stains: 0 } // how much of it is on his hands
  const eyes = createEyes(layout), view = new PerspectiveCamera(69, 16 / 9, 0.1, world.far)
  const props = createProps({ scene, sounds: null, place, palms: () => palms, music, actor, eyes, speaker, blood, stain(level) { his.stains = level } })
  props.her = { fade: { value: 0 }, shade: { value: 0 } }
  // What the game does for the last part.
  const horde = createHorde({ layout, rng: createRandom(seed) })
  const trip = props.trip = {
    layout, door: layout.door, targets: [], turned: 0, opened: false, hits: 0,
    turn(how) { Object.assign(this, { how, turned: this.turned + 1 }) },
    open() { this.opened = true },
    spawn: type => horde.spawn(cipe, () => false, type),
    place: (type, at, drawn) => horde.place(type, at, cipe, drawn),
    get alive() { return horde.list.filter(m => Number.isFinite(m.health)).length },
  }
  // The way home from where he is, a few steps ahead.
  function homeward() {
    let step = cipe
    for (let i = 0; i < 4 && step; i++) step = nextStep(layout.grid, layout.reach, step.x, step.z)
    return !step || gap(cipe, layout.door) < 8 ? layout.door : step
  }
  const tour = createTour({ place, voice, body, chapters: createChapters(props), from })
  const { her } = tour
  const cipe = { x: 0, y: player.eyeHeight, z: bay.entrance.z - world.door.clearance }
  if (from) {
    tour.stage.put(...starts[from].her)
    ;[cipe.x, cipe.z] = starts[from].him
    body.hands = starts[from].hands ?? null
  }
  const lines = [], scenes = [], parts = [], asked = []
  // Her footprints, so he follows her around things instead of into them.
  let trail = []
  const follow = () => {
    if (!trail.length || gap(her, trail.at(-1)) > 0.5) trail.push({ x: her.x, z: her.z })
    const nearest = trail.reduce((best, p, i) => (gap(p, cipe) < gap(trail[best], cipe) + 0.01 ? i : best), 0)
    trail = trail.slice(nearest)
    return trail[Math.min(1, trail.length - 1)]
  }
  let yaw = 0, pitch = 0, time = 0, falls = 0, farthest = 0, ready = 0, moving = false
  while (time < stop && (after || !tour.done) && tour.part !== until) {
    time += dt
    const near = gap(her, cipe)
    // What he would do by himself.
    const { scene } = tour
    const own = {
      look: time > 2.4 || from ? tour.head() : null, speed: world.walk, obey: true,
      to: scene !== 'peek' && near > (scene === 'ledge' || scene === 'flower' ? 1.4 : 2.4) ? her : null,
    }
    const crumb = follow()
    if (own.to && near > 1.2) own.to = crumb
    if (scene === 'carried') own.to = own.look = { ...place.wall(her.x, -2.2), y: place.sea + 1 }
    else if (body.key === 'Click') own.look = { x: cipe.x + 4, y: cipe.y - 5.5, z: cipe.z - 30 }
    else if (scene === 'stones' && !body.hands) own.to = gap(cipe, place.pebbles) > 1.2 ? place.pebbles : null
    else if (scene === 'bench' && !body.seat) own.to = gap(cipe, place.bench.at(0.45, 0.6)) > 0.5 ? place.bench.at(0.45, 0.6) : null
    if (body.seat && scene !== 'walk') own.to = null // he sits until she sets off
    if (scene === 'turn') Object.assign(own, { to: homeward(), look: { ...homeward(), y: cipe.y - 0.4 }, speed: world.walk * 1.3 })
    const { look, to, speed, skip, obey } = { ...own, ...plan({ tour, her, cipe, time, near, body, place }) }
    if (look) {
      const dx = look.x - cipe.x, dz = look.z - cipe.z, turn = 4 * dt
      yaw += Math.max(-turn, Math.min(turn, wrap(Math.atan2(-dx, -dz) - yaw)))
      pitch += (Math.atan2(look.y - cipe.y, Math.hypot(dx, dz)) - pitch) * 0.1
    }
    // Where her story puts him, or pushes him.
    if (body.put) {
      Object.assign(cipe, { x: body.put.x, z: body.put.z })
      posture.drop(body.put.low ?? 0)
    }
    if (body.shove) {
      cipe.x += body.shove.x
      cipe.z += body.shove.z
    }
    body.put = body.shove = null
    // The keys, as the game would pass them on.
    if (body.ask && asked.at(-1) !== body.ask) asked.push(body.ask)
    ready = body.ask ? ready + dt : 0
    const press = obey && ready > 0.7
    body.pressed = press && body.key === 'E'
    body.clicked = press && body.key === 'Click'
    body.down = press && body.share !== null
    if ((body.pressed || body.clicked) && !body.down) ready = 0
    const left = to && !body.still && !posture.busy ? gap(to, cipe) : 0
    moving = Boolean(to) && gap(to, cipe) > 0.1
    body.moving = moving
    if (body.seat && posture.sit === 1 && moving) body.seat = null
    if (left > 0.1) {
      const pace = speed * body.pace * dt
      cipe.x += (to.x - cipe.x) / left * pace
      cipe.z += (to.z - cipe.z) / left * pace
      place.clear(cipe)
    }
    const eye = posture.update(dt, body, cipe, place.elevation)
    cipe.y = place.elevation(cipe.x, cipe.z) + eye
    Object.assign(body.arms, { x: cipe.x - 0.4 * Math.sin(yaw), y: cipe.y - 0.35, z: cipe.z - 0.4 * Math.cos(yaw), yaw })
    if (skip) tour.skip()
    const falling = her.trip !== null
    if (parts.at(-1) !== tour.part) parts.push(tour.part)
    if (tour.part === 'turn') {
      view.position.set(cipe.x, cipe.y, cipe.z)
      view.rotation.set(pitch, yaw, 0, 'YXZ')
      props.camera = view
      horde.update(dt, { player: cipe, hurt() { trip.hits++ } })
    }
    tour.update(dt, cipe, { ...cipe, dx: -Math.sin(yaw) * Math.cos(pitch), dy: Math.sin(pitch), dz: -Math.cos(yaw) * Math.cos(pitch) })
    props.update(dt, cipe)
    marks.update(dt)
    actor.update(dt, cipe)
    voice.update(dt, tour.head(), cipe, yaw)
    if (!falling && her.trip !== null) falls++
    if (scenes.at(-1) !== tour.scene) scenes.push(tour.scene)
    const id = voice.speaking ? voice.caption.id : null
    if (id && lines.at(-1)?.id !== id) lines.push({ id, name: tour.name, mood: her.mood, time, part: tour.part })
    if (tour.scene === 'walk') farthest = Math.max(farthest, gap(her, cipe))
    for (const value of [her.x, her.z, her.yaw, her.speed, her.lean, her.hop, her.base]) assert.ok(Number.isFinite(value), `${tour.scene} at ${time.toFixed(1)}`)
    each?.({ tour, her, cipe, voice, time, body, posture, props, palms, place, yaw, pitch, actor, music, marks, his, horde, trip, heard, view, eyes })
    if (trip.opened && gap(cipe, layout.door) < 0.7) break
  }
  return { tour, her, cipe, voice, place, body, layout, time, lines, scenes, parts, asked, falls, farthest, ids: lines.map(line => line.id) }
}
