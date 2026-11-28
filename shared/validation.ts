const UUID_PATTERN = /^[0-9a-f]{8}-[0-9a-f]{4}-[1-8][0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/i
const ANSWER_OPTIONS = ['A', 'B', 'C', 'D'] as const

export function isPlayerName(value: unknown): value is string {
  return typeof value === 'string' && value.trim().length > 0 && value.trim().length <= 80
}

export function isUuid(value: unknown): value is string {
  return typeof value === 'string' && UUID_PATTERN.test(value)
}

export function isAnswerOption(value: unknown): value is typeof ANSWER_OPTIONS[number] {
  return typeof value === 'string' && ANSWER_OPTIONS.includes(value as typeof ANSWER_OPTIONS[number])
}
