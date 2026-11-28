import type { RealtimeChannel } from '@supabase/supabase-js'
import type { GamePhase } from '../../shared/game'
import type { PublicQuestion } from '../../shared/question'
import { getConnectedTableIds, refreshSnapshotOnSubscribed } from '../../shared/realtime'

interface PublicGameState {
  phase: GamePhase
  current_question_id: string | null
  question_index: number
  media_playing: boolean
  vote_distribution: Record<'A' | 'B' | 'C' | 'D', number> | null
}

interface PublicTableProgress {
  id: string
  name: string
  participant_count: number
  present_count: number
  answered_count: number
  is_connected: boolean
}

export function usePublicGameState() {
  const supabase = useSupabaseClient()
  const gameState = ref<PublicGameState | null>(null)
  const tables = ref<PublicTableProgress[]>([])
  const question = ref<PublicQuestion | null>(null)
  const questionLoading = ref(false)
  const questionError = ref('')
  const connectionStatus = ref('Preparando conexión')
  const hasSchema = ref(false)
  const leaderTableId = ref<string | null>(null)
  const config = useRuntimeConfig().public.supabase
  const isConfigured = Boolean(
    config.url && config.key
    && config.url !== 'http://127.0.0.1:54321'
    && config.key !== 'local-development-placeholder',
  )

  let channel: RealtimeChannel | undefined
  let isRealtimeSubscribed = false
  let questionRequest = 0

  function applyTablePresence() {
    if (!channel) return
    const connectedIds = getConnectedTableIds(channel.presenceState())
    tables.value = tables.value.map(table => ({ ...table, is_connected: connectedIds.has(table.id) }))
  }

  async function loadQuestion() {
    const request = ++questionRequest
    const questionId = gameState.value?.current_question_id
    if (!questionId) {
      question.value = null
      questionLoading.value = false
      questionError.value = ''
      return
    }

    question.value = null
    questionError.value = ''
    questionLoading.value = true
    try {
      const result = await $fetch<PublicQuestion>('/api/display-question', { query: { id: questionId } })
      if (request === questionRequest) question.value = result
    }
    catch {
      if (request === questionRequest) {
        question.value = null
        questionError.value = 'No se pudo cargar la pregunta. Revisá la conexión e intentá nuevamente.'
      }
    }
    finally {
      if (request === questionRequest) questionLoading.value = false
    }
  }

  async function loadSnapshot() {
    const [stateResult, tablesResult] = await Promise.all([
      supabase.from('game_state').select('phase,current_question_id,question_index,media_playing,vote_distribution').eq('id', true).maybeSingle(),
      supabase.from('tables').select('id,name,participant_count,present_count,answered_count,is_connected').order('name'),
    ])

    if (stateResult.error || tablesResult.error || !stateResult.data) {
      hasSchema.value = false
      connectionStatus.value = 'Base de datos pendiente'
      return
    }

    gameState.value = stateResult.data as PublicGameState
    tables.value = tablesResult.data ?? []
    applyTablePresence()
    hasSchema.value = true
    connectionStatus.value = 'Conectado'
    await loadQuestion()
  }

  async function setLeaderTablePresence(tableId: string | null) {
    leaderTableId.value = tableId
    if (!channel || !isRealtimeSubscribed) return
    if (tableId) await channel.track({ tableId })
    else await channel.untrack()
  }

  onMounted(async () => {
    if (!isConfigured) {
      connectionStatus.value = 'Falta configurar Supabase'
      return
    }

    connectionStatus.value = 'Conectando…'
    await loadSnapshot()

    channel = supabase.channel('public-game-display', {
      config: { presence: { key: crypto.randomUUID() } },
    })
      .on('presence', { event: 'sync' }, applyTablePresence)
      .on('postgres_changes', { event: '*', schema: 'public', table: 'game_state' }, () => void loadSnapshot())
      .on('postgres_changes', { event: '*', schema: 'public', table: 'tables' }, () => void loadSnapshot())
      .subscribe((status) => {
        if (status === 'SUBSCRIBED') {
          isRealtimeSubscribed = true
          if (hasSchema.value) connectionStatus.value = 'Conectado'
          if (leaderTableId.value) void channel?.track({ tableId: leaderTableId.value })
          void refreshSnapshotOnSubscribed(status, loadSnapshot)
        }
        if (status === 'CHANNEL_ERROR' || status === 'TIMED_OUT' || status === 'CLOSED') {
          isRealtimeSubscribed = false
          connectionStatus.value = 'Reconectando…'
        }
      })
  })

  onUnmounted(() => {
    if (channel) void supabase.removeChannel(channel)
  })

  return {
    connectionStatus,
    gameState,
    hasSchema,
    isConfigured,
    question,
    questionError,
    questionLoading,
    refresh: loadSnapshot,
    setLeaderTablePresence,
    tables,
  }
}
