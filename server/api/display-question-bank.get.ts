import { QUESTION_BANK } from '../../shared/question-bank'
import { projectQuestionBank } from '../../shared/question'

export default defineEventHandler(() => projectQuestionBank(QUESTION_BANK))
