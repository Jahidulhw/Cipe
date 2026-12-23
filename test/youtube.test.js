import test from 'node:test'
import assert from 'node:assert/strict'
import { readFile } from 'node:fs/promises'
import { playback } from '../src/apps/youtube-player.js'
import { channel, tabs, videos } from '../src/apps/youtube-videos.js'
import { computer } from '../src/config.js'

const validId = /^[\w-]{11}$/

test('the app holds every video on Cipe\'s channel, each once, with a valid ID and a title', () => {
  assert.equal(channel.handle, '@cipewastaken')
  assert.equal(tabs.videos.length + tabs.live.length + tabs.shorts.length, 1019, 'the channel lists 1,019 videos')
  assert.equal(videos.length, 1019)
  assert.equal(new Set(videos.map(video => video.id)).size, videos.length)
  for (const { id, title } of videos) {
    assert.ok(validId.test(id), id)
    assert.ok(title.trim(), id)
  }
})

test('only his channel plays: no link box, and titles go in as text, never markup', async () => {
  const source = await readFile(new URL('../src/apps/youtube.app.js', import.meta.url), 'utf8')
  assert.ok(!/paste|videoId\(/i.test(source), 'no way to play another video')
  assert.ok(!/innerHTML\s*=\s*[^\s`]/.test(source), 'no markup built from data')
})

function player(state, volume = 80) {
  const calls = []
  const api = {
    getPlayerState: () => state,
    getVolume: () => volume,
    setVolume(value) { volume = value; calls.push(value) },
    playVideo() { state = 1; calls.push('play') },
    pauseVideo() { state = 2; calls.push('pause') },
  }
  return { ...playback(api), calls }
}

test('docking lowers volume once, game pause suspends playback, returning restores the chosen volume', () => {
  const { update, calls } = player(1)
  const away = { focused: false }
  assert.equal(update({ focused: true }), false)
  assert.equal(update(away), true)
  assert.equal(update(away), true)
  assert.equal(update({ ...away, paused: true }), false)
  update({ ...away, paused: true })
  assert.equal(update(away), true)
  update({ focused: true })
  assert.deepEqual(calls, [Math.round(80 * computer.quiet), 'pause', 'play', 80])
})

test('minimize during buffering resumes only once both the window and game return', () => {
  const { update, calls } = player(3)
  update({ focused: true, minimized: true })
  update({ focused: true, minimized: true, paused: true })
  update({ focused: true, paused: true })
  assert.deepEqual(calls, ['pause'])
  update({ focused: true })
  update({ focused: true })
  assert.deepEqual(calls, ['pause', 'play'])
})

test('a manually paused or ended video never auto-resumes or unmutes', () => {
  for (const state of [2, 0, -1, 5]) {
    const { update, calls } = player(state, 0)
    assert.equal(update({ focused: false }), false)
    update({ focused: false, paused: true })
    update({ focused: true })
    assert.deepEqual(calls, [0, 0])
  }
})
