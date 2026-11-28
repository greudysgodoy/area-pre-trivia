import { requireEventPin } from '../../utils/access'
import { QUESTION_BANK } from '../../../shared/question-bank'

export default defineEventHandler((event) => {
  requireEventPin(event, 'admin')
  return QUESTION_BANK
})
