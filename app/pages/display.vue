<template>
  <main class="display-shell" :class="{ 'is-lobby': gameState?.phase === 'LOBBY' || !gameState }">
    <div v-if="isCelebrating" class="confetti" aria-hidden="true">
      <span v-for="index in 36" :key="index" :style="confettiStyle(index)" />
    </div>
    <header class="display-header">
      <NuxtLink class="display-brand" to="/" aria-label="Yo estuve ahí, inicio">
        <img class="brand-logo" src="/logo-pre.png" alt="Área Preadolescentes">
        <span class="display-brand-copy">
          <span>Yo estuve ahí</span>
          <small>Proyección en pantalla</small>
        </span>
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
      <div class="lobby-hero">
        <p class="lobby-event"><span aria-hidden="true">🏆</span> PREMIOS TWINS · 2026</p>
        <h1>Yo estuve <span>ahí.</span></h1>
        <div class="lobby-intro">
          <h2>¿Están listos para jugar?</h2>
          <p class="display-intro">Cada mesa responde en equipo. ¡Que comience el desafío!</p>
        </div>
      </div>
      <div class="display-table-grid" aria-label="Conexión de las mesas">
        <article v-for="table in tables" :key="table.id" class="display-table-card" :class="table.is_connected ? 'is-connected' : 'is-waiting'">
          <header class="table-card-heading">
            <span class="status-dot" :class="table.is_connected ? 'is-online' : 'is-offline'" />
            <h3>{{ table.name }}</h3>
          </header>
          <div class="table-card-status" :class="table.is_connected ? 'is-connected' : 'is-waiting'">
            <strong>{{ table.is_connected ? 'Conectada' : 'Esperando' }}</strong>
            <span>{{ table.is_connected ? 'Líder en línea' : 'Sin líder' }}</span>
          </div>
        </article>
      </div>
      <p v-if="!hasSchema" class="display-hint">
        {{ isConfigured ? 'Aplicá la migración de Supabase para conectar las mesas.' : 'Configurá Supabase para iniciar la sala en vivo.' }}
      </p>
    </section>

    <section v-else-if="gameState.phase === 'FINISHED'" class="display-finished">
      <p class="eyebrow">Premios Twins · 2026</p>
      <h1>¡Gran trabajo, equipos!</h1>
      <p class="display-intro">Cada mesa suma un punto por cada pregunta que responda correctamente.</p>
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
            <strong>{{ item.correctAnswers }} {{ item.correctAnswers === 1 ? 'punto' : 'puntos' }}</strong>
            <small>{{ item.roundCount }} {{ item.roundCount === 1 ? 'voto' : 'votos' }} de mesa</small>
          </article>
        </div>
        <section class="final-ranking" aria-labelledby="ranking-title">
          <h2 id="ranking-title">Ranking de mesas</h2>
          <ol>
            <li v-for="item in podium" :key="item.id" :class="{ 'no-score': item.rank === null }">
              <span class="ranking-place">{{ item.rank ?? '—' }}</span>
              <strong>{{ item.name }}</strong>
              <span>{{ item.correctAnswers }} {{ item.correctAnswers === 1 ? 'punto' : 'puntos' }}</span>
              <small>{{ item.rank === null ? 'Sin votos registrados' : `${item.roundCount} ${item.roundCount === 1 ? 'voto' : 'votos'} de mesa` }}</small>
            </li>
          </ol>
        </section>
      </template>
    </section>

    <section v-else class="display-game" :class="{
      'has-distribution': visibility.showDistribution,
      'has-media': hasQuestionMedia,
      'is-revealed': isCorrectAnswerVisible,
    }">
      <div class="display-question-content">
        <p class="question-eyebrow">Pregunta {{ gameState.question_index + 1 }}<span v-if="question?.category"> · {{ question.category }}</span></p>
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
        <p v-if="mediaError" class="display-hint" role="alert">El navegador bloqueó el video. Volvé a activar audio y video para continuar.</p>
      </div>

      <figure v-if="hasQuestionMedia" class="question-media-panel">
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
        <figcaption><span aria-hidden="true">▧</span>{{ question?.category || 'Imagen de la pregunta' }}</figcaption>
      </figure>

      <aside v-if="visibility.showDistribution" class="distribution-panel" :class="{ 'is-revealed': isCorrectAnswerVisible }" aria-label="Distribución de respuestas">
        <header class="distribution-heading">
          <h2>Votos</h2>
          <span>{{ EVENT_TABLES.length }} mesas</span>
        </header>
        <div class="distribution-chart">
          <div
            v-for="bar in voteDistributionBars"
            :key="bar.letter"
            class="distribution-bar-item"
            :class="{
              'is-correct': isCorrectAnswerVisible && question?.correctAnswer === bar.letter,
              'is-revealed': isCorrectAnswerVisible,
            }"
            role="img"
            :aria-label="`${bar.letter}: ${bar.count} votos`"
          >
            <strong>{{ bar.count }}</strong>
            <div class="distribution-bar-track"><span :style="{ height: `${bar.heightPercent}%` }" /></div>
            <span class="distribution-label">{{ bar.letter }}</span>
          </div>
        </div>
      </aside>

      <div v-if="question" class="display-options" aria-label="Opciones de respuesta">
        <article
          v-for="letter in answerLetters"
          :key="letter"
          class="display-option"
          :class="{
            'is-correct': isCorrectAnswerVisible && question.correctAnswer === letter,
            'is-revealed': isCorrectAnswerVisible,
          }"
        >
          <span class="option-letter">{{ letter }}</span>
          <span class="option-text">{{ question.options[letter] }}</span>
          <span v-if="isCorrectAnswerVisible && question.correctAnswer === letter" class="correct-indicator" aria-hidden="true">✓</span>
        </article>
      </div>

      <section v-if="gameState.phase === 'VOTING_CLOSED'" class="vote-closed-status" role="status">
        <span class="vote-state-icon" aria-hidden="true">▣</span>
        <p>La votación está cerrada. Revisemos cómo respondió cada equipo.</p>
        <strong>Esperando revelación</strong>
      </section>

      <section v-if="isCorrectAnswerVisible && question?.correctAnswer" class="reveal-banner" role="status">
        <span class="reveal-icon" aria-hidden="true">★</span>
        <p>La respuesta correcta es {{ question.correctAnswer }}: {{ question.options[question.correctAnswer] }}</p>
      </section>
    </section>
  </main>
</template>

<script setup lang="ts">
import { computed, onBeforeUnmount, ref, watch } from 'vue'
import { getDisplayCue, getDisplayVisibility, getQuestionPresentationState, getVoteDistributionBars } from '../../shared/display'
import type { GamePhase } from '../../shared/game'
import type { PodiumResult } from '../../shared/podium'
import type { AnswerOption } from '../../shared/question'
import { EVENT_TABLES } from '../../shared/tables'

const answerLetters: AnswerOption[] = ['A', 'B', 'C', 'D']
const { connectionStatus, gameState, hasSchema, isConfigured, question, questionError, questionLoading, refresh, tables } = usePublicGameState({
  preloadQuestionBank: true,
})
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
const confettiColors = ['#a8d800', '#ffffff', '#00b8c0', '#003858']

const visibility = computed(() => getDisplayVisibility(gameState.value?.phase ?? 'LOBBY'))
const isCorrectAnswerVisible = computed(() => visibility.value.showCorrectAnswer)
const hasQuestionMedia = computed(() => question.value?.media?.type === 'image' || question.value?.media?.type === 'video')
const questionPresentationState = computed(() => getQuestionPresentationState(
  gameState.value?.current_question_id ?? null,
  questionLoading.value,
  Boolean(question.value),
  questionError.value || null,
))
const voteDistributionBars = computed(() => getVoteDistributionBars(gameState.value?.vote_distribution))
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

</script>

<style scoped>
.display-shell { min-height: 100vh; padding: clamp(18px, 3vw, 42px); color: var(--ink); background: radial-gradient(ellipse at 78% 8%, rgb(0 184 192 / 7%), transparent 36rem), #fff; }
.display-shell.is-lobby { color: #0a2239; background: radial-gradient(ellipse at 50% 0%, rgb(34 184 207 / 12%), transparent 40rem), #eef7f9; }
.confetti { position: fixed; z-index: 5; inset: 0; overflow: hidden; pointer-events: none; }
.confetti span { position: absolute; top: -12px; width: 9px; height: 15px; border-radius: 2px; animation: confetti-fall 2.3s ease-in forwards; }
@keyframes confetti-fall { to { transform: translateY(110vh) rotate(720deg); opacity: 0; } }
.display-header { display: flex; justify-content: space-between; align-items: center; gap: 20px; max-width: 1600px; margin: 0 auto; }
.display-header-actions { display: flex; align-items: center; gap: 15px; }
.media-activation { min-height: 42px; padding: 0 13px; border: 1px solid rgb(0 184 192 / 40%); border-radius: 11px; color: var(--teal); background: rgb(0 184 192 / 7%); font-size: 11px; font-weight: 700; cursor: pointer; }
.media-activation:hover { background: rgb(0 184 192 / 14%); }
.display-brand .brand-logo { width: 110px; height: 56px; }
.display-brand { display: inline-flex; align-items: center; gap: 12px; font: 700 20px 'Space Grotesk', sans-serif; }
.display-brand-copy { display: grid; gap: 3px; }
.display-brand-copy small { color: var(--muted); font: 500 11px 'DM Sans', sans-serif; }
.display-status { display: inline-flex; align-items: center; gap: 9px; color: var(--muted); font-size: 13px; }
.status-dot { width: 9px; height: 9px; flex: 0 0 9px; border-radius: 50%; background: #b37a00; }
.status-dot.is-online, .display-status.is-connected .status-dot { background: #13834b; box-shadow: 0 0 0 3px rgb(19 131 75 / 13%); }
.display-status.is-disconnected .status-dot, .status-dot.is-offline { background: #b37a00; }
.display-lobby, .display-finished { width: min(100%, 1060px); margin: clamp(34px, 8vh, 90px) auto 0; text-align: center; }
.display-lobby { width: min(100%, 1380px); margin-top: clamp(28px, 5vh, 58px); }
.lobby-hero { display: flex; flex-direction: column; align-items: center; gap: 12px; text-align: center; }
.lobby-event { display: inline-flex; align-items: center; gap: 8px; margin: 0; padding: 8px 14px; border-radius: 999px; color: #0a2239; background: #a8d800; font-size: 10px; font-weight: 700; letter-spacing: .12em; }
.display-shell.is-lobby .display-lobby h1 { margin: 8px 0 6px; color: #0a2239; font: 800 clamp(3rem, 6vw, 5.5rem)/1.04 'Space Grotesk', sans-serif; letter-spacing: -.075em; }
.display-shell.is-lobby .display-lobby h1 span { color: #006876; }
.lobby-intro { display: grid; justify-items: center; gap: 5px; }
.lobby-intro h2 { margin: 0; color: #0a2239; font: 700 clamp(18px, 2.3vw, 25px)/1.3 'Space Grotesk', sans-serif; }
.lobby-intro .display-intro { margin: 0; color: #334861; }
.display-finished { width: min(100%, 1160px); margin-top: clamp(24px, 5vh, 56px); }
.podium-cards { display: grid; grid-template-columns: repeat(3, minmax(0, 1fr)); align-items: end; gap: 14px; margin: 34px 0; }
.podium-card { display: grid; justify-items: center; gap: 8px; min-height: 190px; padding: 20px 14px; border: 1px solid var(--line); border-radius: 18px; background: #fff; box-shadow: 0 8px 28px rgb(0 56 88 / 5%); animation: podium-rise .55s ease-out both; }
.podium-card.place-1 { min-height: 230px; border-color: rgb(0 184 192 / 60%); background: linear-gradient(160deg, rgb(0 184 192 / 8%), #fff 72%); }
.podium-card.place-2 { animation-delay: .1s; }
.podium-card.place-3 { animation-delay: .2s; }
.podium-medal { font-size: 30px; }
.podium-place { color: var(--teal); font-size: 12px; font-weight: 700; letter-spacing: .1em; text-transform: uppercase; }
.podium-card h2 { margin: 0; font: 600 clamp(16px, 2vw, 22px) 'Space Grotesk', sans-serif; }
.podium-card > strong { color: var(--teal); font: 700 clamp(30px, 4vw, 44px) 'Space Grotesk', sans-serif; }
.podium-card small, .final-ranking small { color: var(--muted); font-size: 11px; }
.final-ranking { max-width: 820px; margin: 0 auto 36px; padding: 20px; border: 1px solid var(--line); border-radius: 18px; background: #fff; box-shadow: 0 8px 28px rgb(0 56 88 / 5%); text-align: left; }
.final-ranking h2 { margin: 0 0 14px; font: 600 20px 'Space Grotesk', sans-serif; }
.final-ranking ol { display: grid; gap: 8px; margin: 0; padding: 0; list-style: none; }
.final-ranking li { display: grid; grid-template-columns: 32px minmax(0, 1fr) auto auto; align-items: center; gap: 12px; padding: 11px; border-radius: 10px; background: #f7fbfc; }
.final-ranking li.no-score { opacity: .6; }
.ranking-place { color: var(--teal); font-weight: 700; }
.final-ranking li > span:nth-child(3) { color: var(--teal); font-weight: 700; }
.podium-error { display: grid; justify-items: center; gap: 8px; }
@keyframes podium-rise { from { opacity: 0; transform: translateY(18px); } to { opacity: 1; transform: translateY(0); } }
.eyebrow { color: var(--teal); font-size: 12px; font-weight: 700; letter-spacing: .16em; text-transform: uppercase; }
.display-lobby h1, .display-finished h1, .display-question-column h1 { margin: 18px 0; font: 600 clamp(2.8rem, 7.8vw, 6.4rem)/.98 'Space Grotesk', sans-serif; letter-spacing: -.07em; }
.display-intro, .display-hint { color: var(--muted); font-size: clamp(14px, 1.4vw, 19px); line-height: 1.6; }
.display-table-grid { display: grid; grid-template-columns: repeat(4, minmax(0, 1fr)); gap: 14px; margin-top: clamp(28px, 5vh, 52px); text-align: left; }
.display-table-card { display: flex; min-height: 118px; flex-direction: column; justify-content: space-between; gap: 13px; padding: 17px; border: 2px solid #22b8cf; border-radius: 17px; color: #fff; background: #0a2239; font-size: 13px; }
.display-table-card.is-connected { border-color: #a8d800; }
.table-card-heading, .table-card-status { display: flex; align-items: center; gap: 9px; }
.table-card-heading h3 { overflow-wrap: anywhere; margin: 0; color: #fff; font: 700 15px/1.35 'Space Grotesk', sans-serif; }
.table-card-status { justify-content: space-between; gap: 8px; padding-top: 11px; border-top: 1px solid #1c3249; }
.table-card-status strong { color: #d8f3f6; font-size: 10px; letter-spacing: .08em; text-transform: uppercase; }
.table-card-status span { color: #d8f3f6; font-size: 11px; }
.table-card-status.is-connected strong { color: #a8d800; }
.table-card-status.is-waiting strong { color: #d8f3f6; }
.display-hint { margin-top: 24px; font-size: 13px; }
.display-game { display: grid; max-width: 1600px; grid-template-columns: minmax(0, 1fr); grid-template-areas: "question" "media" "chart" "answers" "state"; align-items: center; gap: clamp(20px, 3vh, 32px); margin: clamp(28px, 6vh, 64px) auto 0; }
.display-game:not(.has-media):not(.has-distribution) { grid-template-areas: "question" "answers"; }
.display-game.has-media:not(.has-distribution) { grid-template-columns: minmax(0, 7fr) minmax(280px, 5fr); grid-template-areas: "question media" "answers media"; align-items: stretch; gap: clamp(22px, 3vw, 40px); }
.display-game.has-distribution:not(.has-media) { grid-template-columns: minmax(0, 2fr) minmax(340px, 1fr); grid-template-areas: "question chart" "answers answers" "state state"; }
.display-game.has-distribution.has-media { grid-template-columns: repeat(12, minmax(0, 1fr)); grid-template-areas: "question question question question question question question media media media media media" "answers answers answers answers answers answers answers chart chart chart chart chart" "state state state state state state state state state state state state"; align-items: stretch; }
.display-question-content { display: flex; min-width: 0; grid-area: question; flex-direction: column; justify-content: center; gap: clamp(18px, 3vh, 30px); }
.display-game:not(.has-media) .display-question-content { width: min(100%, 1120px); margin: 0 auto; align-items: center; text-align: center; }
.display-game.has-distribution .display-question-content { width: auto; margin: 0; align-items: flex-start; text-align: left; }
.question-eyebrow { display: inline-flex; align-items: center; gap: 4px; width: fit-content; margin: 0; padding: 8px 14px; border-radius: 999px; color: #0a2239; background: #a8d800; font-size: 10px; font-weight: 700; letter-spacing: .1em; text-transform: uppercase; }
.display-question-content h1 { max-width: 1100px; margin: 0; color: #0a2239; font: 700 clamp(2.6rem, 5vw, 4.7rem)/1.08 'Space Grotesk', sans-serif; letter-spacing: -.065em; text-wrap: balance; }
.display-game.has-media .display-question-content h1 { font-size: clamp(2.2rem, 3.6vw, 3.6rem); }
.display-game:not(.has-media) .display-question-content h1 { font-size: clamp(3rem, 6vw, 5.4rem); }
.display-game.has-distribution:not(.has-media) .display-question-content h1 { font-size: clamp(2.6rem, 4.6vw, 4.5rem); }
.question-media-panel { position: relative; min-width: 0; min-height: clamp(360px, 56vh, 660px); grid-area: media; margin: 0; overflow: hidden; border-radius: 22px; background: #0a2239; box-shadow: 0 18px 42px rgb(10 34 57 / 16%); }
.display-game.has-distribution.has-media .question-media-panel { width: 100%; min-height: clamp(220px, 32vh, 360px); aspect-ratio: 16 / 9; justify-self: stretch; }
.question-media { position: absolute; inset: 0; display: block; width: 100%; height: 100%; object-fit: cover; }
.question-media-panel video { object-fit: contain; }
.question-media-panel figcaption { position: absolute; right: 16px; bottom: 16px; left: 16px; display: inline-flex; align-items: center; gap: 8px; width: fit-content; max-width: calc(100% - 32px); padding: 8px 12px; overflow: hidden; border: 1px solid #22b8cf; border-radius: 999px; color: #d8f3f6; background: rgb(10 34 57 / 92%); font-size: 11px; font-weight: 700; text-overflow: ellipsis; white-space: nowrap; }
.question-media-panel figcaption span { color: #a8d800; font-size: 17px; }
.question-load-error { display: grid; justify-items: start; gap: 8px; margin: 20px 0; padding: 16px; border: 1px solid rgb(255 160 130 / 45%); border-radius: 14px; color: #ffd0c3; background: rgb(116 37 27 / 24%); }
.question-load-error p { margin: 0; line-height: 1.5; }
.display-options { display: grid; width: 100%; grid-area: answers; grid-template-columns: repeat(2, minmax(0, 1fr)); gap: 12px; text-align: left; }
.display-option { display: flex; align-items: center; gap: 14px; min-height: 84px; padding: 15px 18px; border: 2px solid #22b8cf; border-radius: 16px; color: #fff; background: #0a2239; font-size: clamp(14px, 1.5vw, 19px); font-weight: 600; line-height: 1.4; }
.option-text { flex: 1; }
.correct-indicator { color: #0a2239; font-size: 24px; font-weight: 800; }
.option-letter { display: grid; flex: 0 0 44px; width: 44px; height: 44px; place-items: center; border-radius: 12px; color: #0a2239; background: #22b8cf; font: 700 18px 'Space Grotesk', sans-serif; }
.display-option.is-revealed { border: 1px solid #647994; color: #d8f3f6; }
.display-option.is-revealed .option-letter { color: #fff; background: #1c3249; }
.display-option.is-correct { border: 2px solid #0a2239; background: #a8d800; color: #0a2239; }
.display-option.is-correct .option-letter { color: #a8d800; background: #0a2239; }
.vote-closed-status { display: flex; grid-area: state; align-items: center; gap: 14px; padding: 17px 20px; border: 1px solid #c2dae0; border-radius: 14px; background: #fff; }
.vote-state-icon { color: #006876; font-size: 21px; }
.vote-closed-status p { flex: 1; margin: 0; color: #0a2239; font-size: 15px; font-weight: 600; line-height: 1.45; }
.vote-closed-status strong { color: #006876; font-size: 10px; letter-spacing: .1em; text-transform: uppercase; white-space: nowrap; }
.distribution-panel { min-width: 0; grid-area: chart; margin: 0; padding: clamp(20px, 2.2vw, 30px); border: 2px solid #22b8cf; border-radius: 30px; color: #fff; background: #0a2239; }
.display-game.has-distribution.has-media .distribution-panel { width: 100%; align-self: stretch; justify-self: stretch; padding: clamp(18px, 1.8vw, 24px); }
.distribution-heading { display: flex; align-items: center; justify-content: space-between; gap: 12px; margin-bottom: 19px; }
.distribution-heading h2 { margin: 0; color: #fff; font: 700 25px/1.2 'Space Grotesk', sans-serif; }
.distribution-heading > span { color: #22b8cf; font: 600 15px 'Space Grotesk', sans-serif; white-space: nowrap; }
.distribution-panel.is-revealed .distribution-heading > span { color: #a8d800; }
.distribution-chart { display: grid; grid-template-columns: repeat(4, minmax(0, 1fr)); gap: 10px; height: 216px; }
.display-game.has-distribution.has-media .distribution-chart { height: 168px; }
.distribution-bar-item { display: grid; min-width: 0; grid-template-rows: 22px minmax(0, 1fr) 40px; justify-items: center; gap: 8px; color: #d8f3f6; font-size: 15px; }
.distribution-bar-item strong { align-self: center; color: #d8f3f6; font: 600 15px 'Space Grotesk', sans-serif; }
.distribution-bar-track { display: flex; width: 100%; min-height: 0; align-items: end; padding: 5px; overflow: hidden; border-radius: 16px; background: #1c3249; }
.distribution-bar-track span { display: block; width: 100%; min-height: 0; border-radius: 10px; background: #22b8cf; transition: height .25s ease, background-color .25s ease; }
.distribution-label { display: grid; width: 40px; height: 40px; place-items: center; border-radius: 12px; color: #fff; background: #1c3249; font: 700 15px 'Space Grotesk', sans-serif; }
.distribution-bar-item.is-revealed strong { color: #d8f3f6; }
.distribution-bar-item.is-revealed .distribution-bar-track span { background: #647994; }
.distribution-bar-item.is-revealed.is-correct strong { color: #a8d800; }
.distribution-bar-item.is-revealed.is-correct .distribution-label { color: #0a2239; background: #a8d800; }
.distribution-bar-item.is-revealed.is-correct .distribution-bar-track span { background: #a8d800; }
.reveal-banner { display: flex; grid-area: state; align-items: center; gap: 14px; padding: 16px 20px; border: 2px solid #a8d800; border-radius: 14px; color: #fff; background: #0a2239; }
.reveal-icon { display: grid; flex: 0 0 40px; width: 40px; height: 40px; place-items: center; border-radius: 50%; color: #0a2239; background: #a8d800; font-size: 22px; }
.reveal-banner p { margin: 0; color: #fff; font: 700 16px/1.45 'Space Grotesk', sans-serif; }
@media (max-width: 900px) { .display-table-grid { grid-template-columns: repeat(2, minmax(0, 1fr)); } }
@media (max-width: 960px) { .display-game.has-media:not(.has-distribution) { grid-template-columns: 1fr; grid-template-areas: "question" "media" "answers"; } .question-media-panel { min-height: clamp(300px, 52vh, 540px); } }
@media (max-width: 1080px) { .display-game.has-distribution:not(.has-media) { grid-template-columns: minmax(0, 1fr); grid-template-areas: "question" "chart" "answers" "state"; } .display-game.has-distribution.has-media { grid-template-columns: minmax(0, 1fr); grid-template-areas: "question" "answers" "media" "chart" "state"; } .distribution-panel { width: min(100%, 520px); justify-self: center; } .display-game.has-distribution.has-media .question-media-panel { width: min(100%, 760px); justify-self: center; } .display-game.has-distribution.has-media .distribution-panel { justify-self: center; } }
@media (max-width: 700px) { .distribution-panel { width: 100%; padding: 20px; } .distribution-chart { height: 196px; } }
@media (max-width: 560px) { .display-shell { padding: 18px 16px; } .display-brand { font-size: 16px; } .display-brand .brand-logo { width: 78px; height: 40px; } .display-brand-copy small { font-size: 9px; } .display-header { align-items: flex-start; } .display-header-actions { align-items: flex-end; flex-direction: column-reverse; gap: 8px; } .media-activation { padding: 0 9px; font-size: 10px; } .display-table-grid, .display-options { grid-template-columns: 1fr; } .display-table-card { min-height: 104px; } .display-option { min-height: 56px; } .display-game:not(.has-media) .display-question-content h1 { font-size: clamp(2.4rem, 10vw, 3.8rem); } .question-media-panel { min-height: 280px; } .vote-closed-status { align-items: flex-start; flex-wrap: wrap; } .vote-closed-status p { flex-basis: calc(100% - 42px); } .vote-closed-status strong { margin-left: 35px; } }
@media (prefers-reduced-motion: reduce) { .distribution-bar-track span { transition: none; } .confetti { display: none; } .podium-card { animation: none; } }
@media (max-width: 680px) { .podium-cards { grid-template-columns: 1fr; align-items: stretch; } .podium-card, .podium-card.place-1 { min-height: unset; } .final-ranking li { grid-template-columns: 26px minmax(0, 1fr) auto; } .final-ranking small { grid-column: 2 / -1; } }
</style>
