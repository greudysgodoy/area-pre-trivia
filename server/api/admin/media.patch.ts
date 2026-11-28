import { createError, readBody } from 'h3'
import { getPrivilegedSupabaseClient, requireEventPin } from '../../utils/access'

export default defineEventHandler(async (event) => {
  requireEventPin(event, 'admin')
  const body = await readBody<{ isPlaying?: unknown }>(event)

  if (typeof body?.isPlaying !== 'boolean') {
    throw createError({ statusCode: 400, statusMessage: 'Invalid media playback state.' })
  }

  const { data, error } = await getPrivilegedSupabaseClient(event).rpc('set_media_playing', {
    p_is_playing: body.isPlaying,
  })

  if (error?.message.includes('QUESTION_NOT_OPEN')) {
    throw createError({ statusCode: 409, statusMessage: 'Media playback is available only during a question.' })
  }
  if (error) throw createError({ statusCode: 503, statusMessage: 'Could not update media playback.' })
  return data
})
