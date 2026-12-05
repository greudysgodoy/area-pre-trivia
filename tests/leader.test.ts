import assert from 'node:assert/strict'
import test from 'node:test'
import { canSubmitTableVote, mapSavedTableVote } from '../shared/leader.ts'

test('allows one table vote whenever a question is open', () => {
  assert.equal(canSubmitTableVote('QUESTION'), true)
  assert.equal(canSubmitTableVote('LOBBY'), false)
  assert.equal(canSubmitTableVote('VOTING_CLOSED'), false)
  assert.equal(canSubmitTableVote('REVEALED'), false)
  assert.equal(canSubmitTableVote('FINISHED'), false)
})

test('restores the one saved choice for a table', () => {
  assert.equal(mapSavedTableVote({ choice: 'C' }), 'C')
  assert.equal(mapSavedTableVote(null), null)
  assert.equal(mapSavedTableVote(undefined), null)
})
