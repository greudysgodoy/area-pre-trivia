import type { GamePhase } from './game.ts'

export async function refreshSnapshotOnSubscribed(status: string, refresh: () => Promise<unknown>): Promise<void> {
  if (status === 'SUBSCRIBED') await refresh()
}

interface PublicQuestionState {
  current_question_id: string | null
  phase: GamePhase
}

export function shouldReloadQuestion(
  previous: PublicQuestionState | null,
  next: PublicQuestionState,
  force = false,
): boolean {
  if (force || !previous) return true
  if (previous.current_question_id !== next.current_question_id) return true
  return isAnswerRevealed(previous.phase) !== isAnswerRevealed(next.phase)
}

function isAnswerRevealed(phase: GamePhase): boolean {
  return phase === 'REVEALED' || phase === 'FINISHED'
}

export function getConnectedTableIds(state: Record<string, unknown[]>): Set<string> {
  const connectedTableIds = new Set<string>()

  for (const entries of Object.values(state)) {
    for (const entry of entries) {
      if (typeof entry !== 'object' || entry === null || !('tableId' in entry)) continue
      const tableId = (entry as { tableId?: unknown }).tableId
      if (typeof tableId === 'string' && tableId.length > 0) connectedTableIds.add(tableId)
    }
  }

  return connectedTableIds
}
