<template>
  <main class="app-shell role-page">
    <div class="page-wrap">
      <header class="topbar">
        <NuxtLink class="brand" to="/"><span class="brand-mark">PRE</span><span>Yo estuve ahí</span></NuxtLink>
        <span class="event-chip">Panel de mesa</span>
      </header>
    </div>
    <section class="role-content">
      <span class="eyebrow">Líder de mesa · {{ table?.name ?? 'Mesa no encontrada' }}</span>
      <h1>{{ table ? 'Tu equipo, listo para jugar.' : 'No encontramos esta mesa.' }}</h1>
      <p v-if="table">El panel de tu mesa va a permitir registrar participantes, asistencia y respuestas durante cada pregunta.</p>
      <p v-else>Revisá el enlace o pedile al moderador que te comparta el acceso correcto.</p>
      <div class="status-panel">
        <strong>Conectá la mesa al evento</strong>
        <p>El registro se habilitará al terminar la API segura y aplicar el esquema. La información de los participantes no se guarda en este modo de preparación.</p>
      </div>
      <NuxtLink class="back-link" to="/">← Volver al inicio</NuxtLink>
    </section>
  </main>
</template>

<script setup lang="ts">
import { EVENT_TABLES } from '../../../shared/tables'

const route = useRoute()
const tableId = computed(() => String(route.params.id ?? ''))
const table = computed(() => EVENT_TABLES.find(({ id }) => id === tableId.value))
</script>
