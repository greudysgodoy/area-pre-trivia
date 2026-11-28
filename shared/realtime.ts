export async function refreshSnapshotOnSubscribed(status: string, refresh: () => Promise<unknown>): Promise<void> {
  if (status === 'SUBSCRIBED') await refresh()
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
