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
  let phaseActions: ModeratorAction[] = []
  switch (phase) {
    case 'LOBBY':
      phaseActions = ['start-question']
      break
    case 'QUESTION':
      phaseActions = ['close-voting', 'restart-question']
      break
    case 'VOTING_CLOSED':
      phaseActions = ['reveal-answer', 'reopen-voting']
      break
    case 'REVEALED':
      phaseActions = hasNextQuestion ? ['next-question', 'finish-game'] : ['finish-game']
      break
    case 'FINISHED':
      phaseActions = []
      break
  }
  return [...phaseActions, 'reset-game']
}
