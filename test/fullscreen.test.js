import test from 'node:test'
import assert from 'node:assert/strict'
import { createFullscreen } from '../src/fullscreen.js'

function page({ enabled = true, request } = {}) {
  const log = [], doc = new EventTarget()
  const change = element => { doc.fullscreenElement = element; doc.dispatchEvent(new Event('fullscreenchange')) }
  doc.fullscreenEnabled = enabled
  doc.fullscreenElement = null
  doc.documentElement = { requestFullscreen: request ?? (async () => { log.push('enter'); change(doc.documentElement) }) }
  doc.exitFullscreen = async () => { log.push('exit'); change(null) }
  const keyboard = { lock: async keys => { log.push('lock ' + keys) }, unlock: () => { log.push('unlock') } }
  return { doc, log, change, keyboard, screen: createFullscreen({ doc, keyboard }) }
}

test('full screen is requested at once, keeps Esc for the game, and gives it back on the way out', () => {
  const { screen, log } = page()
  screen.enter()
  assert.deepEqual(log, ['enter', 'lock Escape'])
  screen.enter()
  assert.equal(log.length, 2, 'already full screen')
  screen.leave()
  assert.deepEqual(log.slice(2), ['exit', 'unlock'])
  assert.equal(screen.on, false)
})

test('a video in full screen keeps its own Esc, and the game takes it back afterwards', () => {
  const { doc, change, log, screen } = page()
  screen.enter()
  change({ tagName: 'IFRAME' })
  assert.equal(log.at(-1), 'unlock')
  change(doc.documentElement)
  assert.equal(log.at(-1), 'lock Escape')
})

test('blocked or missing full screen never throws or leaves a rejection behind', async () => {
  const failures = []
  const note = error => failures.push(error)
  process.on('unhandledRejection', note)
  page({ request: async () => { throw new TypeError('blocked') } }).screen.enter()
  page({ request: () => { throw new TypeError('blocked') } }).screen.enter()
  const none = page({ enabled: false })
  none.screen.enter()
  assert.equal(none.screen.supported, false)
  assert.deepEqual(none.log, [])
  const { doc } = page()
  const old = createFullscreen({ doc, keyboard: undefined })
  old.enter()
  old.leave()
  await new Promise(resolve => setTimeout(resolve, 5))
  process.off('unhandledRejection', note)
  assert.deepEqual(failures, [])
})
