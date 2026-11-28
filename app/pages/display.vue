<template>
  <main class="display-shell">
    <div v-if="isCelebrating" class="confetti" aria-hidden="true">
      <span v-for="index in 36" :key="index" :style="confettiStyle(index)" />
    </div>
    <header class="display-header">
      <NuxtLink class="display-brand" to="/" aria-label="Yo estuve ahí, inicio">
        <span class="brand-mark">PRE</span>
        <span>Yo estuve ahí</span>
      </NuxtLink>
      <div class="display-header-actions">
        <button class="media-activation" type="button" :aria-pressed="mediaActivated" @click="activateMedia">
          {{ mediaActivated ? 'Audio y video activados' : 'Activar audio y video' }}
        </button>
        <span class="display-status" :class="statusTone" role="status" aria-live="polite">
          <span class="status-dot" />{{ connectionStatus }}
        </span>
      </div>
    </header>

    <section v-if="gameState?.phase === 'LOBBY' || !gameState" class="display-lobby">
      <p class="eyebrow">Premios Twins · 2026</p>
      <h1>¿Están listos<br>para jugar?</h1>
      <p class="display-intro">Cada mesa responde en equipo. ¡Que comience el desafío!</p>
      <div class="display-table-grid" aria-label="Conexión de las mesas">
        <article v-for="table in tables" :key="table.id" class="display-table-card">
          <span class="status-dot" :class="table.is_connected ? 'is-online' : 'is-offline'" />
          <span>{{ table.name }}</span>
          <strong>{{ table.present_count }} presentes</strong>
        </article>
      </div>
      <p v-if="!hasSchema" class="display-hint">
        {{ isConfigured ? 'Aplicá la migración de Supabase para conectar las mesas.' : 'Configurá Supabase para iniciar la sala en vivo.' }}
      </p>
    </section>

    <section v-else-if="gameState.phase === 'FINISHED'" class="display-finished">
      <p class="eyebrow">Premios Twins · 2026</p>
      <h1>¡Gran trabajo, equipos!</h1>
      <p class="display-intro">Cada respuesta correcta cuenta por cada participante presente en cada ronda.</p>
      <p v-if="podiumLoading" class="display-hint" role="status">Calculando resultados…</p>
      <div v-else-if="podiumError" class="podium-error" role="alert">
        <p>{{ podiumError }}</p>
        <button class="media-activation" type="button" @click="loadPodium">Volver a intentar</button>
      </div>
      <template v-else>
        <div v-if="rankedPodium.length" class="podium-cards" aria-label="Podio de ganadores">
          <article v-for="item in rankedPodium.slice(0, 3)" :key="item.id" class="podium-card" :class="`place-${item.rank}`">
            <span class="podium-medal">{{ item.rank === 1 ? '🥇' : item.rank === 2 ? '🥈' : '🥉' }}</span>
            <span class="podium-place">{{ item.rank }}{{ item.rank === 1 ? 'er' : 'º' }} lugar</span>
            <h2>{{ item.name }}</h2>
            <strong>{{ percentage(item.effectiveness) }}</strong>
            <small>{{ item.correctAnswers }} aciertos de {{ item.presentAnswerCount }} presentes</small>
          </article>
        </div>
        <section class="final-ranking" aria-labelledby="ranking-title">
          <h2 id="ranking-title">Ranking de mesas</h2>
          <ol>
            <li v-for="item in podium" :key="item.id" :class="{ 'no-score': item.rank === null }">
              <span class="ranking-place">{{ item.rank ?? '—' }}</span>
              <strong>{{ item.name }}</strong>
              <span>{{ percentage(item.effectiveness) }}</span>
              <small>{{ item.rank === null ? 'Sin participantes presentes' : `${item.correctAnswers} / ${item.presentAnswerCount} aciertos` }}</small>
            </li>
          </ol>
        </section>
      </template>
    </section>

    <section v-else class="display-game">
      <div class="display-question-column">
        <p class="eyebrow">Pregunta {{ gameState.question_index + 1 }} <span v-if="question?.category">· {{ question.category }}</span></p>
        <h1 v-if="question">{{ question.prompt }}</h1>
        <h1 v-else-if="questionPresentationState === 'loading'">Cargando pregunta…</h1>
        <h1 v-else-if="questionPresentationState === 'missing'">Esperando la pregunta…</h1>
        <h1 v-else>No se pudo cargar la pregunta</h1>

        <div v-if="questionPresentationState === 'error'" class="question-load-error" role="alert">
          <p>{{ questionError || 'No se encontró una pregunta activa para esta ronda.' }}</p>
          <button class="media-activation" type="button" @click="refresh">Volver a intentar</button>
        </div>
        <p v-else-if="questionPresentationState === 'missing'" class="display-hint" role="status">
          El moderador todavía no seleccionó una pregunta para esta ronda.
        </p>
        <p v-else-if="questionPresentationState === 'loading'" class="display-hint" role="status">
          Estamos preparando el enunciado y sus opciones.
        </p>

        <img
          v-if="question?.media?.type === 'image'"
          class="question-media"
          :src="question.media.src"
          :alt="question.media.alt || 'Imagen de referencia para la pregunta'"
        >
        <video
          v-else-if="question?.media?.type === 'video'"
          ref="questionVideo"
          class="question-media"
          :src="question.media.src"
          :aria-label="question.media.alt || 'Video de referencia para la pregunta'"
          controls
          playsinline
        />
        <div v-else-if="question" class="question-media-placeholder" role="note">
          <span class="placeholder-mark">PRE</span>
          <strong>{{ question.category || 'Pregunta del evento' }}</strong>
          <span>Esta pregunta todavía no tiene imagen ni video.</span>
        </div>
        <p v-if="mediaError" class="display-hint" role="alert">El navegador bloqueó el video. Volvé a activar audio y video para continuar.</p>

        <div v-if="question" class="display-options" aria-label="Opciones de respuesta">
          <article v-for="letter in answerLetters" :key="letter" class="display-option" :class="{ 'is-correct': isCorrectAnswerVisible && question.correctAnswer === letter }">
            <span class="option-letter">{{ letter }}</span><span>{{ question.options[letter] }}</span>
          </article>
        </div>

        <section v-if="visibility.showDistribution" class="distribution-panel" aria-label="Distribución de respuestas">
          <h2>Respuestas de todas las mesas</h2>
          <div class="distribution-grid">
            <div v-for="letter in answerLetters" :key="letter" class="distribution-item" :class="{ 'is-correct': isCorrectAnswerVisible && question?.correctAnswer === letter }">
              <span class="distribution-label">{{ letter }}</span>
              <div class="distribution-track"><span :style="{ width: distributionWidth(letter) }" /></div>
              <strong>{{ gameState.vote_distribution?.[letter] ?? 0 }}</strong>
            </div>
          </div>
        </section>
        <p v-if="isCorrectAnswerVisible && question?.correctAnswer" class="reveal-banner" role="status">
          La respuesta correcta es {{ question.correctAnswer }}: {{ question.options[question.correctAnswer] }}
        </p>
        <p v-else-if="gameState.phase === 'VOTING_CLOSED'" class="display-hint">La votación está cerrada. Revisemos cómo respondió cada equipo.</p>
      </div>

      <aside class="display-progress">
        <p class="eyebrow">Avance de las mesas</p>
        <article v-for="table in tables" :key="table.id" class="progress-table">
          <div class="progress-heading">
            <span>{{ table.name }}</span>
            <strong>{{ table.answered_count }} / {{ table.present_count }}</strong>
          </div>
          <div class="progress-track" role="progressbar" :aria-label="`Respuestas de ${table.name}`" :aria-valuenow="table.answered_count" :aria-valuemin="0" :aria-valuemax="table.present_count">
            <span :style="{ width: progressWidth(table) }" />
          </div>
        </article>
      </aside>
    </section>
  </main>
</template>

<script setup lang="ts">
import { computed, onBeforeUnmount, ref, watch } from 'vue'
import { getDisplayCue, getDisplayVisibility, getQuestionPresentationState } from '../../shared/display'
import type { GamePhase } from '../../shared/game'
import type { PodiumResult } from '../../shared/podium'
import type { AnswerOption } from '../../shared/question'

const answerLetters: AnswerOption[] = ['A', 'B', 'C', 'D']
const { connectionStatus, gameState, hasSchema, isConfigured, question, questionError, questionLoading, refresh, tables } = usePublicGameState()
const questionVideo = ref<HTMLVideoElement | null>(null)
const mediaActivated = ref(false)
const mediaError = ref(false)
const isCelebrating = ref(false)
const podium = ref<PodiumResult[]>([])
const podiumLoading = ref(false)
const podiumError = ref('')
let audioContext: AudioContext | null = null
let tensionTimer: number | undefined
let celebrationTimer: number | undefined
let previousPhase: GamePhase | null = null
const confettiColors = ['#b8de4e', '#f5f7f4', '#f4c95d', '#4fd1c5']

const visibility = computed(() => getDisplayVisibility(gameState.value?.phase ?? 'LOBBY'))
const isCorrectAnswerVisible = computed(() => visibility.value.showCorrectAnswer)
const questionPresentationState = computed(() => getQuestionPresentationState(
  gameState.value?.current_question_id ?? null,
  questionLoading.value,
  Boolean(question.value),
  questionError.value || null,
))
const statusTone = computed(() => connectionStatus.value === 'Conectado' ? 'is-connected' : 'is-disconnected')
const rankedPodium = computed(() => podium.value.filter(({ rank }) => rank !== null))

async function syncVideo(shouldPlay = gameState.value?.media_playing ?? false) {
  if (!mediaActivated.value || !questionVideo.value) return
  if (!shouldPlay) {
    questionVideo.value.pause()
    return
  }
  try {
    await questionVideo.value.play()
    mediaError.value = false
  }
  catch {
    mediaError.value = true
  }
}

async function activateMedia() {
  mediaActivated.value = true
  if (typeof window !== 'undefined') {
    const AudioContextConstructor = window.AudioContext
    if (AudioContextConstructor && !audioContext) audioContext = new AudioContextConstructor()
    if (audioContext?.state === 'suspended') await audioContext.resume()
  }
  await syncVideo()
  if (gameState.value?.phase === 'QUESTION') startTension()
}

async function loadPodium() {
  podiumLoading.value = true
  podiumError.value = ''
  try {
    podium.value = await $fetch<PodiumResult[]>('/api/display-podium')
  }
  catch {
    podiumError.value = 'No se pudieron cargar los resultados. Revisá la conexión e intentá de nuevo.'
  }
  finally {
    podiumLoading.value = false
  }
}

function percentage(value: number | null): string {
  return value === null ? '—' : `${Math.round(value * 100)}%`
}

function playTone(frequency: number, delay = 0, duration = 0.22, type: OscillatorType = 'sine') {
  if (!audioContext || !mediaActivated.value) return
  const oscillator = audioContext.createOscillator()
  const gain = audioContext.createGain()
  const startsAt = audioContext.currentTime + delay
  oscillator.type = type
  oscillator.frequency.setValueAtTime(frequency, startsAt)
  gain.gain.setValueAtTime(0.0001, startsAt)
  gain.gain.exponentialRampToValueAtTime(0.12, startsAt + 0.025)
  gain.gain.exponentialRampToValueAtTime(0.0001, startsAt + duration)
  oscillator.connect(gain)
  gain.connect(audioContext.destination)
  oscillator.start(startsAt)
  oscillator.stop(startsAt + duration + 0.02)
}

function startTension() {
  if (!mediaActivated.value || tensionTimer !== undefined) return
  const pulse = () => {
    playTone(196, 0, 0.3, 'triangle')
    playTone(220, 0.34, 0.3, 'triangle')
  }
  pulse()
  tensionTimer = window.setInterval(pulse, 1800)
}

function stopTension() {
  if (tensionTimer !== undefined) window.clearInterval(tensionTimer)
  tensionTimer = undefined
}

function celebrate() {
  if (window.matchMedia('(prefers-reduced-motion: reduce)').matches) return
  isCelebrating.value = true
  if (celebrationTimer !== undefined) window.clearTimeout(celebrationTimer)
  celebrationTimer = window.setTimeout(() => { isCelebrating.value = false }, 2600)
}

function confettiStyle(index: number) {
  return {
    left: `${(index * 37) % 100}%`,
    animationDelay: `${(index % 12) * 0.08}s`,
    backgroundColor: confettiColors[index % confettiColors.length],
    transform: `rotate(${(index * 53) % 360}deg)`,
  }
}

watch(() => gameState.value?.media_playing, value => void syncVideo(value ?? false))
watch(() => question.value?.media?.src, () => void syncVideo())
watch(() => gameState.value?.phase, (phase) => {
  if (!phase) return
  if (phase === 'FINISHED') void loadPodium()
  else podium.value = []
  const cue = getDisplayCue(previousPhase, phase)
  previousPhase = phase
  if (phase !== 'QUESTION') stopTension()
  if (cue === 'tension') startTension()
  if (cue === 'close') { playTone(440, 0, 0.34); playTone(330, 0.38, 0.42) }
  if (cue === 'reveal') { playTone(523, 0, 0.28); playTone(659, 0.16, 0.32); celebrate() }
  if (cue === 'next-question') { playTone(784, 0, 0.16); playTone(988, 0.14, 0.3); startTension() }
})

onBeforeUnmount(() => {
  stopTension()
  if (celebrationTimer !== undefined) window.clearTimeout(celebrationTimer)
  if (audioContext) void audioContext.close()
})

function progressWidth(table: { answered_count: number, present_count: number }): string {
  if (table.present_count <= 0) return '0%'
  return `${Math.min(100, Math.round(table.answered_count / table.present_count * 100))}%`
}

function distributionWidth(letter: AnswerOption): string {
  const distribution = gameState.value?.vote_distribution
  const maximum = Math.max(1, ...answerLetters.map(option => distribution?.[option] ?? 0))
  return `${Math.round((distribution?.[letter] ?? 0) / maximum * 100)}%`
}
</script>

<style scoped>
.display-shell { min-height: 100vh; padding: clamp(18px, 3vw, 42px); color: #f5f7f4; background: radial-gradient(ellipse at 78% 8%, rgb(22 125 133 / 26%), transparent 36rem), linear-gradient(145deg, #073b4c, #042a38); }
.confetti { position: fixed; z-index: 5; inset: 0; overflow: hidden; pointer-events: none; }
.confetti span { position: absolute; top: -12px; width: 9px; height: 15px; border-radius: 2px; animation: confetti-fall 2.3s ease-in forwards; }
@keyframes confetti-fall { to { transform: translateY(110vh) rotate(720deg); opacity: 0; } }
.display-header { display: flex; justify-content: space-between; align-items: center; gap: 20px; max-width: 1600px; margin: 0 auto; }
.display-header-actions { display: flex; align-items: center; gap: 15px; }
.media-activation { min-height: 42px; padding: 0 13px; border: 1px solid rgb(184 222 78 / 45%); border-radius: 11px; color: #d7f18c; background: rgb(184 222 78 / 8%); font-size: 11px; font-weight: 700; cursor: pointer; }
.media-activation:hover { background: rgb(184 222 78 / 16%); }
.display-brand { display: inline-flex; align-items: center; gap: 12px; font: 700 20px 'Space Grotesk', sans-serif; }
.display-status { display: inline-flex; align-items: center; gap: 9px; color: #bdd1d1; font-size: 13px; }
.status-dot { width: 9px; height: 9px; flex: 0 0 9px; border-radius: 50%; background: #e4b75c; }
.status-dot.is-online, .display-status.is-connected .status-dot { background: #b8de4e; box-shadow: 0 0 12px rgb(184 222 78 / 55%); }
.display-status.is-disconnected .status-dot, .status-dot.is-offline { background: #e4b75c; }
.display-lobby, .display-finished { width: min(100%, 1060px); margin: clamp(34px, 8vh, 90px) auto 0; text-align: center; }
.display-finished { width: min(100%, 1160px); margin-top: clamp(24px, 5vh, 56px); }
.podium-cards { display: grid; grid-template-columns: repeat(3, minmax(0, 1fr)); align-items: end; gap: 14px; margin: 34px 0; }
.podium-card { display: grid; justify-items: center; gap: 8px; min-height: 190px; padding: 20px 14px; border: 1px solid rgb(213 234 228 / 18%); border-radius: 18px; background: rgb(6 50 64 / 72%); animation: podium-rise .55s ease-out both; }
.podium-card.place-1 { min-height: 230px; border-color: rgb(184 222 78 / 65%); background: linear-gradient(160deg, rgb(184 222 78 / 19%), rgb(6 50 64 / 82%)); }
.podium-card.place-2 { animation-delay: .1s; }
.podium-card.place-3 { animation-delay: .2s; }
.podium-medal { font-size: 30px; }
.podium-place { color: #d7f18c; font-size: 12px; font-weight: 700; letter-spacing: .1em; text-transform: uppercase; }
.podium-card h2 { margin: 0; font: 600 clamp(16px, 2vw, 22px) 'Space Grotesk', sans-serif; }
.podium-card > strong { color: #d7f18c; font: 700 clamp(30px, 4vw, 44px) 'Space Grotesk', sans-serif; }
.podium-card small, .final-ranking small { color: #a8c0c2; font-size: 11px; }
.final-ranking { max-width: 820px; margin: 0 auto 36px; padding: 20px; border: 1px solid rgb(213 234 228 / 15%); border-radius: 18px; background: rgb(6 50 64 / 70%); text-align: left; }
.final-ranking h2 { margin: 0 0 14px; font: 600 20px 'Space Grotesk', sans-serif; }
.final-ranking ol { display: grid; gap: 8px; margin: 0; padding: 0; list-style: none; }
.final-ranking li { display: grid; grid-template-columns: 32px minmax(0, 1fr) auto auto; align-items: center; gap: 12px; padding: 11px; border-radius: 10px; background: rgb(255 255 255 / 4%); }
.final-ranking li.no-score { opacity: .6; }
.ranking-place { color: #d7f18c; font-weight: 700; }
.final-ranking li > span:nth-child(3) { color: #d7f18c; font-weight: 700; }
.podium-error { display: grid; justify-items: center; gap: 8px; }
@keyframes podium-rise { from { opacity: 0; transform: translateY(18px); } to { opacity: 1; transform: translateY(0); } }
.eyebrow { color: #d7f18c; font-size: 12px; font-weight: 700; letter-spacing: .16em; text-transform: uppercase; }
.display-lobby h1, .display-finished h1, .display-question-column h1 { margin: 18px 0; font: 600 clamp(2.8rem, 7.8vw, 6.4rem)/.98 'Space Grotesk', sans-serif; letter-spacing: -.07em; }
.display-intro, .display-hint { color: #a8c0c2; font-size: clamp(14px, 1.4vw, 19px); line-height: 1.6; }
.display-table-grid { display: grid; grid-template-columns: repeat(4, minmax(0, 1fr)); gap: 12px; margin-top: clamp(28px, 5vh, 52px); text-align: left; }
.display-table-card { display: grid; grid-template-columns: auto 1fr; align-items: center; gap: 8px 11px; padding: 15px; border: 1px solid rgb(213 234 228 / 15%); border-radius: 14px; background: rgb(6 50 64 / 68%); font-size: 13px; }
.display-table-card strong { grid-column: 2; color: #d7f18c; font-size: 11px; }
.display-hint { margin-top: 24px; font-size: 13px; }
.display-game { display: grid; grid-template-columns: minmax(0, 1fr) minmax(260px, 340px); gap: clamp(24px, 4vw, 64px); max-width: 1600px; margin: clamp(28px, 6vh, 64px) auto 0; }
.display-question-column h1 { max-width: 1100px; font-size: clamp(2.4rem, 5vw, 5.2rem); }
.question-media { display: block; max-width: 100%; max-height: min(40vh, 450px); margin: 24px auto; border-radius: 18px; object-fit: contain; }
.question-media-placeholder { display: grid; justify-items: center; gap: 8px; min-height: 150px; margin: 24px 0; padding: 24px; border: 1px dashed rgb(184 222 78 / 35%); border-radius: 18px; color: #a8c0c2; background: radial-gradient(ellipse at 50% 0%, rgb(22 125 133 / 24%), transparent 65%), rgb(6 50 64 / 48%); text-align: center; }
.question-media-placeholder strong { color: #d7f18c; font: 600 16px 'Space Grotesk', sans-serif; }
.placeholder-mark { display: grid; width: 44px; height: 44px; place-items: center; border: 1px solid rgb(184 222 78 / 55%); border-radius: 14px; color: #d7f18c; font-size: 12px; font-weight: 700; }
.question-load-error { display: grid; justify-items: start; gap: 8px; margin: 20px 0; padding: 16px; border: 1px solid rgb(255 160 130 / 45%); border-radius: 14px; color: #ffd0c3; background: rgb(116 37 27 / 24%); }
.question-load-error p { margin: 0; line-height: 1.5; }
.display-options { display: grid; grid-template-columns: repeat(2, minmax(0, 1fr)); gap: 12px; margin-top: 32px; }
.display-option { display: flex; align-items: center; gap: 15px; min-height: 68px; padding: 12px 16px; border: 1px solid rgb(213 234 228 / 18%); border-radius: 15px; background: rgb(6 50 64 / 68%); font-size: clamp(14px, 1.5vw, 19px); }
.option-letter, .distribution-label { display: grid; flex: 0 0 38px; width: 38px; height: 38px; place-items: center; border-radius: 12px; color: #d7f18c; background: rgb(184 222 78 / 12%); font-weight: 700; }
.display-option.is-correct { border-color: #b8de4e; background: rgb(184 222 78 / 12%); }
.display-progress, .distribution-panel { padding: 20px; border: 1px solid rgb(213 234 228 / 15%); border-radius: 18px; background: rgb(6 50 64 / 76%); }
.display-progress { align-self: start; }
.progress-table { margin-top: 21px; }
.progress-heading { display: flex; justify-content: space-between; gap: 12px; margin-bottom: 8px; color: #d9e5e3; font-size: 12px; }
.progress-heading strong { color: #d7f18c; white-space: nowrap; }
.progress-track, .distribution-track { height: 7px; overflow: hidden; border-radius: 999px; background: rgb(255 255 255 / 10%); }
.progress-track span, .distribution-track span { display: block; height: 100%; border-radius: inherit; background: #b8de4e; transition: width .25s ease; }
.distribution-panel { margin-top: 24px; }
.distribution-panel h2 { margin: 0 0 18px; font: 600 19px 'Space Grotesk', sans-serif; }
.distribution-grid { display: grid; grid-template-columns: repeat(2, minmax(0, 1fr)); gap: 12px 20px; }
.distribution-item { display: grid; grid-template-columns: 38px 1fr 24px; align-items: center; gap: 9px; }
.distribution-label { width: 30px; height: 30px; flex-basis: 30px; font-size: 12px; }
.distribution-item strong { text-align: right; color: #d9e5e3; font-size: 12px; }
.distribution-item.is-correct .distribution-label { color: #18320b; background: #b8de4e; }
.distribution-item.is-correct .distribution-track span { background: #d7f18c; }
.reveal-banner { margin-top: 20px; padding: 16px 18px; border: 1px solid rgb(184 222 78 / 60%); border-radius: 14px; color: #eaffbe; background: rgb(184 222 78 / 12%); font-weight: 700; }
@media (max-width: 900px) { .display-table-grid { grid-template-columns: repeat(2, minmax(0, 1fr)); } .display-game { grid-template-columns: 1fr; } .display-progress { display: grid; grid-template-columns: repeat(2, minmax(0, 1fr)); gap: 0 18px; } .display-progress .eyebrow { grid-column: 1 / -1; } }
@media (max-width: 560px) { .display-shell { padding: 18px 16px; } .display-brand { font-size: 16px; } .display-header { align-items: flex-start; } .display-header-actions { align-items: flex-end; flex-direction: column-reverse; gap: 8px; } .media-activation { padding: 0 9px; font-size: 10px; } .display-table-grid, .display-options { grid-template-columns: 1fr; } .display-option { min-height: 56px; } .display-progress { display: block; } .distribution-grid { grid-template-columns: 1fr; } }
@media (prefers-reduced-motion: reduce) { .progress-track span, .distribution-track span { transition: none; } .confetti { display: none; } .podium-card { animation: none; } }
@media (max-width: 680px) { .podium-cards { grid-template-columns: 1fr; align-items: stretch; } .podium-card, .podium-card.place-1 { min-height: unset; } .final-ranking li { grid-template-columns: 26px minmax(0, 1fr) auto; } .final-ranking small { grid-column: 2 / -1; } }
</style>
