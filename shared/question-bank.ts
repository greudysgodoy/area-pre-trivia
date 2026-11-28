import source from '../questions.json' with { type: 'json' }
import { isQuestionBank, type Question } from './question.ts'

if (!isQuestionBank(source)) {
  throw new TypeError('Invalid questions.json: expected unique questions with four answers and local media.')
}

export const QUESTION_BANK: Question[] = source
