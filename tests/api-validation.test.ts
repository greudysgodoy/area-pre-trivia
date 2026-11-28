import assert from 'node:assert/strict'
import test from 'node:test'
import { isAnswerOption, isPlayerName, isUuid } from '../shared/validation.ts'

test('normalizes valid participant names and rejects empty or overlong names', () => {
  assert.equal(isPlayerName('  Ana María  '), true)
  assert.equal(isPlayerName('   '), false)
  assert.equal(isPlayerName('a'.repeat(81)), false)
  assert.equal(isPlayerName(42), false)
})

test('accepts only UUID player identifiers and A-D answers', () => {
  assert.equal(isUuid('39c240d2-04b0-4ae1-8c88-a20d2e788e11'), true)
  assert.equal(isUuid('not-a-uuid'), false)
  assert.equal(isAnswerOption('D'), true)
  assert.equal(isAnswerOption('E'), false)
})
