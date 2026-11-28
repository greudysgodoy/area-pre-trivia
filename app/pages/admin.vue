<template>
  <main class="app-shell role-page">
    <div class="page-wrap">
      <header class="topbar">
        <NuxtLink class="brand" to="/"><span class="brand-mark">PRE</span><span>Yo estuve ahí</span></NuxtLink>
        <span class="event-chip">Control del juego</span>
      </header>
    </div>
    <section class="role-content">
      <span class="eyebrow">Panel del moderador</span>
      <h1>Tu escenario, bajo control.</h1>
      <p>Desde acá vas a abrir preguntas, cerrar la votación y revelar los resultados para todas las mesas.</p>
      <div class="status-panel">
        <strong>LOBBY · Modo de preparación</strong>
        <p v-if="questionCount === 0">El banco de preguntas está vacío. Agregá preguntas a <code>questions.json</code> antes del evento.</p>
        <p v-else>Hay {{ questionCount }} preguntas preparadas. Los controles se habilitarán al integrar el flujo de juego.</p>
      </div>
      <NuxtLink class="back-link" to="/">← Volver al inicio</NuxtLink>
    </section>
  </main>
</template>

<script setup lang="ts">
import { QUESTION_BANK } from '../../shared/question-bank'

const questionCount = QUESTION_BANK.length
</script>
