import assert from 'node:assert/strict'
import test from 'node:test'
import { EVENT_TABLES, getTablePanelPath } from '../shared/tables.ts'

test('defines the eight event tables exactly once', () => {
  assert.equal(EVENT_TABLES.length, 8)
  assert.equal(new Set(EVENT_TABLES.map(({ id }) => id)).size, 8)
})

test('routes each selected table to its own leader panel', () => {
  for (const table of EVENT_TABLES) {
    assert.equal(getTablePanelPath(table.id), `/mesa/${encodeURIComponent(table.id)}`)
  }
  assert.equal(getTablePanelPath('unknown'), '/mesa')
})
