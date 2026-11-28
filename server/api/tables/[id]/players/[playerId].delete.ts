import { createError, getRouterParam } from 'h3'
import { getPrivilegedSupabaseClient, requireEventPin } from '../../../../utils/access'
import { isUuid, requireKnownTableId } from '../../../../utils/validation'

export default defineEventHandler(async (event) => {
  requireEventPin(event, 'leader')
  const tableId = requireKnownTableId(getRouterParam(event, 'id'))
  const playerId = getRouterParam(event, 'playerId')

  if (!isUuid(playerId)) throw createError({ statusCode: 400, statusMessage: 'Invalid participant.' })

  const { data, error } = await getPrivilegedSupabaseClient(event).rpc('remove_player', {
    p_table_id: tableId,
    p_player_id: playerId,
  })

  if (error?.message.includes('PLAYER_NOT_FOUND')) {
    throw createError({ statusCode: 404, statusMessage: 'Participant not found in this table.' })
  }
  if (error) throw createError({ statusCode: 503, statusMessage: 'Could not remove this participant.' })
  return { deleted: true }
})
