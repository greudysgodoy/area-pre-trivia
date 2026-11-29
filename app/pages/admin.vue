<template>
  <main class="app-shell role-page">
    <div class="page-wrap">
      <header class="topbar">
        <NuxtLink class="brand" to="/"><span class="brand-mark">PRE</span><span>Yo estuve ahí</span></NuxtLink>
        <span class="event-chip">Control del juego</span>
      </header>
    </div>

    <section class="admin-content">
      <div class="admin-heading">
        <div>
          <span class="eyebrow">Panel del moderador</span>
          <h1>Tu escenario, bajo control.</h1>
          <p>Elegí una pregunta, controlá la votación y revelá los resultados para todas las mesas.</p>
        </div>
        <div class="admin-status" :class="connectionTone" role="status" aria-live="polite">
          <span class="connection-dot" />{{ connectionStatus }}
        </div>
      </div>

      <form v-if="!isAuthorized" class="admin-card pin-card" @submit.prevent="loadQuestionBank">
        <h2>Acceso del moderador</h2>
        <p>El PIN habilita el banco de preguntas y los controles del juego.</p>
        <label for="admin-pin">PIN del moderador</label>
        <div class="pin-form-row">
          <input id="admin-pin" v-model="adminPin" type="password" inputmode="numeric" minlength="6" autocomplete="current-password" required>
          <button class="button button-primary" type="submit" :disabled="isLoading">{{ isLoading ? 'Verificando…' : 'Ingresar' }}</button>
        </div>
        <p v-if="errorMessage" class="form-error" role="alert">{{ errorMessage }}</p>
      </form>

      <template v-else>
        <div class="admin-dashboard">
          <div class="admin-main">
            <div class="admin-toolbar">
              <span class="form-success" role="status">Banco listo: {{ questions.length }} preguntas.</span>
              <NuxtLink class="button button-quiet" to="/display" target="_blank" rel="noreferrer">Abrir proyector</NuxtLink>
            </div>

            <section class="admin-card control-card" aria-labelledby="controls-title">
          <div class="control-heading">
            <div>
              <span class="eyebrow">Estado actual</span>
              <h2 id="controls-title">{{ phaseLabel }}</h2>
            </div>
            <span v-if="gameState" class="round-number">{{ gameState.phase === 'LOBBY' ? 'Listo para comenzar' : `Pregunta ${gameState.question_index + 1}` }}</span>
          </div>

          <p v-if="!hasSchema" class="form-error" role="alert">{{ isConfigured ? 'No se pudo leer el juego. Revisá la conexión y el esquema de Supabase.' : 'Falta configurar Supabase para controlar el juego.' }}</p>

          <div v-if="gameState?.phase === 'LOBBY' || gameState?.phase === 'REVEALED'" class="question-picker">
            <label for="question-select">{{ gameState.phase === 'LOBBY' ? 'Pregunta inicial' : 'Próxima pregunta' }}</label>
            <select id="question-select" v-model="selectedQuestionId" :disabled="isLoading || questions.length === 0">
              <option v-for="(item, index) in questions" :key="item.id" :value="item.id">{{ index + 1 }}. {{ item.prompt }}</option>
            </select>
          </div>

          <article v-if="previewQuestion" class="question-preview">
            <div>
              <span class="eyebrow">{{ previewQuestion.category ?? 'Pregunta seleccionada' }}</span>
              <h3>{{ previewQuestion.prompt }}</h3>
            </div>
            <div class="preview-options">
              <span v-for="letter in answerLetters" :key="letter" :class="{ 'is-correct': previewQuestion.correctAnswer === letter }">
                <strong>{{ letter }}</strong>{{ previewQuestion.options[letter] }}
              </span>
            </div>
            <p class="correct-answer">Correcta: {{ previewQuestion.correctAnswer }} · {{ previewQuestion.options[previewQuestion.correctAnswer] }}</p>
          </article>

          <div v-if="availableActions.length" class="action-row">
            <button v-if="hasAction('start-question')" class="button button-primary" type="button" :disabled="isLoading || !selectedQuestionId || !gameState" @click="transition('QUESTION', selectedQuestionId)">Iniciar pregunta</button>
            <button v-if="hasAction('close-voting')" class="button button-primary" type="button" :disabled="isLoading || !gameState" @click="transition('VOTING_CLOSED')">Cerrar votación</button>
            <button v-if="hasAction('restart-question')" class="button button-quiet" type="button" :disabled="isLoading || !gameState" @click="restartQuestion">Reiniciar esta pregunta</button>
            <button v-if="hasAction('reveal-answer')" class="button button-primary" type="button" :disabled="isLoading || !gameState" @click="transition('REVEALED')">Revelar respuesta</button>
            <button v-if="hasAction('reopen-voting')" class="button button-quiet" type="button" :disabled="isLoading || !gameState" @click="reopenVoting">Reabrir votación</button>
            <button v-if="hasAction('next-question')" class="button button-primary" type="button" :disabled="isLoading || !nextQuestion" @click="startNextQuestion">Siguiente pregunta</button>
            <button v-if="hasAction('finish-game')" class="button button-quiet" type="button" :disabled="isLoading" @click="transition('FINISHED')">Finalizar juego</button>
            <button v-if="hasAction('reset-game')" class="button button-quiet" type="button" :disabled="isLoading" @click="resetGame">Reiniciar juego</button>
          </div>

          <div v-if="isVideoQuestion && gameState?.phase === 'QUESTION'" class="media-control">
            <span>Video de la pregunta</span>
            <button class="button button-quiet" type="button" :disabled="isLoading" @click="toggleMedia">
              {{ gameState.media_playing ? 'Pausar video' : 'Reproducir video' }}
            </button>
          </div>

          <p v-if="actionMessage" class="form-success" role="status">{{ actionMessage }}</p>
          <p v-if="errorMessage" class="form-error" role="alert">{{ errorMessage }}</p>
            </section>

          </div>

          <section class="admin-card table-progress" aria-labelledby="progress-title">
          <div class="control-heading">
            <div>
              <span class="eyebrow">Envíos</span>
              <h2 id="progress-title">Avance por mesa</h2>
            </div>
            <span v-if="hasSchema" class="round-number">{{ tables.filter(item => item.is_connected).length }} / {{ tables.length }} conectadas</span>
          </div>
          <div class="progress-list">
            <article v-for="table in tables" :key="table.id" class="progress-row">
              <div class="progress-title">
                <span>{{ table.name }}</span>
                <strong>{{ table.answered_count }} / {{ table.present_count }} respondieron</strong>
              </div>
              <div class="progress-track" role="progressbar" :aria-label="`Respuestas de ${table.name}`" :aria-valuenow="table.answered_count" :aria-valuemin="0" :aria-valuemax="table.present_count">
                <span :style="{ width: progressWidth(table) }" />
              </div>
            </article>
          </div>
          </section>
        </div>
      </template>

      <NuxtLink class="back-link" to="/">← Volver al inicio</NuxtLink>
    </section>
  </main>
</template>

<script setup lang="ts">
import { computed, ref, watch } from 'vue'
import { getModeratorActions, type ModeratorAction } from '../../shared/admin'
import type { GamePhase } from '../../shared/game'
import type { AnswerOption, Question } from '../../shared/question'

interface TableProgress {
  id: string
  name: string
  participant_count: number
  present_count: number
  answered_count: number
  is_connected: boolean
}

const answerLetters: AnswerOption[] = ['A', 'B', 'C', 'D']
const adminPin = ref('')
const isAuthorized = ref(false)
const isLoading = ref(false)
const errorMessage = ref('')
const actionMessage = ref('')
const questions = ref<Question[]>([])
const selectedQuestionId = ref('')
const { connectionStatus, gameState, hasSchema, isConfigured, question, refresh, tables } = usePublicGameState()

const currentQuestion = computed(() => questions.value.find(({ id }) => id === gameState.value?.current_question_id) ?? null)
const selectedQuestion = computed(() => questions.value.find(({ id }) => id === selectedQuestionId.value) ?? null)
const previewQuestion = computed(() => gameState.value?.phase === 'LOBBY' ? selectedQuestion.value : currentQuestion.value ?? selectedQuestion.value)
const nextQuestion = computed(() => questions.value[gameState.value?.question_index + 1] ?? null)
const phaseLabel = computed(() => gameState.value?.phase.replaceAll('_', ' ') ?? 'Conectando al juego')
const availableActions = computed(() => gameState.value
  ? getModeratorActions(gameState.value.phase, Boolean(nextQuestion.value))
  : [])
const isVideoQuestion = computed(() => currentQuestion.value?.media?.type === 'video')
const connectionTone = computed(() => connectionStatus.value === 'Conectado' ? 'is-connected' : 'is-disconnected')

watch(() => gameState.value?.current_question_id, (questionId) => {
  if (questionId) selectedQuestionId.value = questionId
})

watch(() => gameState.value?.phase, (phase) => {
  if (phase === 'LOBBY') selectedQuestionId.value = questions.value[0]?.id ?? ''
  if (phase === 'REVEALED' && nextQuestion.value) selectedQuestionId.value = nextQuestion.value.id
})

function hasAction(action: ModeratorAction): boolean {
  return availableActions.value.includes(action)
}

function progressWidth(table: TableProgress): string {
  if (table.present_count <= 0) return '0%'
  return `${Math.min(100, Math.round(table.answered_count / table.present_count * 100))}%`
}

function apiError(error: unknown, fallback: string): string {
  if (typeof error === 'object' && error !== null) {
    const failure = error as { data?: { statusMessage?: string }, statusMessage?: string, message?: string }
    return failure.data?.statusMessage ?? failure.statusMessage ?? failure.message ?? fallback
  }
  return fallback
}

async function loadQuestionBank() {
  errorMessage.value = ''
  actionMessage.value = ''
  isLoading.value = true
  try {
    const result = await $fetch<Question[]>('/api/admin/questions', {
      headers: { 'x-event-pin': adminPin.value },
    })
    questions.value = result
    selectedQuestionId.value = gameState.value?.phase === 'REVEALED'
      ? result[gameState.value.question_index + 1]?.id ?? result[0]?.id ?? ''
      : gameState.value?.current_question_id ?? result[0]?.id ?? ''
    isAuthorized.value = true
  }
  catch (error) {
    questions.value = []
    isAuthorized.value = false
    errorMessage.value = apiError(error, 'No se pudo verificar el PIN del moderador.')
  }
  finally {
    isLoading.value = false
  }
}

async function transition(phase: GamePhase, questionId?: string) {
  errorMessage.value = ''
  actionMessage.value = ''
  isLoading.value = true
  try {
    await $fetch('/api/admin/game-state', {
      method: 'PATCH',
      headers: { 'x-event-pin': adminPin.value },
      body: { phase, ...(phase === 'QUESTION' ? { questionId } : {}) },
    })
    await refresh()
    actionMessage.value = phase === 'QUESTION'
      ? 'Pregunta abierta para todas las mesas.'
      : phase === 'LOBBY'
        ? 'Juego reiniciado. Los resultados guardados se conservan.'
        : `Juego actualizado: ${phaseLabel.value}.`
  }
  catch (error) {
    errorMessage.value = apiError(error, 'No se pudo actualizar el juego. Revisá el estado e intentá de nuevo.')
  }
  finally {
    isLoading.value = false
  }
}

async function restartQuestion() {
  if (!gameState.value?.current_question_id) return
  if (!window.confirm('Reiniciar esta pregunta borrará las respuestas registradas en esta ronda. ¿Continuar?')) return
  await transition('QUESTION', gameState.value.current_question_id)
}

async function reopenVoting() {
  if (!gameState.value?.current_question_id) return
  if (!window.confirm('Reabrir la votación reiniciará las respuestas de esta pregunta. ¿Continuar?')) return
  await transition('QUESTION', gameState.value.current_question_id)
}

async function startNextQuestion() {
  if (!nextQuestion.value) return
  await transition('QUESTION', nextQuestion.value.id)
}

async function resetGame() {
  if (!window.confirm('Reiniciar el juego volverá al lobby y cerrará la ronda actual. Los resultados guardados se conservan. ¿Continuar?')) return
  await transition('LOBBY')
}

async function toggleMedia() {
  if (!gameState.value) return
  errorMessage.value = ''
  actionMessage.value = ''
  isLoading.value = true
  try {
    await $fetch('/api/admin/media', {
      method: 'PATCH',
      headers: { 'x-event-pin': adminPin.value },
      body: { isPlaying: !gameState.value.media_playing },
    })
    await refresh()
  }
  catch (error) {
    errorMessage.value = apiError(error, 'No se pudo cambiar la reproducción del video.')
  }
  finally {
    isLoading.value = false
  }
}
</script>

<style scoped>
.admin-content { width: calc(100% - 48px); margin: 28px auto; }
.admin-dashboard { display: grid; grid-template-columns: minmax(0, 1fr); gap: 0 18px; }
.admin-main { min-width: 0; }
.admin-heading, .control-heading { display: flex; justify-content: space-between; align-items: flex-start; gap: 18px; }
.admin-heading h1 { margin: 10px 0; font: 600 clamp(2.4rem, 5.5vw, 4.5rem)/1 'Space Grotesk', sans-serif; letter-spacing: -.065em; }
.admin-heading p { max-width: 650px; margin: 0; color: var(--muted); line-height: 1.6; }
.admin-status { display: inline-flex; flex: 0 0 auto; align-items: center; gap: 8px; padding: 10px 13px; border: 1px solid var(--line); border-radius: 999px; color: var(--muted); font-size: 12px; }
.connection-dot { width: 8px; height: 8px; border-radius: 50%; background: #e4b75c; }
.admin-status.is-connected .connection-dot { background: var(--lime); box-shadow: 0 0 10px rgb(184 222 78 / 55%); }
.admin-card { margin-top: 18px; padding: clamp(18px, 3vw, 26px); border: 1px solid var(--line); border-radius: 18px; background: var(--panel); }
.pin-card { max-width: 660px; }
.pin-card h2, .control-heading h2 { margin: 8px 0; font: 600 22px 'Space Grotesk', sans-serif; }
.pin-card > p { margin: 0 0 18px; color: var(--muted); line-height: 1.6; }
.pin-card label, .question-picker label { display: block; margin-bottom: 8px; color: var(--muted); font-size: 12px; font-weight: 700; }
.pin-form-row, .admin-toolbar, .action-row, .media-control { display: flex; align-items: center; flex-wrap: wrap; gap: 10px; }
.pin-form-row input, .question-picker select { width: min(360px, 100%); min-height: 48px; padding: 0 13px; border: 1px solid var(--line); border-radius: 12px; outline: none; color: var(--ink); background: #082f3d; }
.pin-form-row input:focus, .question-picker select:focus { border-color: var(--lime); box-shadow: 0 0 0 3px rgb(184 222 78 / 14%); }
.pin-form-row button:disabled, .action-row button:disabled, .media-control button:disabled { cursor: wait; opacity: .55; }
.admin-toolbar { justify-content: space-between; margin: 18px 0 0; }
.admin-toolbar .form-success { margin: 0 !important; }
.control-heading { align-items: center; }
.round-number { color: var(--muted); font-size: 12px; }
.question-picker { margin: 18px 0; }
.question-picker select { width: 100%; }
.question-preview { display: grid; gap: 14px; margin-top: 18px; padding: 17px; border: 1px solid var(--line); border-radius: 14px; background: rgb(255 255 255 / 2%); }
.question-preview h3 { margin: 8px 0 0; font: 600 clamp(17px, 2.5vw, 23px)/1.35 'Space Grotesk', sans-serif; }
.preview-options { display: grid; grid-template-columns: repeat(2, minmax(0, 1fr)); gap: 8px; }
.preview-options span { display: flex; align-items: center; gap: 9px; min-height: 42px; padding: 8px 10px; border: 1px solid var(--line); border-radius: 10px; color: #d9e5e3; font-size: 12px; }
.preview-options strong { display: grid; flex: 0 0 24px; height: 24px; place-items: center; border-radius: 7px; color: #d7f18c; background: rgb(184 222 78 / 12%); }
.preview-options .is-correct { border-color: rgb(184 222 78 / 55%); background: rgb(184 222 78 / 9%); }
.preview-options .is-correct strong { color: #18320b; background: var(--lime); }
.correct-answer { margin: 0; color: var(--lime-soft); font-size: 12px; font-weight: 700; }
.action-row { margin-top: 18px; }
.media-control { justify-content: space-between; margin-top: 18px; padding-top: 16px; border-top: 1px solid var(--line); color: var(--muted); font-size: 12px; }
.progress-list { display: grid; grid-template-columns: 1fr; gap: 13px; margin-top: 20px; }
.progress-title { display: flex; justify-content: space-between; gap: 10px; margin-bottom: 8px; color: #d9e5e3; font-size: 12px; }
.progress-title strong { color: var(--lime-soft); white-space: nowrap; }
.progress-track { height: 7px; overflow: hidden; border-radius: 999px; background: rgb(255 255 255 / 10%); }
.progress-track span { display: block; height: 100%; border-radius: inherit; background: var(--lime); transition: width .2s ease; }
.form-error, .form-success { margin-top: 12px !important; font-size: 12px !important; }
.form-error { color: #ffb2a7 !important; }
.form-success { color: var(--lime-soft) !important; }
@media (max-width: 720px) {
  .admin-content { width: calc(100% - 32px); margin-top: 18px; }
  .admin-heading, .control-heading { flex-direction: column; align-items: flex-start; }
  .progress-list, .preview-options { grid-template-columns: 1fr; }
  .pin-form-row { align-items: stretch; flex-direction: column; }
  .pin-form-row input { width: 100%; }
}
@media (min-width: 960px) {
  .admin-dashboard { grid-template-columns: minmax(0, 1fr) minmax(300px, 0.42fr); align-items: start; }
  .table-progress { position: sticky; top: 18px; }
}
</style>
