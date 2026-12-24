import test from 'node:test'
import assert from 'node:assert/strict'
import { readFileSync } from 'node:fs'
import { hum, mouth, mouthRate, rate, score, semitone, speak, variants } from '../src/guide/babble.js'
import { guide } from '../src/guide/settings.js'
import { createVoice, loudness, tidy } from '../src/guide/voice.js'

const { voice: spec, lines, sounds, tune } = guide
const babble = async () => null // no recordings
const here = { x: 0, y: 0, z: 0 }
const rms = x => Math.sqrt(x.reduce((sum, s) => sum + s * s, 0) / x.length)

// The pitch of a clip, from how it repeats: the middle of all its frames.
function pitchOf(samples) {
  const found = []
  for (let i = 0; i + 1600 < samples.length; i += 480) {
    const frame = samples.subarray(i, i + 800)
    if (rms(frame) < 0.03) continue
    let best = 0, period = 0
    for (let lag = 38; lag < 150; lag++) {
      let same = 0, a = 0, b = 0
      for (let j = 0; j < 800; j++) { same += frame[j] * samples[i + j + lag]; a += frame[j] ** 2; b += samples[i + j + lag] ** 2 }
      const likeness = same / Math.sqrt(a * b)
      if (likeness > best * 1.04) { best = likeness; period = lag }
    }
    if (best > 0.7) found.push(rate / period)
  }
  return found.sort((a, b) => a - b)
}

// Just enough of the browser's sound to see what gets played.
function fakeSound() {
  const played = []
  const param = () => ({ value: 1, setValueAtTime() {}, linearRampToValueAtTime() {}, setTargetAtTime(v) { this.value = v }, cancelScheduledValues() {} })
  const node = () => ({ gain: param(), positionX: param(), positionY: param(), positionZ: param(), connect() {}, disconnect() {} })
  const context = {
    currentTime: 0, destination: {}, createGain: node, createPanner: () => (context.panner = node()),
    createBuffer: (channels, length, sampleRate) => ({ duration: length / sampleRate, copyToChannel() {} }),
    createBufferSource() {
      const source = { ...node(), start(when, at) { played.push({ at, source }) }, stop() { source.stopped = true } }
      return source
    },
  }
  return { sounds: { ready: () => context }, context, played }
}

test('every line and sound has a clean babble until it is recorded', async () => {
  const voice = createVoice({ load: babble })
  await voice.prepare()
  for (const [id, { says, mood, notes }] of Object.entries(voice.entries)) {
    const { samples, length, recorded } = voice.clip(id)
    assert.ok(says && mood in guide.faces && mood in spec.moods, id)
    assert.equal(recorded, false)
    assert.ok(length > 0.25 && length < (notes ? 7 : 5), `${id} lasts ${length.toFixed(2)} s`)
    assert.ok(samples.every(Number.isFinite) && samples.every(s => Math.abs(s) < 0.7), id)
    assert.ok(Math.abs(samples[0]) < 0.01 && Math.abs(samples.at(-1)) < 0.01, `${id} starts and ends without a click`)
  }
})

test('the babble keeps the rhythm of the words', () => {
  const mood = spec.moods.happy
  const beats = text => score(text, mood).notes.length
  assert.deepEqual(['Pip', "I'm Pip!", 'This is the Orbit Garden', 'favorite', 'come here'].map(beats), [1, 2, 7, 3, 2])
  const [psst, over] = score('Psst… over here…', mood).notes
  assert.ok(over.at - psst.at - psst.length > 0.25, 'a pause where the dots are')
  assert.ok(score('Mm… listen. The water is breathing.', mood).length > score('Mm, listen.', mood).length * 1.8)
  assert.ok(score('Hello there', spec.moods.sleepy).length > score('Hello there', spec.moods.happy).length * 1.2)
})

test('her voice is high but never shrill, and changes with her mood', () => {
  const middle = mood => { const all = pitchOf(speak('Come on, let us go over there.', spec.moods[mood], 4)); return all[all.length >> 1] }
  const [sleepy, calm, shy, happy, scared] = ['sleepy', 'calm', 'shy', 'happy', 'scared'].map(middle)
  assert.ok(sleepy < calm && calm < shy && shy < happy && shy < scared, [sleepy, calm, shy, happy, scared].map(Math.round).join())
  for (const mood of Object.keys(spec.moods)) for (const { says } of Object.values(lines).slice(0, 6)) {
    const all = pitchOf(speak(says, spec.moods[mood], 9))
    const [low, high] = [0.08, 0.96].map(share => all[Math.floor(all.length * share)]) // a stray reading is no matter
    // She screams only once.
    assert.ok(low > 215 && high < (mood === 'scream' ? 660 : 500), `${mood}: ${Math.round(low)}-${Math.round(high)} Hz`)
  }
})

test('she never makes the same little sound twice in a row, and uses them all', () => {
  const voice = createVoice({ load: babble })
  for (const kind of ['giggle', 'gasp', 'mm', 'yawn', 'snooze', 'effort']) {
    assert.ok(sounds[kind].length >= 3 && variants(kind) >= 3)
    const made = Array.from({ length: 120 }, () => { voice.sound(kind); return voice.caption.id })
    made.forEach((id, i) => assert.notEqual(id, made[i - 1]))
    assert.equal(new Set(made).size, sounds[kind].length)
  }
})

test('a recording is used when there is one, tidied up, and the rest babble', async () => {
  const quiet = 0.6 * 48000, words = Math.round(1.2 * 48000)
  const raw = new Float32Array(quiet * 2 + words).map((_, i) => i >= quiet && i < quiet + words ? 0.02 * Math.sin(i * 0.05) : 0)
  const asked = []
  const voice = createVoice({ load: async url => { asked.push(url); return url.endsWith('/hello.mp3') ? tidy(raw, 48000) : null } })
  await voice.prepare()
  assert.ok(asked.includes('/voice/guide/hello.mp3') && asked.includes('/voice/guide/giggle-1.mp3') && asked.includes('/voice/guide/hum.mp3'))
  assert.equal(asked.length, Object.keys(voice.entries).length + 1)
  const hello = voice.clip('hello')
  assert.equal(hello.recorded, true)
  assert.ok(Math.abs(hello.length - 1.3) < 0.08, `trimmed to ${hello.length.toFixed(2)} s`)
  assert.ok(Math.abs(rms(hello.samples.subarray(9000, 40000)) - 0.1) < 0.01, 'as loud as the rest')
  assert.equal(voice.clip('name').recorded, false)
  assert.equal(tidy(new Float32Array(48000), 48000), null, 'an empty recording counts as missing')
})

test('a web page sent in place of a missing file is not taken for a recording', async () => {
  const { fetch } = globalThis
  try {
    globalThis.fetch = async () => ({ ok: true, headers: new Map([['content-type', 'text/html']]), arrayBuffer: () => assert.fail('read a web page as sound') })
    const voice = createVoice()
    await voice.prepare()
    assert.equal(voice.clip('hello').recorded, false)
    globalThis.fetch = async () => { throw new Error('offline') }
    const offline = createVoice()
    await offline.prepare()
    assert.equal(offline.clip('hello').recorded, false)
  } finally { globalThis.fetch = fetch }
})

test('her mouth opens with the sound, stays shut for a hum, and closes at the end', () => {
  const samples = speak(lines.follow.says, spec.moods.happy, 2)
  const { open, wide } = mouth(samples)
  const loud = Array.from(open, (_, i) => rms(samples.subarray(i * rate / mouthRate, (i + 1) * rate / mouthRate)))
  const middle = [...loud].sort((a, b) => a - b)[loud.length >> 1]
  const mean = (list, keep) => list.filter((_, i) => keep(loud[i])).reduce((sum, v, _, all) => sum + v / all.length, 0)
  assert.ok(mean([...open], v => v > middle) > 0.45 && mean([...open], v => v < middle * 0.3) < 0.12)
  assert.ok(Math.max(...open) > 0.8 && open.at(-1) < 0.05 && [...open, ...wide].every(v => v >= 0 && v <= 1))
  const voice = createVoice({ load: babble })
  voice.sound('mm')
  voice.update(0.2, here, here, 0)
  assert.equal(voice.mouth.open, 0)
  assert.equal(voice.mood, null, 'and keeps the face she has')
})

test('she gets quieter with distance, and comes from where she stands', () => {
  const heard = [0.5, 2.5, 4, 7, 12, 25].map(d => loudness(d))
  assert.deepEqual(heard.slice(0, 2), [1, 1])
  for (let i = 2; i < heard.length; i++) assert.ok(heard[i] < heard[i - 1] * 0.85)
  const { sounds: fake, context } = fakeSound()
  const voice = createVoice({ sounds: fake, load: babble })
  voice.say('hello')
  // He faces -Z. She is to his right, then behind him.
  voice.update(0.02, { x: 3, y: 0, z: 0 }, here, 0)
  assert.ok(context.panner.positionX.value > 0.9)
  voice.update(0.02, { x: 0, y: 0, z: 3 }, here, 0)
  assert.ok(context.panner.positionZ.value > 0.9)
  voice.update(0.02, { x: 3, y: 0, z: 0 }, here, -Math.PI / 2) // he turns to her
  assert.ok(context.panner.positionZ.value < -0.9)
})

test('the music drops while she talks, less while she hums, and comes back', async () => {
  const levels = []
  const voice = createVoice({ load: babble, duck: level => levels.push(level) })
  await voice.prepare()
  const run = seconds => { for (let t = 0; t < seconds; t += 1 / 60) voice.update(1 / 60, here, here, 0) }
  voice.say('hello')
  run(0.2)
  assert.equal(levels.at(-1), spec.music.talking)
  run(4)
  assert.equal(levels.at(-1), 1)
  voice.hum(true)
  run(1)
  assert.ok(voice.humming)
  assert.equal(levels.at(-1), spec.music.humming)
  voice.say('found')
  run(0.1)
  assert.equal(voice.humming, false, 'she stops humming to talk')
  assert.equal(levels.at(-1), spec.music.talking)
  run(3)
  assert.ok(voice.humming, 'and picks the tune up again')
  voice.stop()
  assert.equal(levels.at(-1), 1)
  // From across the map there is little to make room for.
  voice.say('hello')
  voice.update(0.02, { x: 40, y: 0, z: 0 }, here, 0)
  assert.ok(levels.at(-1) > 0.85)
})

test('pausing the game holds her mid-word, and she carries on from there', async () => {
  const { sounds: fake, played } = fakeSound()
  const voice = createVoice({ sounds: fake, load: babble })
  await voice.prepare()
  voice.say('follow')
  for (let i = 0; i < 30; i++) voice.update(1 / 60, here, here, 0)
  voice.pause(true)
  for (let i = 0; i < 600; i++) voice.update(1 / 60, here, here, 0)
  assert.ok(voice.speaking && played.at(-1).source.stopped)
  voice.pause(false)
  assert.equal(played.length, 2)
  assert.ok(Math.abs(played.at(-1).at - 0.5) < 0.02, `carried on at ${played.at(-1).at.toFixed(2)} s`)
})

test('her tune keeps time, stays in the key of the music, and is really those notes', async () => {
  for (const phrase of tune.phrases) {
    assert.equal(phrase.reduce((sum, [, beats]) => sum + beats, 0), 8)
    for (const [note] of phrase) if (note) assert.ok([0, 2, 4, 5, 7, 9, 11].includes(((semitone(note) + 2) % 12 + 12) % 12), `${note} is in G major`)
    assert.equal(phrase.at(-1)[0], null, 'a breath at the end')
  }
  const long = pitchOf(hum([['G4', 3]], 0.5, spec.moods.happy))
  assert.ok(Math.abs(long[long.length >> 1] - 392) < 9, `${long[long.length >> 1].toFixed(0)} Hz`)
  const voice = createVoice({ load: babble })
  await voice.prepare()
  assert.ok(Math.abs(voice.clip('hum').length - 32 * tune.beat) < 0.01)
})

test('the recording guide has every file with the words she says', () => {
  const doc = readFileSync(new URL('../docs/guide-voice.md', import.meta.url), 'utf8')
  const { entries } = createVoice({ load: babble })
  for (const [id, { says }] of Object.entries(entries)) {
    const row = doc.split('\n').find(text => text.startsWith(`| \`${id}${spec.type}\` |`))
    assert.ok(row, `${id}${spec.type} is in the guide`)
    const [, , words, how] = row.split('|').map(cell => cell.trim())
    assert.equal(words, says)
    assert.ok(how.length > 10, `${id} says how to say it`)
  }
  const listed = [...doc.matchAll(/^\| `([\w-]+)\.mp3` \|/gm)].map(match => match[1])
  assert.deepEqual(new Set(listed), new Set(Object.keys(entries)))
  assert.ok(doc.includes('`hum.mp3`'))
})
