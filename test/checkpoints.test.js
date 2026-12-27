import test from 'node:test'
import assert from 'node:assert/strict'
import { createSave, trialStorage } from '../src/world/save.js'
import { roomTask } from '../src/opening.js'
import { doorSong } from '../src/truck/index.js'
import { createScare } from '../src/story/scare.js'
import { coins } from '../src/config.js'

function memory() {
  const map = new Map()
  return { getItem: k => map.get(k) ?? null, setItem: (k, v) => map.set(k, v) }
}

test('the rain, warning and scare advance once, then the Armory becomes available back home', () => {
  const storage = memory(), reload = () => createSave(storage)
  reload().escapeAt('rain')
  assert.equal(reload().chapter, 'tour')
  assert.equal(reload().escape, 'rain')
  assert.ok(reload().carries)
  reload().escapeAt('run')
  let calls = 0
  function play() {
    const save = reload()
    const scare = createScare(() => { save.escapeAt('scared'); calls++ }, save.escape === 'scared')
    scare.update(.05, { x: 0, z: 1 }, 0, { x: 0, z: 0 })
    return scare.active
  }
  assert.equal(reload().escape, 'run')
  assert.ok(play())
  assert.equal(reload().escape, 'scared')
  assert.ok(!play())
  assert.equal(calls, 1)
  reload().escapeAt('')
  assert.equal(reload().chapter, 'truck')
  reload().updateArmory(0)
  assert.ok(reload().updateArmory(1000 * coins.installDelay))
})

test('the chime does not start again on reload or a truck retry', () => {
  const storage = trialStorage(memory(), 'song', false), reload = () => createSave(storage)
  let plays = 0
  const speaker = { play() { plays++; return { playing: true } }, update() {}, pause() {} }
  const camera = { position: {}, rotation: { y: 0 } }
  assert.equal(roomTask(reload(), false), 'Her song is playing outside...')
  doorSong(speaker, reload())(true, camera)
  doorSong(speaker, reload())(true, camera)
  reload().enterTruck()
  doorSong(speaker, reload())(true, camera)
  assert.equal(plays, 1)
  assert.equal(roomTask(reload(), false), 'Hold E at the door')
})

test('test jumps are isolated, reloadable, and never modify the regular game', () => {
  const tab = memory()
  const real = createSave(tab)
  real.deposit(37)
  for (const part of ['video', 'rain', 'song', 'truck', 'home', 'mirror', 'balloon', 'finale']) {
    const start = reload => createSave(trialStorage(tab, part, reload))
    const trial = start(false)
    if (part === 'video') assert.ok(!trial.opened && trial.inspected.length === 3)
    else assert.ok(trial.opened)
    if (part === 'rain') assert.equal(trial.chapter, 'tour')
    if (['song', 'truck'].includes(part)) assert.ok(trial.chapter === 'truck' && !trial.needsGun)
    if (['home', 'mirror', 'balloon', 'finale'].includes(part)) assert.equal(trial.chapter, 'finale')
    trial.deposit(2)
    assert.equal(start(true).coins, 2)
    assert.equal(start(false).coins, 0)
    assert.equal(createSave(tab).coins, 37)
  }
})

test('stale or invalid checkpoint data cannot relock an earned door', () => {
  for (const finale of ['ready', 'complete']) {
    const save = createSave({ getItem: () => JSON.stringify({ story: 'told', escape: 'run', homecoming: 'unknown', finale }) })
    assert.ok(!save.escape && !save.homecoming)
    assert.equal(save.chapter, finale === 'ready' ? 'finale' : 'free')
  }
})
