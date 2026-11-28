import assert from 'node:assert/strict'
import test from 'node:test'
import { getModeratorActions } from '../shared/admin.ts'

test('offers the first-question action from the lobby', () => {
  assert.deepEqual(getModeratorActions('LOBBY'), ['start-question'])
})

test('offers close and confirmed restart while voting is open', () => {
  assert.deepEqual(getModeratorActions('QUESTION'), ['close-voting', 'restart-question'])
})

test('offers reveal and confirmed reopen after the vote closes', () => {
  assert.deepEqual(getModeratorActions('VOTING_CLOSED'), ['reveal-answer', 'reopen-voting'])
})

test('offers next question only when one remains and allows finishing', () => {
  assert.deepEqual(getModeratorActions('REVEALED', true), ['next-question', 'finish-game'])
  assert.deepEqual(getModeratorActions('REVEALED', false), ['finish-game'])
})

test('offers a reset to lobby after the final phase', () => {
  assert.deepEqual(getModeratorActions('FINISHED'), ['reset-game'])
})
