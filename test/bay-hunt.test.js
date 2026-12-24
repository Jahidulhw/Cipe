import test from 'node:test'
import assert from 'node:assert/strict'
import { setImmediate } from 'node:timers/promises'
import { PlaneGeometry, Vector3 } from 'three'
import { bay } from '../src/config.js'
import { createSounds } from '../src/worlds/aero-bay/sounds.js'
import { createInterference } from '../src/worlds/aero-bay/corruption.js'
import { fractureGeometry } from '../src/worlds/aero-bay/fracture.js'

function audioHarness(t, decode = async url => ({ url, duration: 48 })) {
  const events = []
  t.mock.method(globalThis,'fetch',async url => ({ ok:true, arrayBuffer:async () => url }))
  const ctx = {
    currentTime:0,
    decodeAudioData: decode,
    createGain: () => ({ gain:{}, connect() {}, disconnect() {} }),
    createBufferSource: () => ({
      connect() {}, disconnect() {},
      start(at, offset) { events.push(['play',this.buffer.url,offset]) },
      stop() { events.push(['stop',this.buffer.url]) },
    }),
  }
  const music = createSounds({ ready: () => ctx, warn: () => events.push(['warn']) })
  return { events, ctx, music }
}

test('Bay music waits for entry, hard cuts once and resumes inside the chase loop', async t => {
  const { events, ctx, music } = audioHarness(t)
  const { day, hunt } = bay.music
  await setImmediate()
  assert.deepEqual(events,[])
  music.enter()
  await setImmediate()
  ctx.currentTime = 12
  music.hunt()
  music.hunt()
  assert.deepEqual(events,[['play',day.url,0],['stop',day.url],['play',hunt.url,0]])
  ctx.currentTime += hunt.loopEnd + 3
  music.pause(true)
  ctx.currentTime += 20
  music.pause(false)
  music.dispose()
  assert.deepEqual(events.slice(3),[['stop',hunt.url],['play',hunt.url,hunt.loopStart+3],['stop',hunt.url]])
})

test('late decoding cannot bring daylight back or play after leaving the Bay', async t => {
  const pending = new Map()
  const { events, music } = audioHarness(t,url=>new Promise(resolve=>pending.set(url,resolve)))
  music.enter()
  await setImmediate()
  music.hunt()
  pending.get(bay.music.day.url)({ duration:18 })
  await setImmediate()
  music.dispose()
  pending.get(bay.music.hunt.url)({ duration:48 })
  await setImmediate()
  assert.deepEqual(events,[['warn']])
})

test('shattering splits shared vertices and every face turns around its own center', () => {
  const plane = new PlaneGeometry()
  const pieces = fractureGeometry(plane)
  assert.equal(pieces.index,null)
  assert.ok(plane.index)
  const { pivot, position } = pieces.attributes
  assert.equal(pivot.count,6)
  for (let i=0;i<pivot.count;i+=3) {
    const center = new Vector3()
    for (let j=i;j<i+3;j++) center.add(new Vector3().fromBufferAttribute(position,j))
    center.divideScalar(3)
    for (let j=i;j<i+3;j++) assert.ok(center.distanceTo(new Vector3().fromBufferAttribute(pivot,j))<1e-6)
  }
})

test('the Bay leaves daylight untouched and preserves the bedroom mask during the hunt', () => {
  const draws = [], frames = [], released = []
  let width = 1280
  const renderer = {
    autoClear:true,
    getDrawingBufferSize(size) { size.set(width,720) },
    copyFramebufferToTexture(frame) {
      if (!frames.includes(frame)) frame.addEventListener('dispose',()=>released.push(frame))
      frames.push(frame)
    },
    render(mesh) {
      assert.equal(this.autoClear,false)
      draws.push(mesh.material.stencilWrite)
    },
  }
  const elapsed = { value:-1 }
  const pass = createInterference(renderer,{elapsed})
  pass.draw(false)
  assert.equal(frames.length,0)
  elapsed.value = 0
  pass.draw(false)
  pass.draw(true)
  assert.equal(frames[0],frames[1])
  width = 1440
  pass.draw(false)
  assert.equal(frames[2].image.width,width)
  assert.deepEqual(draws,[false,true,false])
  assert.equal(renderer.autoClear,true)
  assert.deepEqual(released,[frames[0]])
  pass.dispose()
  assert.deepEqual(released,[frames[0],frames[2]])
})
