import type { GamePhase } from './game.ts'

export type ModeratorAction =
  | 'start-question'
  | 'close-voting'
  | 'restart-question'
  | 'reveal-answer'
  | 'reopen-voting'
  | 'next-question'
  | 'finish-game'
  | 'reset-game'

export function getModeratorActions(phase: GamePhase, hasNextQuestion = false): ModeratorAction[] {
  switch (phase) {
    case 'LOBBY':
      return ['start-question']
    case 'QUESTION':
      return ['close-voting', 'restart-question']
    case 'VOTING_CLOSED':
      return ['reveal-answer', 'reopen-voting']
    case 'REVEALED':
      return hasNextQuestion ? ['next-question', 'finish-game'] : ['finish-game']
    case 'FINISHED':
      return ['reset-game']
  }
}
