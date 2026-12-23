import test from 'node:test'
import assert from 'node:assert/strict'
import { playback, videoId } from '../src/apps/youtube-player.js'
import { videos } from '../src/apps/youtube-videos.js'
import { computer } from '../src/config.js'

test('the editable home grid has unique YouTube IDs and titles', () => {
  assert.equal(new Set(videos.map(video => video.id)).size, videos.length)
  for (const { id, title } of videos) {
    assert.equal(videoId(id), id)
    assert.ok(title.trim())
  }
})

test('pasted YouTube links yield only a video ID, never a supplied player URL', () => {
  const id = '1bC_D-fGh90'
  for (const link of [
    'https://www.youtube.com/watch?list=123&v=' + id + '&t=43s',
    'https://m.youtube.com/watch?v=' + id, 'music.youtube.com/watch?v=' + id,
    ' https://youtu.be/' + id + '?si=abc ', 'www.youtube.com/shorts/' + id,
    'https://youtube.com/live/' + id + '#t=1m', 'https://www.youtube-nocookie.com/embed/' + id,
    'https://youtube.com/embed/' + id, id,
  ]) assert.equal(videoId(link), id, link)
  for (const link of [
    '', 'not a link', 'youtube.com/playlist?list=' + id, 'youtu.be/tooshort',
    'https://youtube.com.attacker.example/watch?v=' + id, 'https://notyoutube.com/watch?v=' + id,
    'https://youtube.com/watch?v=' + id + '7', 'https://youtu.be/abcd%22efghi',
  ]) assert.equal(videoId(link), null, link)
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
