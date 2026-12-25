import test from 'node:test'
import assert from 'node:assert/strict'
import { memoryScore } from './score.js'

test('memory score waits for entry, ducks for Pip and stops before the ending piano', () => {
  const track = { paused: true, async play() { this.paused = false }, pause() { this.paused = true } }
  const score = memoryScore(track)
  score.pause(false)
  assert.ok(track.paused && track.loop)
  score.start()
  score.update(2, true, false)
  const level = track.volume
  assert.ok(!track.paused && level > 0)
  score.update(1, true, true)
  assert.ok(track.volume < level)
  score.pause(true)
  assert.ok(track.paused)
  score.pause(false)
  assert.ok(!track.paused)
  score.update(2, false, false)
  score.pause(false)
  assert.ok(track.paused)
  score.start()
  score.leave()
  assert.ok(track.paused)
})
