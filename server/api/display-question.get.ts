import { createError, getQuery } from 'h3'
import { serverSupabaseClient } from '#supabase/server'
import { QUESTION_BANK } from '../../shared/question-bank'
import { projectQuestion } from '../../shared/question'

export default defineEventHandler(async (event) => {
  const questionId = getQuery(event).id
  if (typeof questionId !== 'string') {
    throw createError({ statusCode: 400, statusMessage: 'A question ID is required.' })
  }

  const question = QUESTION_BANK.find(({ id }) => id === questionId)
  if (!question) throw createError({ statusCode: 404, statusMessage: 'Question not found.' })

  const supabase = await serverSupabaseClient(event)
  const { data: state, error } = await supabase
    .from('game_state')
    .select('phase,current_question_id')
    .eq('id', true)
    .maybeSingle()

  if (error) throw createError({ statusCode: 503, statusMessage: 'Game state is unavailable.' })
  if (!state || state.current_question_id !== questionId) {
    throw createError({ statusCode: 404, statusMessage: 'Question is not active.' })
  }

  const answerIsRevealed = state.phase === 'REVEALED' || state.phase === 'FINISHED'
  return projectQuestion(question, answerIsRevealed)
})
