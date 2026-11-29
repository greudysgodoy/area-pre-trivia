import assert from 'node:assert/strict'
import test from 'node:test'
import { canTransition, type GamePhase } from '../shared/game.ts'

test('allows only the intended game progression and explicit recovery transitions', () => {
  const allowed: Array<[GamePhase, GamePhase]> = [
    ['LOBBY', 'QUESTION'],
    ['QUESTION', 'VOTING_CLOSED'],
    ['QUESTION', 'QUESTION'],
    ['VOTING_CLOSED', 'REVEALED'],
    ['VOTING_CLOSED', 'QUESTION'],
    ['REVEALED', 'QUESTION'],
    ['REVEALED', 'FINISHED'],
    ['FINISHED', 'LOBBY'],
    ['LOBBY', 'LOBBY'],
    ['QUESTION', 'LOBBY'],
    ['VOTING_CLOSED', 'LOBBY'],
    ['REVEALED', 'LOBBY'],
  ]

  for (const [from, to] of allowed) assert.equal(canTransition(from, to), true, `${from} -> ${to}`)
})

test('rejects skipping the reveal, reopening a finished game, and unknown phases', () => {
  assert.equal(canTransition('QUESTION', 'REVEALED'), false)
  assert.equal(canTransition('FINISHED', 'QUESTION'), false)
  assert.equal(canTransition('UNKNOWN', 'QUESTION'), false)
})
