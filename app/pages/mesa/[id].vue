<template>
  <main class="app-shell role-page leader-page">
    <div class="page-wrap leader-header-wrap">
      <header class="topbar">
        <NuxtLink class="brand" to="/" aria-label="Yo estuve ahí, inicio"><img class="brand-logo" src="/logo-pre.png" alt="Área Preadolescentes"><span>Yo estuve ahí</span></NuxtLink>
        <NuxtLink class="event-chip" to="/mesa">Cambiar mesa</NuxtLink>
      </header>
    </div>

    <section v-if="table" class="leader-content">
      <div class="leader-heading">
        <div class="leader-identity">
          <div class="leader-identity-meta">
            <span class="eyebrow">Líder de mesa</span>
            <div class="leader-connection" :class="connectionTone" role="status" aria-live="polite">
              <span class="connection-dot" />{{ leaderConnectionLabel }}
            </div>
          </div>
          <h1>{{ table.name }}</h1>
          <p>Conversá la respuesta con tu equipo y registrá un único voto para toda la mesa.</p>
        </div>
      </div>

      <form v-if="!isAuthorized" class="leader-card pin-card" @submit.prevent="verifyPin">
        <h2>Acceso del líder</h2>
        <p>Ingresá el PIN de líder para registrar el voto consensuado de la mesa.</p>
        <label for="leader-pin">PIN del líder</label>
        <div class="leader-form-row">
          <input id="leader-pin" v-model="leaderPin" type="password" inputmode="numeric" minlength="6" autocomplete="current-password" required>
          <button class="button button-primary" type="submit" :disabled="isLoading">{{ isLoading ? 'Verificando…' : 'Ingresar' }}</button>
        </div>
        <p v-if="errorMessage" class="form-error" role="alert">{{ errorMessage }}</p>
      </form>

      <template v-else>
        <section class="leader-card game-card" aria-labelledby="round-title">
          <div class="game-heading">
            <div>
              <span class="eyebrow question-label">
                <template v-if="question">Pregunta {{ (gameState?.question_index ?? -1) + 1 }}<span v-if="question.category"> · {{ question.category }}</span></template>
                <template v-else>{{ phaseLabel }}</template>
              </span>
              <h2 id="round-title">{{ question?.prompt ?? phaseMessage }}</h2>
            </div>
          </div>
          <div v-if="question && gameState?.phase !== 'LOBBY'" class="table-vote">
            <span class="eyebrow">Voto consensuado de la mesa</span>
            <p>Conversá la respuesta con el equipo y registrá una sola opción para todos.</p>
            <div class="leader-options vote-options" role="group" aria-label="Voto de la mesa">
              <button
                v-for="letter in answerLetters"
                :key="letter"
                class="leader-option vote-choice"
                :class="{ 'is-selected': tableVote === letter }"
                type="button"
                :disabled="!canVote || votePending"
                :aria-pressed="tableVote === letter"
                :aria-label="`Voto ${letter}: ${question.options[letter]}`"
                @click="submitVote(letter)"
              >
                <span class="option-letter">{{ letter }}</span>
                <span class="vote-option-text">{{ question.options[letter] }}</span>
                <span v-if="tableVote === letter" class="vote-selection-mark" aria-hidden="true">✓</span>
              </button>
            </div>
            <p v-if="votePending" class="vote-feedback is-pending" role="status"><span aria-hidden="true">◷</span>Guardando el voto de la mesa…</p>
            <p v-else-if="tableVote" class="vote-feedback is-saved" role="status"><span aria-hidden="true">✓</span>Voto registrado: {{ tableVote }} · {{ question.options[tableVote] }}</p>
            <p v-else-if="canVote" class="vote-feedback is-open" role="status"><span aria-hidden="true">◷</span>Todavía no registraron la respuesta de la mesa.</p>
            <p v-else class="vote-feedback is-locked" role="status"><span aria-hidden="true">◷</span>El voto estará disponible cuando la pregunta esté abierta.</p>
            <p v-if="errorMessage" class="form-error" role="alert">{{ errorMessage }}</p>
          </div>
        </section>
      </template>

      <NuxtLink class="back-link" to="/">← Volver al inicio</NuxtLink>
    </section>

    <section v-else class="role-content">
      <span class="eyebrow">Mesa no encontrada</span>
      <h1>No encontramos esta mesa.</h1>
      <p>Revisá el enlace o pedile al moderador que te comparta el acceso correcto.</p>
      <NuxtLink class="back-link" to="/">← Volver al inicio</NuxtLink>
    </section>
  </main>
</template>

<script setup lang="ts">
import { computed, onBeforeUnmount, onMounted, ref, watch } from 'vue'
import type { AnswerOption } from '../../../shared/question'
import { canSubmitTableVote, mapSavedTableVote } from '../../../shared/leader'
import { EVENT_TABLES } from '../../../shared/tables'

interface TableVoteRecord {
  choice: AnswerOption | null
}

const route = useRoute()
const tableId = computed(() => String(route.params.id ?? ''))
const table = computed(() => EVENT_TABLES.find(({ id }) => id === tableId.value))
const { connectionStatus, gameState, question, setLeaderTablePresence, tables } = usePublicGameState()

const answerLetters: AnswerOption[] = ['A', 'B', 'C', 'D']
const leaderPin = ref('')
const isAuthorized = ref(false)
const isLoading = ref(false)
const isOnline = ref(true)
const errorMessage = ref('')
const tableVote = ref<AnswerOption | null>(null)
const votePending = ref(false)

const tableProgress = computed(() => tables.value.find(({ id }) => id === tableId.value))
const canVote = computed(() => canSubmitTableVote(gameState.value?.phase))
const phaseLabel = computed(() => gameState.value?.phase.replaceAll('_', ' ') ?? 'Conectando al juego')
const phaseMessage = computed(() => {
  if (!gameState.value) return 'Esperando la conexión con el evento.'
  if (gameState.value.phase === 'LOBBY') return 'La pregunta aparecerá cuando el moderador inicie la ronda.'
  if (gameState.value.phase === 'FINISHED') return 'El juego terminó. ¡Gracias por participar!'
  return 'Sincronizando la pregunta actual…'
})
const leaderConnectionLabel = computed(() => {
  if (!isOnline.value) return 'Sin conexión a internet'
  if (connectionStatus.value === 'Conectado') return tableProgress.value?.is_connected ? 'Mesa conectada' : 'En línea'
  return connectionStatus.value
})
const connectionTone = computed(() => isOnline.value && connectionStatus.value === 'Conectado' ? 'is-connected' : 'is-disconnected')

function requestHeaders() {
  return { 'x-event-pin': leaderPin.value }
}

function apiError(error: unknown, fallback: string): string {
  if (typeof error === 'object' && error !== null) {
    const failure = error as { data?: { statusMessage?: string }, statusMessage?: string, message?: string }
    return failure.data?.statusMessage ?? failure.statusMessage ?? failure.message ?? fallback
  }
  return fallback
}

async function loadTableData() {
  if (!table.value || !leaderPin.value || !isOnline.value) return
  isLoading.value = true
  errorMessage.value = ''
  try {
    const answerData = await $fetch<{ questionId: string | null, vote: TableVoteRecord | null }>(`/api/tables/${tableId.value}/answers`, { headers: requestHeaders() })
    tableVote.value = mapSavedTableVote(answerData.vote)
    isAuthorized.value = true
    await setLeaderTablePresence(tableId.value)
  }
  catch (error) {
    errorMessage.value = apiError(error, 'No se pudo cargar la votación de la mesa.')
    if ((error as { statusCode?: number, status?: number })?.statusCode === 401 || (error as { status?: number })?.status === 401) {
      isAuthorized.value = false
      await setLeaderTablePresence(null)
    }
  }
  finally {
    isLoading.value = false
  }
}

async function verifyPin() {
  await loadTableData()
}

async function submitVote(choice: AnswerOption) {
  const questionId = gameState.value?.current_question_id
  if (!questionId || !canVote.value || votePending.value) return
  const previousChoice = tableVote.value
  tableVote.value = choice
  votePending.value = true
  errorMessage.value = ''
  try {
    await $fetch(`/api/tables/${tableId.value}/answers`, {
      method: 'POST',
      headers: requestHeaders(),
      body: { questionId, choice },
    })
  }
  catch (error) {
    tableVote.value = previousChoice
    errorMessage.value = apiError(error, 'No se pudo guardar la respuesta. Revisá la conexión e intentá sincronizar de nuevo.')
  }
  finally {
    votePending.value = false
  }
}

function handleOnline() {
  isOnline.value = true
  if (isAuthorized.value) void loadTableData()
}

function handleOffline() {
  isOnline.value = false
}

onMounted(() => {
  isOnline.value = navigator.onLine
  window.addEventListener('online', handleOnline)
  window.addEventListener('offline', handleOffline)
})

onBeforeUnmount(() => {
  window.removeEventListener('online', handleOnline)
  window.removeEventListener('offline', handleOffline)
})

watch(connectionStatus, (status, previousStatus) => {
  if (status === 'Conectado' && previousStatus !== 'Conectado' && isAuthorized.value) {
    void loadTableData()
  }
})

watch(() => [gameState.value?.current_question_id, gameState.value?.phase], ([questionId, phase], [previousQuestionId, previousPhase]) => {
  if (!isAuthorized.value || !questionId) {
    if (phase === 'LOBBY') {
      tableVote.value = null
    }
    return
  }
  if (questionId !== previousQuestionId || phase === 'QUESTION' && previousPhase !== 'QUESTION') {
    void loadTableData()
  }
})
</script>

<style scoped>
.leader-page { min-height: 100vh; padding-bottom: max(28px, env(safe-area-inset-bottom)); background: radial-gradient(ellipse at 50% 0%, rgb(34 184 207 / 9%), transparent 34rem), #eef7f9; }
.leader-header-wrap { width: min(100% - 32px, 448px); }
.leader-page .topbar { min-height: 62px; padding: 12px 0; }
.leader-page .brand { gap: 8px; font-size: 16px; }
.leader-page .brand-logo { width: 64px; height: 32px; }
.leader-page .event-chip { padding: 8px 12px; font-size: 10px; letter-spacing: .04em; }
.leader-content { width: min(100% - 32px, 448px); margin: 18px auto 28px; }
.leader-heading { display: block; }
.leader-identity-meta { display: flex; align-items: center; justify-content: space-between; gap: 10px; }
.leader-heading h1 { margin: 15px 0 8px; color: #0a2239; font: 800 clamp(2rem, 8vw, 2.5rem)/1.08 'Space Grotesk', sans-serif; letter-spacing: -.065em; text-wrap: balance; }
.leader-heading p, .leader-card > p { margin: 0; color: #526c7a; font-size: 14px; line-height: 1.55; }
.leader-connection { display: inline-flex; flex: 0 0 auto; align-items: center; gap: 7px; padding: 7px 10px; border: 1px solid #22b8cf; border-radius: 999px; color: #fff; background: #0a2239; font-size: 10px; font-weight: 700; }
.connection-dot { width: 7px; height: 7px; border-radius: 50%; background: #b37a00; }
.leader-connection.is-connected .connection-dot { background: #a8d800; box-shadow: 0 0 0 3px rgb(168 216 0 / 15%); }
.leader-card { margin-top: 22px; padding: 18px; border: 1px solid #c2dae0; border-radius: 18px; background: #fff; box-shadow: 0 8px 24px rgb(10 34 57 / 5%); }
.pin-card { max-width: 448px; }
.pin-card h2, .game-heading h2 { margin: 8px 0 0; color: #0a2239; font: 700 20px/1.3 'Space Grotesk', sans-serif; }
.pin-card > p { margin: 7px 0 18px; color: #526c7a; font-size: 13px; line-height: 1.5; }
.pin-card label { display: block; margin-bottom: 8px; color: #334861; font-size: 12px; font-weight: 700; }
.leader-form-row { display: flex; gap: 10px; }
.leader-form-row input { width: 100%; min-width: 0; min-height: 52px; padding: 0 13px; border: 1px solid #c2dae0; border-radius: 12px; outline: none; color: #0a2239; background: #fff; }
.leader-form-row input:focus { border-color: #22b8cf; box-shadow: 0 0 0 3px rgb(34 184 207 / 18%); }
.leader-form-row button { flex: 0 0 auto; min-height: 52px; }
.leader-form-row button:disabled { cursor: not-allowed; opacity: .55; }
.game-card { display: flex; flex-direction: column; gap: 19px; }
.game-heading { display: block; }
.game-heading h2 { margin-top: 8px; font-size: clamp(19px, 5.5vw, 22px); line-height: 1.35; text-wrap: pretty; }
.question-label { display: inline-flex; width: fit-content; padding: 6px 10px; border-radius: 999px; color: #0a2239; background: #a8d800; font-size: 10px; letter-spacing: .08em; }
.table-vote { margin: 0; padding-top: 18px; border-top: 1px solid #d9e7eb; }
.table-vote > p { margin: 7px 0 0; color: #526c7a; font-size: 12px; line-height: 1.5; }
.leader-options { display: grid; grid-template-columns: 1fr; gap: 9px; margin-top: 14px; }
.leader-option { display: flex; align-items: center; gap: 11px; min-height: 60px; padding: 9px 12px; border: 2px solid #22b8cf; border-radius: 13px; color: #fff; font-size: 14px; line-height: 1.35; background: #0a2239; }
.table-vote .option-letter { display: grid; flex: 0 0 40px; width: 40px; height: 40px; place-items: center; border-radius: 10px; color: #0a2239; background: #22b8cf; font: 700 15px 'Space Grotesk', sans-serif; }
.vote-option-text { flex: 1; }
.vote-choice { width: 100%; text-align: left; cursor: pointer; transition: border-color .16s ease, background .16s ease, transform .16s ease; -webkit-tap-highlight-color: transparent; }
.vote-choice:hover:not(:disabled) { border-color: #006876; }
.vote-choice.is-selected { border: 2px solid #0a2239; color: #0a2239; background: #a8d800; }
.vote-choice.is-selected .option-letter { color: #a8d800; background: #0a2239; }
.vote-choice:focus-visible { outline: 3px solid rgb(0 104 118 / 38%); outline-offset: 2px; }
.vote-choice:disabled:not(.is-selected) { border-color: #647994; color: #d8f3f6; background: #0a2239; cursor: not-allowed; opacity: .72; }
.vote-choice:disabled:not(.is-selected) .option-letter { color: #fff; background: #1c3249; }
.vote-selection-mark { flex: 0 0 auto; color: #0a2239; font-size: 21px; font-weight: 800; }
.vote-feedback { display: flex; align-items: center; gap: 10px; min-height: 46px; margin: 14px 0 0; padding: 10px 12px; border: 1px solid #c2dae0; border-radius: 12px; color: #334861; background: #f7fcfd; font-size: 12px; line-height: 1.45; }
.vote-feedback > span { flex: 0 0 auto; color: #006876; font-size: 17px; font-weight: 700; }
.vote-feedback.is-saved { border-color: #22b8cf; color: #0a2239; background: #d8f3f6; font-weight: 700; }
.vote-feedback.is-saved > span { color: #0d7a5f; }
.vote-feedback.is-pending { background: #f7fcfd; }
.vote-feedback.is-locked { color: #526c7a; }
.vote-note { margin: 14px 0 0; color: #526c7a; font-size: 12px; line-height: 1.5; }
.form-error, .form-success { margin-top: 12px !important; font-size: 12px !important; }
.form-error { color: #a5261c !important; }
.form-success { color: #286700 !important; }
.leader-content > .back-link { min-height: 44px; align-items: center; margin-top: 14px; color: #006876; font-size: 13px; }
.visually-hidden { position: absolute; width: 1px; height: 1px; padding: 0; overflow: hidden; clip: rect(0, 0, 0, 0); white-space: nowrap; clip-path: inset(50%); }
@media (max-width: 380px) { .leader-identity-meta { align-items: flex-start; flex-direction: column; } .leader-form-row { flex-direction: column; } .leader-form-row .button { width: 100%; } .leader-card { padding: 16px; } }
@media (prefers-reduced-motion: reduce) { .vote-choice { transition: none; } }
</style>
