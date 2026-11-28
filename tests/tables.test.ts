import assert from 'node:assert/strict'
import test from 'node:test'
import { EVENT_TABLES } from '../shared/tables.ts'

test('defines the eight event tables exactly once', () => {
  assert.equal(EVENT_TABLES.length, 8)
  assert.equal(new Set(EVENT_TABLES.map(({ id }) => id)).size, 8)
})
