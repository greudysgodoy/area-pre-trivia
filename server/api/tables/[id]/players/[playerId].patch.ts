import { createError, getRouterParam, readBody } from 'h3'
import { getPrivilegedSupabaseClient, requireEventPin } from '../../../../utils/access'
import { isUuid, requireKnownTableId } from '../../../../utils/validation'

export default defineEventHandler(async (event) => {
  requireEventPin(event, 'leader')
  const tableId = requireKnownTableId(getRouterParam(event, 'id'))
  const playerId = getRouterParam(event, 'playerId')
  const body = await readBody<{ isPresent?: unknown }>(event)

  if (!isUuid(playerId) || typeof body?.isPresent !== 'boolean') {
    throw createError({ statusCode: 400, statusMessage: 'Invalid participant or attendance value.' })
  }

  const { data, error } = await getPrivilegedSupabaseClient(event).rpc('set_player_presence', {
    p_table_id: tableId,
    p_player_id: playerId,
    p_is_present: body.isPresent,
  })

  if (error?.message.includes('PLAYER_NOT_FOUND')) {
    throw createError({ statusCode: 404, statusMessage: 'Participant not found in this table.' })
  }
  if (error) throw createError({ statusCode: 503, statusMessage: 'Could not update attendance.' })
  return data
})
