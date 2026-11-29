export type AnswerOption = 'A' | 'B' | 'C' | 'D'

export interface Question {
  id: string
  prompt: string
  category?: string
  options: Record<AnswerOption, string>
  correctAnswer: AnswerOption
  media?: {
    type: 'image' | 'video'
    src: string
    alt?: string
  }
}

export type PublicQuestion = Omit<Question, 'correctAnswer'> & Partial<Pick<Question, 'correctAnswer'>>

export function projectQuestion(question: Question, revealAnswer: boolean): PublicQuestion {
  if (revealAnswer) return { ...question }
  const { correctAnswer: _correctAnswer, ...publicQuestion } = question
  return publicQuestion
}

export function projectQuestionBank(questions: Question[]): PublicQuestion[] {
  return questions.map(question => projectQuestion(question, false))
}

const ANSWER_OPTIONS: AnswerOption[] = ['A', 'B', 'C', 'D']

export function isQuestionBank(value: unknown): value is Question[] {
  if (!Array.isArray(value)) return false

  const seenIds = new Set<string>()
  return value.every((candidate) => {
    if (!isRecord(candidate)) return false

    const { id, prompt, category, options, correctAnswer, media } = candidate
    if (typeof id !== 'string' || !id.trim() || seenIds.has(id)) return false
    if (typeof prompt !== 'string' || !prompt.trim()) return false
    if (category !== undefined && (typeof category !== 'string' || !category.trim())) return false
    if (!isRecord(options) || !hasExactlyFourOptions(options)) return false
    if (!ANSWER_OPTIONS.includes(correctAnswer as AnswerOption)) return false

    if (media !== undefined && !isLocalMedia(media)) return false
    seenIds.add(id)
    return true
  })
}

function isRecord(value: unknown): value is Record<string, unknown> {
  return typeof value === 'object' && value !== null && !Array.isArray(value)
}

function hasExactlyFourOptions(options: Record<string, unknown>): boolean {
  const keys = Object.keys(options).sort()
  return keys.join(',') === ANSWER_OPTIONS.join(',')
    && ANSWER_OPTIONS.every((key) => typeof options[key] === 'string' && Boolean(options[key].trim()))
}

function isLocalMedia(value: unknown): value is Question['media'] {
  if (!isRecord(value)) return false
  if (value.type !== 'image' && value.type !== 'video') return false
  if (typeof value.src !== 'string' || !value.src.startsWith('/media/')) return false
  return !value.src.split('/').includes('..')
}
