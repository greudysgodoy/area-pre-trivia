import assert from 'node:assert/strict'
import test from 'node:test'
import { buildPodium } from '../shared/podium.ts'

const tables = [
  { id: 'large', name: 'Mesa grande' },
  { id: 'small', name: 'Mesa chica' },
  { id: 'empty', name: 'Mesa sin voto' },
]

const questions = [
  { id: 'q1', correctAnswer: 'A' as const },
  { id: 'q2', correctAnswer: 'B' as const },
  { id: 'q3', correctAnswer: 'C' as const },
]

test('ranks tables by one point per correctly answered question', () => {
  const results = buildPodium([
    { table_id: 'large', question_id: 'q1', choice: 'A' as const },
    { table_id: 'large', question_id: 'q2', choice: 'B' as const },
    { table_id: 'large', question_id: 'q3', choice: 'D' as const },
    { table_id: 'small', question_id: 'q1', choice: 'A' as const },
  ], questions, tables)

  assert.equal(results[0]?.id, 'large')
  assert.equal(results[0]?.correctAnswers, 2)
  assert.equal(results[0]?.roundCount, 3)
  assert.equal(results[0]?.effectiveness, 2 / 3)
  assert.equal(results[1]?.id, 'small')
  assert.equal(results[1]?.correctAnswers, 1)
  assert.equal(results[1]?.rank, 2)
  assert.equal(results[2]?.correctAnswers, 0)
  assert.equal(results[2]?.effectiveness, null)
  assert.equal(results[2]?.rank, null)
})

test('ties tables by correct points even when vote totals differ', () => {
  const results = buildPodium([
    { table_id: 'large', question_id: 'q1', choice: 'A' as const },
    { table_id: 'large', question_id: 'q2', choice: 'D' as const },
    { table_id: 'large', question_id: 'q3', choice: 'D' as const },
    { table_id: 'small', question_id: 'q1', choice: 'A' as const },
  ], questions, tables)

  assert.equal(results.find(({ id }) => id === 'large')?.rank, 1)
  assert.equal(results.find(({ id }) => id === 'small')?.rank, 1)
})
