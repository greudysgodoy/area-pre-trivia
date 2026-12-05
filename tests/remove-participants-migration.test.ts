import assert from 'node:assert/strict'
import { readFileSync } from 'node:fs'
import test from 'node:test'

const migration = readFileSync(new URL('../supabase/migrations/20261204000200_remove_table_participants.sql', import.meta.url), 'utf8')

test('deletes participant and individual-answer data, then removes their tables and counters', () => {
  assert.match(migration, /delete from public\.answers/i)
  assert.match(migration, /delete from public\.players/i)
  assert.match(migration, /drop table public\.answers/i)
  assert.match(migration, /drop table public\.players/i)
  assert.match(migration, /drop column if exists participant_count/i)
  assert.match(migration, /drop column if exists present_count/i)
})

test('allows table voting without roster records and updates progress from table votes only', () => {
  assert.match(migration, /create or replace function public\.submit_table_vote/i)
  assert.match(migration, /insert into public\.table_votes \(question_id, table_id, choice\)/i)
  const submitVote = migration.match(/create or replace function public\.submit_table_vote[\s\S]*?\$\$;/i)?.[0] ?? ''
  assert.notEqual(submitVote, '')
  assert.doesNotMatch(submitVote, /public\.players|NO_PRESENT_PLAYERS|v_present_count/i)
  assert.match(migration, /create or replace function public\.refresh_table_progress/i)
  assert.match(migration, /from public\.table_votes/i)
})
