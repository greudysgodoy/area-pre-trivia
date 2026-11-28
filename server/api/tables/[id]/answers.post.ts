import { createError, getRouterParam, readBody } from 'h3'
import { QUESTION_BANK } from '../../../../shared/question-bank'
import { getPrivilegedSupabaseClient, requireEventPin } from '../../../utils/access'
import { isAnswerOption, isUuid, requireKnownTableId } from '../../../utils/validation'

export default defineEventHandler(async (event) => {
  requireEventPin(event, 'leader')
  const tableId = requireKnownTableId(getRouterParam(event, 'id'))
  const body = await readBody<{ playerId?: unknown; questionId?: unknown; choice?: unknown }>(event)

  if (!isUuid(body?.playerId) || typeof body?.questionId !== 'string'
    || !QUESTION_BANK.some(({ id }) => id === body.questionId) || !isAnswerOption(body?.choice)) {
    throw createError({ statusCode: 400, statusMessage: 'Invalid participant answer.' })
  }

  const { data, error } = await getPrivilegedSupabaseClient(event).rpc('submit_answer', {
    p_table_id: tableId,
    p_player_id: body.playerId,
    p_question_id: body.questionId,
    p_choice: body.choice,
  })

  if (error?.message.includes('VOTING_CLOSED')) {
    throw createError({ statusCode: 409, statusMessage: 'Voting is closed for this question.' })
  }
  if (error?.message.includes('PLAYER_NOT_PRESENT')) {
    throw createError({ statusCode: 409, statusMessage: 'Only present participants can answer.' })
  }
  if (error) throw createError({ statusCode: 503, statusMessage: 'Could not save this answer.' })
  return { saved: true, questionId: body.questionId, playerId: body.playerId, choice: data.choice }
})
