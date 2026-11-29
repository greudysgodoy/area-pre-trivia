import assert from 'node:assert/strict'
import test from 'node:test'
import { getDisplayCue, getDisplayVisibility, getQuestionPresentationState, getVoteDistributionBars } from '../shared/display.ts'

test('distinguishes question loading, failure, missing active ID, and ready states', () => {
  assert.equal(getQuestionPresentationState('camp-1', true, false, null), 'loading')
  assert.equal(getQuestionPresentationState('camp-1', false, false, 'unavailable'), 'error')
  assert.equal(getQuestionPresentationState(null, false, false, null), 'missing')
  assert.equal(getQuestionPresentationState('camp-1', false, true, null), 'ready')
  assert.equal(getQuestionPresentationState('camp-1', true, true, null), 'ready')
})

test('keeps vote distribution hidden while voting is open', () => {
  assert.deepEqual(getDisplayVisibility('QUESTION'), { showQuestion: true, showDistribution: false, showCorrectAnswer: false })
})

test('shows vote distribution after voting closes without revealing the answer early', () => {
  assert.deepEqual(getDisplayVisibility('VOTING_CLOSED'), { showQuestion: true, showDistribution: true, showCorrectAnswer: false })
})

test('builds proportional vertical bars for the closed vote distribution', () => {
  assert.deepEqual(getVoteDistributionBars({ A: 3, B: 6, C: 0, D: 1 }), [
    { letter: 'A', count: 3, heightPercent: 50 },
    { letter: 'B', count: 6, heightPercent: 100 },
    { letter: 'C', count: 0, heightPercent: 0 },
    { letter: 'D', count: 1, heightPercent: 17 },
  ])
  assert.ok(getVoteDistributionBars({ A: 0, B: 0, C: 0, D: 0 }).every(bar => bar.heightPercent === 0))
})

test('reveals the correct answer only after the moderator reveals it', () => {
  assert.deepEqual(getDisplayVisibility('REVEALED'), { showQuestion: true, showDistribution: true, showCorrectAnswer: true })
})

test('shows the final podium instead of a question after the game finishes', () => {
  assert.deepEqual(getDisplayVisibility('FINISHED'), { showQuestion: false, showDistribution: true, showCorrectAnswer: true })
})

test('selects tension, close, reveal, and next-question cues from phase transitions', () => {
  assert.equal(getDisplayCue(null, 'QUESTION'), 'tension')
  assert.equal(getDisplayCue('QUESTION', 'VOTING_CLOSED'), 'close')
  assert.equal(getDisplayCue('VOTING_CLOSED', 'REVEALED'), 'reveal')
  assert.equal(getDisplayCue('REVEALED', 'QUESTION'), 'next-question')
  assert.equal(getDisplayCue('REVEALED', 'FINISHED'), null)
})
