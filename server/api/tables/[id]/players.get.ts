import { createError, getRouterParam } from 'h3'
import { getPrivilegedSupabaseClient, requireEventPin } from '../../../utils/access'
import { requireKnownTableId } from '../../../utils/validation'

export default defineEventHandler(async (event) => {
  requireEventPin(event, 'leader')
  const tableId = requireKnownTableId(getRouterParam(event, 'id'))
  const supabase = getPrivilegedSupabaseClient(event)

  const [{ data: table, error: tableError }, { data: players, error: playersError }] = await Promise.all([
    supabase.from('tables').select('id,name,participant_count,present_count,answered_count,is_connected').eq('id', tableId).maybeSingle(),
    supabase.from('players').select('id,display_name,is_present').eq('table_id', tableId).order('created_at'),
  ])

  if (tableError || playersError) {
    throw createError({ statusCode: 503, statusMessage: 'Could not load this table. Check the database setup.' })
  }
  if (!table) throw createError({ statusCode: 404, statusMessage: 'Table not found.' })

  return { table, players }
})
