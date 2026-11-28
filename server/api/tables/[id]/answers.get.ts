import { createError, getRouterParam } from 'h3'
import { getPrivilegedSupabaseClient, requireEventPin } from '../../../utils/access'
import { requireKnownTableId } from '../../../utils/validation'

export default defineEventHandler(async (event) => {
  requireEventPin(event, 'leader')
  const tableId = requireKnownTableId(getRouterParam(event, 'id'))
  const supabase = getPrivilegedSupabaseClient(event)

  const { data: game, error: gameError } = await supabase
    .from('game_state')
    .select('current_question_id')
    .eq('id', true)
    .maybeSingle()

  if (gameError || !game) {
    throw createError({ statusCode: 503, statusMessage: 'Could not load the current game question.' })
  }

  if (!game.current_question_id) return { questionId: null, answers: [] }

  const { data: answers, error } = await supabase
    .from('answers')
    .select('player_id,choice')
    .eq('table_id', tableId)
    .eq('question_id', game.current_question_id)

  if (error) {
    throw createError({ statusCode: 503, statusMessage: 'Could not load saved answers for this table.' })
  }

  return { questionId: game.current_question_id, answers: answers ?? [] }
})
