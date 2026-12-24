import test from 'node:test'
import assert from 'node:assert/strict'
import { createMarks } from '../src/blood/marks.js'
import { blood } from '../src/blood/settings.js'
import { createStainable, fistParts, gloveParts } from '../src/blood/soak.js'
import { createPose } from '../src/firearms/pose.js'
import { createFists } from '../src/world/fists.js'
import { createRandom } from '../src/world/random.js'

const { marks: spec, hands } = blood

test('however much there is, there are never more than 150 marks, and the oldest fade first', () => {
  assert.equal(spec.most, 150)
  const marks = createMarks({ random: createRandom(1) })
  const kept = marks.pool(0, 0, { keep: true }), first = marks.add('splat', 1, 1)
  let most = 0, faded = false
  // A fight that never stops: someone is hit five times a second.
  for (let t = 0, next = 0; t < 40; t += 1 / 60) {
    if ((next -= 1 / 60) < 0) {
      next = 0.2
      marks.splash(3, 3, { size: 0.5, count: 2, drops: 9 })
    }
    marks.update(1 / 60)
    most = Math.max(most, marks.list.length)
    faded ||= first.left > 0 && first.left < 1
  }
  assert.ok(most > 100 && most <= spec.most, `${most} at once`)
  assert.ok(faded && !marks.list.includes(first), 'the oldest fades out')
  assert.ok(marks.list.includes(kept), 'what her story needs stays')
  // And then it is quiet, and they all go in the end.
  for (let t = 0; t < spec.life + spec.fade + 1; t += 1 / 30) marks.update(1 / 30)
  assert.deepEqual(marks.list, [kept])
})

test('punches cover his fists and gloves in it, and it all comes off again', () => {
  const parts = [...fistParts(createFists()), ...gloveParts(createPose().gloves)], clean = parts.map(([mesh]) => mesh.material)
  const stained = createStainable(parts), wears = () => parts.map(([mesh]) => mesh.material)
  assert.equal(new Set(parts.map(([mesh]) => mesh.parent)).size, 5, 'two fists, and three gloves for the guns')
  stained.add(...hands.punch)
  assert.equal(stained.level, hands.punch[1], 'the first punch shows')
  assert.ok(wears().every((material, i) => material !== clean[i]))
  let punches = 1
  for (let last = 0; stained.level < 1; punches++) {
    assert.ok(stained.level > last)
    last = stained.level
    stained.add(...hands.punch)
  }
  assert.ok(punches > 4 && punches < 12, `covered after ${punches}`)
  stained.add(...hands.near)
  assert.equal(stained.level, 1)
  stained.level = 0
  assert.deepEqual(wears(), clean)
})
