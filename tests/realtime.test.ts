import assert from 'node:assert/strict'
import test from 'node:test'
import { getConnectedTableIds, refreshSnapshotOnSubscribed, shouldReloadQuestion } from '../shared/realtime.ts'

test('refreshes the public snapshot when realtime reconnects', async () => {
  let serverPhase = 'QUESTION'
  let clientPhase = 'QUESTION'
  let reads = 0
  const loadSnapshot = async () => {
    reads += 1
    clientPhase = serverPhase
  }

  serverPhase = 'VOTING_CLOSED'
  await refreshSnapshotOnSubscribed('CHANNEL_ERROR', loadSnapshot)
  assert.equal(clientPhase, 'QUESTION')
  await refreshSnapshotOnSubscribed('SUBSCRIBED', loadSnapshot)

  assert.equal(clientPhase, 'VOTING_CLOSED')
  assert.equal(reads, 1)
})

test('derives connected tables from presence records without trusting unknown payloads', () => {
  assert.deepEqual([...getConnectedTableIds({
    'leader-1': [{ tableId: '48-chicas-10' }],
    'leader-2': [{ tableId: '48-chicas-10' }, { tableId: 'este-chicos' }],
    malformed: [null, { tableId: 42 }],
  })].sort(), ['48-chicas-10', 'este-chicos'])
})

test('reloads question data only when the question or answer visibility changes', () => {
  const current = { current_question_id: 'camp-01', phase: 'QUESTION' as const }
  assert.equal(shouldReloadQuestion(current, { ...current, phase: 'VOTING_CLOSED' }), false)
  assert.equal(shouldReloadQuestion(current, { ...current, phase: 'REVEALED' }), true)
  assert.equal(shouldReloadQuestion(current, { ...current, current_question_id: 'camp-02' }), true)
  assert.equal(shouldReloadQuestion(current, current, true), true)
})
