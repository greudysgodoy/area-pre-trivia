import assert from 'node:assert/strict'
import test from 'node:test'
import { isQuestionBank, projectQuestion, projectQuestionBank } from '../shared/question.ts'
import { QUESTION_BANK } from '../shared/question-bank.ts'
import source from '../questions.json' with { type: 'json' }

const validQuestion = {
  id: 'q-1',
  prompt: 'Which answer is correct?',
  options: { A: 'One', B: 'Two', C: 'Three', D: 'Four' },
  correctAnswer: 'A',
  category: 'Campamento',
}

test('accepts an empty bank before event content is supplied', () => {
  assert.equal(isQuestionBank([]), true)
  assert.equal(isQuestionBank(source), true)
})

test('accepts a complete four-choice question', () => {
  assert.equal(isQuestionBank([validQuestion]), true)
})

test('includes ten basic starter questions in Spanish', () => {
  assert.equal(QUESTION_BANK.length, 10)
  assert.ok(QUESTION_BANK.every(({ prompt }) => /[áéíóúñ¿¡]/i.test(prompt)))
})

test('rejects duplicate question ids', () => {
  assert.equal(isQuestionBank([validQuestion, validQuestion]), false)
})

test('rejects incomplete choices and non-local media paths', () => {
  assert.equal(isQuestionBank([{ ...validQuestion, options: { A: 'One' } }]), false)
  assert.equal(isQuestionBank([{ ...validQuestion, media: { type: 'video', src: 'https://example.test/video.mp4' } }]), false)
  assert.equal(isQuestionBank([{ ...validQuestion, category: 42 }]), false)
})

test('does not expose the correct answer before reveal', () => {
  const openQuestion = projectQuestion(validQuestion, false)
  const revealedQuestion = projectQuestion(validQuestion, true)

  assert.equal('correctAnswer' in openQuestion, false)
  assert.equal(revealedQuestion.correctAnswer, 'A')
})

test('preloads every public question without exposing any correct answer', () => {
  const publicBank = projectQuestionBank(QUESTION_BANK)
  assert.equal(publicBank.length, QUESTION_BANK.length)
  assert.ok(publicBank.length > 0)
  assert.ok(publicBank.every(question => !('correctAnswer' in question)))
})
