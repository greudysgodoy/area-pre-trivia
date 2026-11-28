import type { RealtimeChannel } from '@supabase/supabase-js'
import type { GamePhase } from '../../shared/game'
import type { PublicQuestion } from '../../shared/question'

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
  const connectionStatus = ref('Preparando conexión')
  const hasSchema = ref(false)
  const config = useRuntimeConfig().public.supabase
  const isConfigured = Boolean(
    config.url && config.key
    && config.url !== 'http://127.0.0.1:54321'
    && config.key !== 'local-development-placeholder',
  )

  let channel: RealtimeChannel | undefined

  async function loadQuestion() {
    const questionId = gameState.value?.current_question_id
    if (!questionId) {
      question.value = null
      return
    }

    try {
      question.value = await $fetch<PublicQuestion>('/api/display-question', { query: { id: questionId } })
    }
    catch {
      question.value = null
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
    hasSchema.value = true
    connectionStatus.value = 'Conectado'
    await loadQuestion()
  }

  onMounted(async () => {
    if (!isConfigured) {
      connectionStatus.value = 'Falta configurar Supabase'
      return
    }

    connectionStatus.value = 'Conectando…'
    await loadSnapshot()

    channel = supabase.channel('public-game-display')
      .on('postgres_changes', { event: '*', schema: 'public', table: 'game_state' }, () => void loadSnapshot())
      .on('postgres_changes', { event: '*', schema: 'public', table: 'tables' }, () => void loadSnapshot())
      .subscribe((status) => {
        if (status === 'SUBSCRIBED' && hasSchema.value) connectionStatus.value = 'Conectado'
        if (status === 'CHANNEL_ERROR' || status === 'TIMED_OUT' || status === 'CLOSED') {
          connectionStatus.value = 'Reconectando…'
        }
      })
  })

  onUnmounted(() => {
    if (channel) void supabase.removeChannel(channel)
  })

  return { connectionStatus, gameState, hasSchema, isConfigured, question, refresh: loadSnapshot, tables }
}
