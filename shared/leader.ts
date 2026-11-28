import type { GamePhase } from './game.ts'
import type { AnswerOption } from './question.ts'

export interface SavedAnswer {
  player_id: string
  choice: AnswerOption | null
}

export function canSubmitVote(phase: GamePhase | null | undefined, isPresent: boolean): boolean {
  return phase === 'QUESTION' && isPresent
}

export function mapSavedAnswers(answers: SavedAnswer[]): Record<string, AnswerOption> {
  return Object.fromEntries(
    answers.flatMap(({ player_id, choice }) => choice ? [[player_id, choice]] : []),
  )
}
