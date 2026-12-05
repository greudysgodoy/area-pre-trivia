import assert from 'node:assert/strict'
import test from 'node:test'
import { isAnswerOption } from '../shared/validation.ts'

test('accepts only A-D answers', () => {
  assert.equal(isAnswerOption('D'), true)
  assert.equal(isAnswerOption('E'), false)
})
