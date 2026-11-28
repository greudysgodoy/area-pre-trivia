import { createError, getRouterParam, readBody } from 'h3'
import { getPrivilegedSupabaseClient, requireEventPin } from '../../../utils/access'
import { isPlayerName, requireKnownTableId } from '../../../utils/validation'

export default defineEventHandler(async (event) => {
  requireEventPin(event, 'leader')
  const tableId = requireKnownTableId(getRouterParam(event, 'id'))
  const body = await readBody<{ displayName?: unknown }>(event)

  if (!isPlayerName(body?.displayName)) {
    throw createError({ statusCode: 400, statusMessage: 'Enter a participant name of 1 to 80 characters.' })
  }

  const { data, error } = await getPrivilegedSupabaseClient(event).rpc('add_player', {
    p_table_id: tableId,
    p_display_name: body.displayName.trim(),
  })

  if (error || !data) {
    throw createError({ statusCode: 503, statusMessage: 'Could not add this participant.' })
  }

  setResponseStatus(event, 201)
  return data
})
