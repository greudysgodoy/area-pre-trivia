import type { GamePhase } from './game.ts'
import type { AnswerOption } from './question.ts'

export interface SavedTableVote {
  choice: AnswerOption | null
}

export function canSubmitTableVote(phase: GamePhase | null | undefined): boolean {
  return phase === 'QUESTION'
}

export function mapSavedTableVote(vote: SavedTableVote | null | undefined): AnswerOption | null {
  return vote?.choice ?? null
}
