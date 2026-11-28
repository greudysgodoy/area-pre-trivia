import assert from 'node:assert/strict'
import test from 'node:test'
import { canSubmitVote, mapSavedAnswers } from '../shared/leader.ts'

test('allows a present participant to vote only while the question is open', () => {
  assert.equal(canSubmitVote('QUESTION', true), true)
  assert.equal(canSubmitVote('LOBBY', true), false)
  assert.equal(canSubmitVote('VOTING_CLOSED', true), false)
  assert.equal(canSubmitVote('REVEALED', true), false)
  assert.equal(canSubmitVote('FINISHED', true), false)
})

test('does not offer voting controls to an absent participant', () => {
  assert.equal(canSubmitVote('QUESTION', false), false)
})

test('restores saved answers by participant and ignores unanswered rows', () => {
  assert.deepEqual(mapSavedAnswers([
    { player_id: 'player-1', choice: 'B' },
    { player_id: 'player-2', choice: null },
  ]), { 'player-1': 'B' })
})
