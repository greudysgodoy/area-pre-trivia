<template>
  <main class="app-shell role-page">
    <div class="page-wrap">
      <header class="topbar">
        <NuxtLink class="brand" to="/"><span class="brand-mark">PRE</span><span>Yo estuve ahí</span></NuxtLink>
        <NuxtLink class="event-chip" to="/mesa">Cambiar mesa</NuxtLink>
      </header>
    </div>

    <section v-if="table" class="leader-content">
      <div class="leader-heading">
        <div>
          <span class="eyebrow">Líder de mesa</span>
          <h1>{{ table.name }}</h1>
          <p>Registrá a tu equipo y marcá las respuestas que elijan con sus tarjetas.</p>
        </div>
        <div class="leader-connection" :class="connectionTone" role="status" aria-live="polite">
          <span class="connection-dot" />{{ leaderConnectionLabel }}
        </div>
      </div>

      <form v-if="!isAuthorized" class="leader-card pin-card" @submit.prevent="verifyPin">
        <h2>Acceso del líder</h2>
        <p>Ingresá el PIN de líder para abrir la lista y registrar respuestas.</p>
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
              <span class="eyebrow">{{ phaseLabel }}</span>
              <h2 id="round-title">{{ question?.prompt ?? phaseMessage }}</h2>
            </div>
            <div class="attendance-summary" aria-label="Resumen de asistencia">
              <strong>{{ tableProgress?.present_count ?? presentCount }}</strong>
              <span>presentes</span>
            </div>
          </div>
          <div v-if="question && gameState?.phase !== 'LOBBY'" class="leader-options" aria-label="Opciones de la pregunta">
            <div v-for="letter in answerLetters" :key="letter" class="leader-option">
              <span class="option-letter">{{ letter }}</span><span>{{ question.options[letter] }}</span>
            </div>
          </div>
        </section>

        <section class="leader-card roster-card" aria-labelledby="roster-title">
          <div class="roster-heading">
            <div>
              <span class="eyebrow">Lista de participantes</span>
              <h2 id="roster-title">{{ players.length }} en el equipo</h2>
            </div>
            <span v-if="tableProgress" class="progress-count">{{ tableProgress.answered_count }} / {{ tableProgress.present_count }} respondieron</span>
          </div>

          <form class="add-player-form" @submit.prevent="addPlayer">
            <label class="visually-hidden" for="participant-name">Nombre del participante</label>
            <input id="participant-name" v-model="newPlayerName" maxlength="80" autocomplete="off" placeholder="Nombre del participante" required>
            <button class="button button-primary" type="submit" :disabled="isLoading || !newPlayerName.trim()">Agregar</button>
          </form>

          <p v-if="errorMessage" class="form-error" role="alert">{{ errorMessage }}</p>
          <p v-if="successMessage" class="form-success" role="status">{{ successMessage }}</p>
          <p v-if="isLoading && players.length === 0" class="empty-state">Cargando la lista…</p>
          <p v-else-if="players.length === 0" class="empty-state">Todavía no hay participantes. Agregá el primero para empezar.</p>

          <ul v-else class="participant-list">
            <li v-for="player in players" :key="player.id" class="participant-row" :class="{ 'is-absent': !player.is_present }">
              <div class="participant-main">
                <strong>{{ player.display_name }}</strong>
                <span class="attendance-label" :class="player.is_present ? 'is-present' : 'is-absent-label'">{{ player.is_present ? 'Presente' : 'Ausente' }}</span>
              </div>

              <div class="vote-controls" role="group" :aria-label="`Respuesta de ${player.display_name}`">
                <button
                  v-for="letter in answerLetters"
                  :key="letter"
                  class="vote-button"
                  :class="{ 'is-selected': answersByPlayer[player.id] === letter }"
                  type="button"
                  :disabled="!canPlayerVote(player) || pendingPlayers.has(player.id)"
                  :aria-pressed="answersByPlayer[player.id] === letter"
                  :aria-label="`Respuesta ${letter} para ${player.display_name}`"
                  @click="submitVote(player, letter)"
                >{{ letter }}</button>
              </div>

              <div class="participant-actions">
                <button class="text-action" type="button" :disabled="isLoading" @click="togglePresence(player)">
                  Marcar {{ player.is_present ? 'ausente' : 'presente' }}
                </button>
                <button class="remove-action" type="button" :disabled="isLoading" :aria-label="`Quitar a ${player.display_name} de la lista`" @click="removePlayer(player)">Quitar</button>
              </div>
            </li>
          </ul>
          <p v-if="gameState?.phase !== 'QUESTION'" class="vote-note">Las respuestas se habilitan cuando el moderador abre una pregunta.</p>
          <p v-else class="vote-note">Podés cambiar una respuesta mientras la votación siga abierta.</p>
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
import { canSubmitVote, mapSavedAnswers } from '../../../shared/leader'
import { EVENT_TABLES } from '../../../shared/tables'

interface Participant {
  id: string
  display_name: string
  is_present: boolean
}

interface AnswerRecord {
  player_id: string
  choice: AnswerOption | null
}

interface TableResponse {
  table: { id: string, name: string, participant_count: number, present_count: number, answered_count: number, is_connected: boolean }
  players: Participant[]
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
const successMessage = ref('')
const newPlayerName = ref('')
const players = ref<Participant[]>([])
const answersByPlayer = ref<Record<string, AnswerOption>>({})
const pendingPlayers = ref(new Set<string>())
const storedQuestionId = ref<string | null>(null)

const tableProgress = computed(() => tables.value.find(({ id }) => id === tableId.value))
const presentCount = computed(() => players.value.filter(player => player.is_present).length)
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
    const [roster, answerData] = await Promise.all([
      $fetch<TableResponse>(`/api/tables/${tableId.value}/players`, { headers: requestHeaders() }),
      $fetch<{ questionId: string | null, answers: AnswerRecord[] }>(`/api/tables/${tableId.value}/answers`, { headers: requestHeaders() }),
    ])
    players.value = roster.players
    storedQuestionId.value = answerData.questionId
    answersByPlayer.value = mapSavedAnswers(answerData.answers)
    isAuthorized.value = true
    await setLeaderTablePresence(tableId.value)
  }
  catch (error) {
    errorMessage.value = apiError(error, 'No se pudo cargar la lista de participantes.')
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

async function addPlayer() {
  if (!table.value || !newPlayerName.value.trim()) return
  isLoading.value = true
  errorMessage.value = ''
  successMessage.value = ''
  try {
    await $fetch(`/api/tables/${tableId.value}/players`, {
      method: 'POST',
      headers: requestHeaders(),
      body: { displayName: newPlayerName.value.trim() },
    })
    newPlayerName.value = ''
    successMessage.value = 'Participante agregado.'
    await loadTableData()
  }
  catch (error) {
    errorMessage.value = apiError(error, 'No se pudo agregar al participante.')
  }
  finally {
    isLoading.value = false
  }
}

async function togglePresence(player: Participant) {
  isLoading.value = true
  errorMessage.value = ''
  successMessage.value = ''
  try {
    await $fetch(`/api/tables/${tableId.value}/players/${player.id}`, {
      method: 'PATCH',
      headers: requestHeaders(),
      body: { isPresent: !player.is_present },
    })
    successMessage.value = `${player.display_name}: ${player.is_present ? 'ausente' : 'presente'}.`
    await loadTableData()
  }
  catch (error) {
    errorMessage.value = apiError(error, 'No se pudo actualizar la asistencia.')
  }
  finally {
    isLoading.value = false
  }
}

async function removePlayer(player: Participant) {
  if (!window.confirm(`¿Quitar a ${player.display_name} de la lista? También se eliminarán sus respuestas guardadas.`)) return
  isLoading.value = true
  errorMessage.value = ''
  successMessage.value = ''
  try {
    await $fetch(`/api/tables/${tableId.value}/players/${player.id}`, {
      method: 'DELETE',
      headers: requestHeaders(),
    })
    successMessage.value = 'Participante quitado de la lista.'
    await loadTableData()
  }
  catch (error) {
    errorMessage.value = apiError(error, 'No se pudo quitar al participante.')
  }
  finally {
    isLoading.value = false
  }
}

function canPlayerVote(player: Participant): boolean {
  return Boolean(gameState.value?.current_question_id)
    && canSubmitVote(gameState.value?.phase, player.is_present)
}

async function submitVote(player: Participant, choice: AnswerOption) {
  const questionId = gameState.value?.current_question_id
  if (!questionId || !canPlayerVote(player) || pendingPlayers.value.has(player.id)) return
  const previousChoice = answersByPlayer.value[player.id]
  answersByPlayer.value = { ...answersByPlayer.value, [player.id]: choice }
  pendingPlayers.value = new Set(pendingPlayers.value).add(player.id)
  errorMessage.value = ''
  successMessage.value = ''
  try {
    await $fetch(`/api/tables/${tableId.value}/answers`, {
      method: 'POST',
      headers: requestHeaders(),
      body: { playerId: player.id, questionId, choice },
    })
    storedQuestionId.value = questionId
  }
  catch (error) {
    const restored = { ...answersByPlayer.value }
    if (previousChoice) restored[player.id] = previousChoice
    else delete restored[player.id]
    answersByPlayer.value = restored
    errorMessage.value = apiError(error, 'No se pudo guardar la respuesta. Revisá la conexión e intentá sincronizar de nuevo.')
  }
  finally {
    const pending = new Set(pendingPlayers.value)
    pending.delete(player.id)
    pendingPlayers.value = pending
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
      answersByPlayer.value = {}
      storedQuestionId.value = null
    }
    return
  }
  if (questionId !== previousQuestionId || phase === 'QUESTION' && previousPhase !== 'QUESTION') {
    void loadTableData()
  }
})
</script>

<style scoped>
.leader-content { width: min(980px, calc(100% - 48px)); margin: 30px auto; }
.leader-heading, .game-heading, .roster-heading { display: flex; justify-content: space-between; align-items: flex-start; gap: 18px; }
.leader-heading h1 { margin: 10px 0; font: 600 clamp(2rem, 5vw, 3.5rem)/1 'Space Grotesk', sans-serif; letter-spacing: -.06em; }
.leader-heading p, .leader-card > p { margin: 0; color: var(--muted); line-height: 1.6; }
.leader-connection { display: inline-flex; flex: 0 0 auto; align-items: center; gap: 8px; padding: 10px 13px; border: 1px solid var(--line); border-radius: 999px; color: var(--muted); font-size: 12px; }
.connection-dot { width: 8px; height: 8px; border-radius: 50%; background: #e4b75c; }
.leader-connection.is-connected .connection-dot { background: var(--lime); box-shadow: 0 0 10px rgb(184 222 78 / 55%); }
.leader-card { margin-top: 20px; padding: clamp(18px, 3vw, 26px); border: 1px solid var(--line); border-radius: 18px; background: var(--panel); }
.pin-card { max-width: 620px; }
.pin-card h2, .roster-heading h2, .game-heading h2 { margin: 8px 0; font: 600 22px 'Space Grotesk', sans-serif; }
.pin-card > p { margin: 0 0 18px; color: var(--muted); line-height: 1.6; }
.pin-card label { display: block; margin-bottom: 8px; color: var(--muted); font-size: 12px; font-weight: 700; }
.leader-form-row, .add-player-form { display: flex; gap: 10px; }
.leader-form-row input, .add-player-form input { width: 100%; min-width: 0; min-height: 48px; padding: 0 13px; border: 1px solid var(--line); border-radius: 12px; outline: none; color: var(--ink); background: rgb(0 0 0 / 20%); }
.leader-form-row input:focus, .add-player-form input:focus { border-color: var(--lime); box-shadow: 0 0 0 3px rgb(184 222 78 / 14%); }
.leader-form-row button, .add-player-form button { flex: 0 0 auto; }
.leader-form-row button:disabled, .add-player-form button:disabled, .participant-actions button:disabled { cursor: not-allowed; opacity: .55; }
.game-card { background: linear-gradient(135deg, rgb(184 222 78 / 7%), var(--panel)); }
.game-heading { align-items: center; }
.game-heading h2 { max-width: 700px; font-size: clamp(18px, 2.5vw, 25px); line-height: 1.35; }
.attendance-summary { display: grid; justify-items: center; min-width: 74px; padding: 10px; border-radius: 13px; color: #d7f18c; background: rgb(184 222 78 / 10%); }
.attendance-summary strong { font: 700 21px 'Space Grotesk', sans-serif; }
.attendance-summary span { color: var(--muted); font-size: 10px; }
.leader-options { display: grid; grid-template-columns: repeat(2, minmax(0, 1fr)); gap: 9px; margin-top: 16px; }
.leader-option { display: flex; align-items: center; gap: 10px; min-height: 48px; padding: 9px 12px; border: 1px solid var(--line); border-radius: 12px; color: #e4ece9; font-size: 13px; }
.option-letter { display: grid; flex: 0 0 30px; width: 30px; height: 30px; place-items: center; border-radius: 9px; color: #d7f18c; background: rgb(184 222 78 / 12%); font-weight: 700; }
.roster-heading { align-items: center; margin-bottom: 16px; }
.roster-heading h2 { font-size: 20px; }
.progress-count { color: var(--muted); font-size: 12px; }
.add-player-form { margin-bottom: 18px; }
.participant-list { display: grid; gap: 9px; margin: 0; padding: 0; list-style: none; }
.participant-row { display: grid; grid-template-columns: minmax(130px, 1fr) auto minmax(130px, auto); align-items: center; gap: 12px; padding: 12px 13px; border: 1px solid var(--line); border-radius: 14px; background: rgb(255 255 255 / 2%); }
.participant-row.is-absent { opacity: .72; }
.participant-main { display: grid; gap: 4px; min-width: 0; }
.participant-main strong { overflow: hidden; color: var(--ink); font-size: 14px; text-overflow: ellipsis; white-space: nowrap; }
.attendance-label { font-size: 10px; font-weight: 700; }
.attendance-label.is-present { color: var(--lime-soft); }
.attendance-label.is-absent-label { color: #e4b75c; }
.vote-controls { display: flex; gap: 6px; }
.vote-button { width: 42px; height: 42px; border: 1px solid var(--line); border-radius: 11px; color: #d9e5e3; background: rgb(255 255 255 / 3%); font-weight: 700; cursor: pointer; }
.vote-button:hover:not(:disabled), .vote-button.is-selected { border-color: var(--lime); color: #18320b; background: var(--lime); }
.vote-button:disabled { cursor: not-allowed; opacity: .42; }
.participant-actions { display: flex; justify-content: flex-end; gap: 12px; }
.text-action, .remove-action { padding: 7px 0; border: 0; color: #bdd1d1; background: transparent; font-size: 11px; font-weight: 700; cursor: pointer; }
.text-action:hover { color: var(--lime); }
.remove-action { color: #ffb2a7; }
.empty-state, .vote-note { margin: 18px 0 0; color: var(--muted); font-size: 12px; line-height: 1.5; }
.form-error, .form-success { margin-top: 12px !important; font-size: 12px !important; }
.form-error { color: #ffb2a7 !important; }
.form-success { color: var(--lime-soft) !important; }
.visually-hidden { position: absolute; width: 1px; height: 1px; padding: 0; overflow: hidden; clip: rect(0, 0, 0, 0); white-space: nowrap; clip-path: inset(50%); }
@media (max-width: 700px) {
  .leader-content { width: calc(100% - 32px); margin-top: 18px; }
  .leader-heading, .game-heading { flex-direction: column; }
  .roster-heading { align-items: flex-start; flex-direction: column; }
  .participant-row { grid-template-columns: 1fr auto; gap: 10px; }
  .vote-controls { justify-content: flex-start; grid-row: 2; }
  .participant-actions { grid-column: 1 / -1; justify-content: space-between; border-top: 1px solid var(--line); }
  .vote-button { width: 46px; height: 46px; }
}
@media (max-width: 460px) {
  .leader-form-row, .add-player-form { flex-direction: column; }
  .leader-form-row .button, .add-player-form .button { width: 100%; }
  .leader-options { grid-template-columns: 1fr; }
}
</style>
