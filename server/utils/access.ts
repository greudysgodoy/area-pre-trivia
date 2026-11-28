import { createError, getHeader, type H3Event } from 'h3'
import { serverSupabaseServiceRole } from '#supabase/server'
import { comparePin, normalizePin } from './pin'

export type EventRole = 'leader' | 'admin'

export function requireEventPin(event: H3Event, role: EventRole): void {
  const config = useRuntimeConfig(event)
  const expected = normalizePin(role === 'admin' ? config.eventAdminPin : config.eventLeaderPin)
  if (!expected || expected.length < 6) {
    throw createError({ statusCode: 503, statusMessage: 'Event access PIN is not configured.' })
  }

  if (!comparePin(getHeader(event, 'x-event-pin'), expected)) {
    throw createError({ statusCode: 401, statusMessage: 'Invalid event PIN.' })
  }
}

export function getPrivilegedSupabaseClient(event: H3Event) {
  const config = useRuntimeConfig(event)
  if (!config.supabase?.secretKey) {
    throw createError({ statusCode: 503, statusMessage: 'Server-side Supabase access is not configured.' })
  }
  return serverSupabaseServiceRole(event)
}
