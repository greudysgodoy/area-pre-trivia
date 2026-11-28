import { createError } from 'h3'
import { QUESTION_BANK } from '../../shared/question-bank'
import { EVENT_TABLES } from '../../shared/tables'
import { buildPodium, type PodiumAnswer } from '../../shared/podium'
import { getPrivilegedSupabaseClient } from '../utils/access'

export default defineEventHandler(async (event) => {
  const supabase = getPrivilegedSupabaseClient(event)
  const { data: state, error: stateError } = await supabase
    .from('game_state')
    .select('phase')
    .eq('id', true)
    .maybeSingle()

  if (stateError || !state) {
    throw createError({ statusCode: 503, statusMessage: 'Game results are unavailable.' })
  }
  if (state.phase !== 'FINISHED') {
    throw createError({ statusCode: 409, statusMessage: 'The podium is available after the game finishes.' })
  }

  const { data: answers, error: answersError } = await supabase
    .from('answers')
    .select('table_id,question_id,choice,is_present_at_close')
    .not('is_present_at_close', 'is', null)

  if (answersError) {
    throw createError({ statusCode: 503, statusMessage: 'Game results are unavailable.' })
  }

  return buildPodium(
    (answers ?? []) as PodiumAnswer[],
    QUESTION_BANK,
    EVENT_TABLES,
  )
})
