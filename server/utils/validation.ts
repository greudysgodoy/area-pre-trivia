import { createError } from 'h3'
import { EVENT_TABLES } from '../../shared/tables'
export { isAnswerOption, isPlayerName, isUuid } from '../../shared/validation'

export function requireKnownTableId(value: string | undefined): string {
  if (!value || !EVENT_TABLES.some((table) => table.id === value)) {
    throw createError({ statusCode: 404, statusMessage: 'Table not found.' })
  }
  return value
}
