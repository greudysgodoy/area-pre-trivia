export interface EventTable {
  id: string
  name: string
}

export const EVENT_TABLES: EventTable[] = [
  { id: '48-chicas-10', name: 'Sede 48 · Chicas 10' },
  { id: '52-chicos-10', name: 'Sede 52 · Chicos 10' },
  { id: '48-chicas-11', name: 'Sede 48 · Chicas 11' },
  { id: '52-chicos-11', name: 'Sede 52 · Chicos 11' },
  { id: '48-chicas-12', name: 'Sede 48 · Chicas 12' },
  { id: '52-chicos-12', name: 'Sede 52 · Chicos 12' },
  { id: 'este-chicas', name: 'Sede Este · Chicas' },
  { id: 'este-chicos', name: 'Sede Este · Chicos' },
]

export function getTablePanelPath(tableId: string): string {
  const table = EVENT_TABLES.find(({ id }) => id === tableId)
  return table ? `/mesa/${encodeURIComponent(table.id)}` : '/mesa'
}
