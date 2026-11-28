<template>
  <main class="app-shell role-page">
    <div class="page-wrap">
      <header class="topbar">
        <NuxtLink class="brand" to="/"><span class="brand-mark">PRE</span><span>Yo estuve ahí</span></NuxtLink>
        <span class="event-chip">Pantalla principal</span>
      </header>
    </div>
    <section class="role-content">
      <span class="eyebrow">Premios Twins · 2026</span>
      <h1>El juego está por comenzar.</h1>
      <p>Cuando el moderador active la ronda, acá vas a ver cada pregunta y el avance de las ocho mesas.</p>
      <div class="status-panel">
        <strong>Preparando la sala</strong>
        <p>El progreso en vivo aparecerá cuando terminemos de integrar las suscripciones y apliquemos el esquema de Supabase.</p>
        <div class="table-list" aria-label="Estado de las mesas">
          <div v-for="table in tables" :key="table.id" class="table-row"><span>{{ table.name }}</span><span>Sin conexión</span></div>
        </div>
      </div>
      <NuxtLink class="back-link" to="/">← Volver al inicio</NuxtLink>
    </section>
  </main>
</template>

<script setup lang="ts">
import { EVENT_TABLES } from '../../shared/tables'

const tables = EVENT_TABLES
</script>
