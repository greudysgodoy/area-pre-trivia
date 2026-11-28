import assert from 'node:assert/strict'
import { readFileSync } from 'node:fs'
import test from 'node:test'

const migration = readFileSync(new URL('../supabase/migrations/20261127000200_preserve_closed_round_results.sql', import.meta.url), 'utf8')

test('preserves closed-round answers when a participant is removed', () => {
  assert.match(migration, /alter table public\.answers\s+drop constraint if exists answers_player_id_fkey/i)
  assert.match(migration, /delete from public\.answers\s+where player_id = p_player_id\s+and is_present_at_close is null/i)
})
