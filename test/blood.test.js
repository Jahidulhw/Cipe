import test from 'node:test'
import assert from 'node:assert/strict'
import { createMarks } from '../src/blood/marks.js'
import { blood } from '../src/blood/settings.js'
import { createRandom } from '../src/world/random.js'

const { marks: spec } = blood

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
