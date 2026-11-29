export const GAME_PHASES = ['LOBBY', 'QUESTION', 'VOTING_CLOSED', 'REVEALED', 'FINISHED'] as const

export type GamePhase = typeof GAME_PHASES[number]

const ALLOWED_TRANSITIONS: Record<GamePhase, readonly GamePhase[]> = {
  LOBBY: ['LOBBY', 'QUESTION'],
  QUESTION: ['LOBBY', 'QUESTION', 'VOTING_CLOSED'],
  VOTING_CLOSED: ['LOBBY', 'QUESTION', 'REVEALED'],
  REVEALED: ['LOBBY', 'QUESTION', 'FINISHED'],
  FINISHED: ['LOBBY'],
}

export function canTransition(from: string, to: string): boolean {
  return isGamePhase(from) && isGamePhase(to) && ALLOWED_TRANSITIONS[from].includes(to)
}

export function isGamePhase(value: string): value is GamePhase {
  return GAME_PHASES.includes(value as GamePhase)
}
