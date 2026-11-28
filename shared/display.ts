import type { GamePhase } from './game.ts'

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
  if (isLoading) return 'loading'
  if (error) return 'error'
  return hasQuestion ? 'ready' : 'error'
}
