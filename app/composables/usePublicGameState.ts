import type { RealtimeChannel } from '@supabase/supabase-js'
import type { GamePhase } from '../../shared/game'
import type { PublicQuestion } from '../../shared/question'
import { getConnectedTableIds, refreshSnapshotOnSubscribed, shouldReloadQuestion } from '../../shared/realtime'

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

interface PublicGameStateOptions {
  includeTables?: boolean
  preloadQuestionBank?: boolean
}

export function usePublicGameState(options: PublicGameStateOptions = {}) {
  const includeTables = options.includeTables ?? true
  const preloadQuestionBank = options.preloadQuestionBank ?? false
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
  let questionBankRequest: Promise<PublicQuestion[]> | undefined

  function loadPublicQuestionBank(): Promise<PublicQuestion[]> {
    if (!questionBankRequest) {
      const request = $fetch<PublicQuestion[]>('/api/display-question-bank')
      questionBankRequest = request
      void request.catch(() => {
        if (questionBankRequest === request) questionBankRequest = undefined
      })
    }
    return questionBankRequest
  }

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

    const retainedQuestion = question.value?.id === questionId ? question.value : null
    if (!retainedQuestion) question.value = null
    questionError.value = ''
    questionLoading.value = !retainedQuestion
    try {
      let result: PublicQuestion
      if (preloadQuestionBank) {
        const bank = await loadPublicQuestionBank()
        const publicQuestion = bank.find(({ id }) => id === questionId)
        if (!publicQuestion) throw new Error('Active question is missing from the public bank.')
        result = publicQuestion
        const isRevealed = gameState.value?.phase === 'REVEALED' || gameState.value?.phase === 'FINISHED'
        if (isRevealed) {
          result = await $fetch<PublicQuestion>('/api/display-question', { query: { id: questionId } })
        }
      }
      else {
        result = await $fetch<PublicQuestion>('/api/display-question', { query: { id: questionId } })
      }
      if (request === questionRequest) {
        question.value = retainedQuestion && result.correctAnswer
          ? { ...retainedQuestion, correctAnswer: result.correctAnswer }
          : result
      }
    }
    catch {
      if (request === questionRequest) {
        if (!retainedQuestion) question.value = null
        questionError.value = 'No se pudo cargar la pregunta. Revisá la conexión e intentá nuevamente.'
      }
    }
    finally {
      if (request === questionRequest) questionLoading.value = false
    }
  }

  async function loadSnapshot(forceQuestion = false) {
    const previousState = gameState.value
    const tablesRequest = includeTables
      ? supabase.from('tables').select('id,name,participant_count,present_count,answered_count,is_connected').order('name')
      : Promise.resolve(null)
    const [stateResult, tablesResult] = await Promise.all([
      supabase.from('game_state').select('phase,current_question_id,question_index,media_playing,vote_distribution').eq('id', true).maybeSingle(),
      tablesRequest,
    ])

    if (stateResult.error || tablesResult?.error || !stateResult.data) {
      hasSchema.value = false
      connectionStatus.value = 'Base de datos pendiente'
      return
    }

    const nextState = stateResult.data as PublicGameState
    gameState.value = nextState
    if (tablesResult) {
      tables.value = tablesResult.data ?? []
      applyTablePresence()
    }
    hasSchema.value = true
    connectionStatus.value = 'Conectado'
    if (shouldReloadQuestion(previousState, nextState, forceQuestion)
      || (nextState.current_question_id && !question.value && !questionLoading.value)) {
      await loadQuestion()
    }
  }

  async function loadGameState() {
    const { data, error } = await supabase
      .from('game_state')
      .select('phase,current_question_id,question_index,media_playing,vote_distribution')
      .eq('id', true)
      .maybeSingle()

    if (error || !data) {
      hasSchema.value = false
      connectionStatus.value = 'Base de datos pendiente'
      return
    }

    const previousState = gameState.value
    const nextState = data as PublicGameState
    gameState.value = nextState
    hasSchema.value = true
    connectionStatus.value = 'Conectado'
    if (shouldReloadQuestion(previousState, nextState)
      || (nextState.current_question_id && !question.value && !questionLoading.value)) {
      await loadQuestion()
    }
  }

  async function loadTables() {
    if (!includeTables) return
    const { data, error } = await supabase
      .from('tables')
      .select('id,name,participant_count,present_count,answered_count,is_connected')
      .order('name')

    if (error) {
      hasSchema.value = false
      connectionStatus.value = 'Base de datos pendiente'
      return
    }

    tables.value = data ?? []
    applyTablePresence()
    hasSchema.value = true
    connectionStatus.value = 'Conectado'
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
    if (preloadQuestionBank) void loadPublicQuestionBank().catch(() => {})
    await loadSnapshot()

    let realtimeChannel = supabase.channel('public-game-display', {
      config: { presence: { key: crypto.randomUUID() } },
    })
      .on('postgres_changes', { event: '*', schema: 'public', table: 'game_state' }, () => void loadGameState())

    if (includeTables) {
      realtimeChannel = realtimeChannel
        .on('presence', { event: 'sync' }, applyTablePresence)
        .on('postgres_changes', { event: '*', schema: 'public', table: 'tables' }, () => void loadTables())
    }

    channel = realtimeChannel.subscribe((status) => {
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
    refresh: () => loadSnapshot(true),
    setLeaderTablePresence,
    tables,
  }
}
