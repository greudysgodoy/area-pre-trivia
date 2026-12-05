import assert from 'node:assert/strict'
import { readFileSync } from 'node:fs'
import test from 'node:test'

const migration = readFileSync(new URL('../supabase/migrations/20261204000100_add_table_votes.sql', import.meta.url), 'utf8')
const resetMigration = readFileSync(new URL('../supabase/migrations/20261205000100_clear_votes_on_reset.sql', import.meta.url), 'utf8')
const resetFixMigration = readFileSync(new URL('../supabase/migrations/20261205000200_fix_reset_delete_predicate.sql', import.meta.url), 'utf8')

test('stores one table vote and clears legacy individual votes during migration', () => {
  assert.match(migration, /create table public\.table_votes[\s\S]*?primary key \(question_id, table_id\)/i)
  assert.match(migration, /add constraint tables_answered_at_most_one check \(answered_count <= 1\)/i)
  assert.match(migration, /delete from public\.answers/i)
  assert.doesNotMatch(migration, /drop table public\.answers/i)
})

test('accepts a table vote only for the open question and a table with present participants', () => {
  assert.match(migration, /select \* into v_state[\s\S]*?for update/i)
  assert.match(migration, /v_state\.phase <> 'QUESTION'[\s\S]*?v_state\.current_question_id is distinct from p_question_id/i)
  assert.match(migration, /where table_id = p_table_id and is_present[\s\S]*?if v_present_count = 0 then[\s\S]*?NO_PRESENT_PLAYERS/i)
  assert.match(migration, /on conflict \(question_id, table_id\) do update/i)
})

test('builds closed-round answer distribution from table votes', () => {
  assert.match(migration, /from public\.table_votes\s+where question_id = v_state\.current_question_id/i)
})

test('uses an explicit predicate to delete all saved votes when the moderator resets the game', () => {
  const transition = resetFixMigration.match(/create or replace function public\.transition_game_state[\s\S]*?\$\$;/i)?.[0] ?? ''
  assert.notEqual(transition, '')
  assert.match(transition, /if p_to_phase = 'LOBBY' then\s+delete from public\.table_votes\s+where question_id is not null;\s+end if;/i)
  assert.doesNotMatch(transition, /delete from public\.table_votes\s*;/i)
})
