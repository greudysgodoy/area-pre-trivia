import assert from 'node:assert/strict'
import test from 'node:test'
import { buildPodium } from '../shared/podium.ts'

const tables = [
  { id: 'large', name: 'Mesa grande' },
  { id: 'small', name: 'Mesa chica' },
  { id: 'empty', name: 'Mesa sin presentes' },
]

const questions = [
  { id: 'q1', correctAnswer: 'A' as const },
  { id: 'q2', correctAnswer: 'B' as const },
]

test('ranks tables by correct answers per participant-round, independent of roster size', () => {
  const results = buildPodium([
    { table_id: 'large', question_id: 'q1', choice: 'A', is_present_at_close: true },
    { table_id: 'large', question_id: 'q1', choice: 'B', is_present_at_close: true },
    { table_id: 'small', question_id: 'q1', choice: 'A', is_present_at_close: true },
    { table_id: 'small', question_id: 'q1', choice: null, is_present_at_close: true },
    { table_id: 'small', question_id: 'q2', choice: 'B', is_present_at_close: true },
    { table_id: 'empty', question_id: 'q1', choice: null, is_present_at_close: false },
  ], questions, tables)

  assert.equal(results[0]?.id, 'small')
  assert.equal(results[0]?.effectiveness, 2 / 3)
  assert.equal(results[0]?.correctAnswers, 2)
  assert.equal(results[0]?.presentAnswerCount, 3)
  assert.equal(results[1]?.id, 'large')
  assert.equal(results[1]?.effectiveness, 0.5)
  assert.equal(results[2]?.id, 'empty')
  assert.equal(results[2]?.effectiveness, null)
  assert.equal(results[2]?.rank, null)
})

test('gives equal ranks when tables have the same normalized effectiveness', () => {
  const results = buildPodium([
    { table_id: 'large', question_id: 'q1', choice: 'A', is_present_at_close: true },
    { table_id: 'large', question_id: 'q1', choice: 'B', is_present_at_close: true },
    { table_id: 'small', question_id: 'q1', choice: 'A', is_present_at_close: true },
    { table_id: 'small', question_id: 'q1', choice: 'B', is_present_at_close: true },
  ], questions, tables)

  assert.equal(results.find(({ id }) => id === 'large')?.rank, 1)
  assert.equal(results.find(({ id }) => id === 'small')?.rank, 1)
})
