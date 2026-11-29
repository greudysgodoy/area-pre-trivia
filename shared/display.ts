import type { GamePhase } from './game.ts'
import type { AnswerOption } from './question.ts'

export interface VoteDistributionBar {
  letter: AnswerOption
  count: number
  heightPercent: number
}

export function getVoteDistributionBars(
  distribution: Record<AnswerOption, number> | null | undefined,
): VoteDistributionBar[] {
  const letters: AnswerOption[] = ['A', 'B', 'C', 'D']
  const counts = letters.map(letter => Math.max(0, distribution?.[letter] ?? 0))
  const maximum = Math.max(0, ...counts)

  return letters.map((letter, index) => ({
    letter,
    count: counts[index]!,
    heightPercent: maximum === 0 ? 0 : Math.round(counts[index]! / maximum * 100),
  }))
}

export interface DisplayVisibility {
  showQuestion: boolean
  showDistribution: boolean
  showCorrectAnswer: boolean
}

export type DisplayCue = 'tension' | 'close' | 'reveal' | 'next-question' | null
export type QuestionPresentationState = 'loading' | 'error' | 'missing' | 'ready'

export function getDisplayVisibility(phase: GamePhase): DisplayVisibility {
  return {
    showQuestion: phase === 'QUESTION' || phase === 'VOTING_CLOSED' || phase === 'REVEALED',
    showDistribution: phase === 'VOTING_CLOSED' || phase === 'REVEALED' || phase === 'FINISHED',
    showCorrectAnswer: phase === 'REVEALED' || phase === 'FINISHED',
  }
}

export function getDisplayCue(previous: GamePhase | null, current: GamePhase): DisplayCue {
  if (current === 'QUESTION') return previous === 'REVEALED' ? 'next-question' : 'tension'
  if (current === 'VOTING_CLOSED') return 'close'
  if (current === 'REVEALED') return 'reveal'
  return null
}

export function getQuestionPresentationState(
  questionId: string | null,
  isLoading: boolean,
  hasQuestion: boolean,
  error: string | null,
): QuestionPresentationState {
  if (!questionId) return 'missing'
  if (error) return 'error'
  if (hasQuestion) return 'ready'
  if (isLoading) return 'loading'
  return 'error'
}
