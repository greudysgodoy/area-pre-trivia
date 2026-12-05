import { createError, readBody } from 'h3'
import { QUESTION_BANK } from '../../../shared/question-bank'
import { isGamePhase } from '../../../shared/game'
import { getPrivilegedSupabaseClient, requireEventPin } from '../../utils/access'

export default defineEventHandler(async (event) => {
  requireEventPin(event, 'admin')
  const body = await readBody<{ phase?: unknown; questionId?: unknown }>(event)

  if (typeof body?.phase !== 'string' || !isGamePhase(body.phase)) {
    throw createError({ statusCode: 400, statusMessage: 'Invalid game phase.' })
  }

  const question = body.phase === 'QUESTION'
    ? QUESTION_BANK.find(({ id }) => id === body.questionId)
    : undefined
  if (body.phase === 'QUESTION' && !question) {
    throw createError({ statusCode: 400, statusMessage: 'Select a question from the prepared question bank.' })
  }

  const questionIndex = question ? QUESTION_BANK.findIndex(({ id }) => id === question.id) : null
  const { data, error } = await getPrivilegedSupabaseClient(event).rpc('transition_game_state', {
    p_to_phase: body.phase,
    p_question_id: question?.id ?? null,
    p_question_index: questionIndex,
  })

  if (error?.message.includes('INVALID_TRANSITION')) {
    throw createError({ statusCode: 409, statusMessage: 'That game phase transition is not allowed.' })
  }
  if (error) {
    console.error('[admin/game-state] transition_game_state RPC failed', {
      code: error.code,
      message: error.message.slice(0, 300),
    })
    throw createError({ statusCode: 503, statusMessage: 'Could not update game state.' })
  }
  return data
})
