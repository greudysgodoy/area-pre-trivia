const ANSWER_OPTIONS = ['A', 'B', 'C', 'D'] as const

export function isAnswerOption(value: unknown): value is typeof ANSWER_OPTIONS[number] {
  return typeof value === 'string' && ANSWER_OPTIONS.includes(value as typeof ANSWER_OPTIONS[number])
}
