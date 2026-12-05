<template>
  <main class="app-shell role-page">
    <div class="page-wrap">
      <header class="topbar">
        <NuxtLink class="brand" to="/" aria-label="Yo estuve ahí, inicio">
          <img class="brand-logo" src="/logo-pre.png" alt="Área Preadolescentes">
          <span>Yo estuve ahí</span>
        </NuxtLink>
        <NuxtLink class="button button-quiet" to="/">Inicio</NuxtLink>
      </header>

      <section class="role-content table-picker" aria-labelledby="table-picker-title">
        <span class="eyebrow">Panel de mesa</span>
        <h1 id="table-picker-title">¿Qué mesa vas a dirigir?</h1>
        <p>Elegí tu grupo para abrir su lista de participantes y registrar las respuestas.</p>

        <nav class="table-choice-grid" aria-label="Elegir una mesa">
          <NuxtLink
            v-for="(table, index) in tables"
            :key="table.id"
            class="role-card table-choice"
            :to="getTablePanelPath(table.id)"
          >
            <span class="role-icon" aria-hidden="true">{{ String(index + 1).padStart(2, '0') }}</span>
            <h2>{{ table.name }}</h2>
            <span class="card-link">Abrir esta mesa</span>
          </NuxtLink>
        </nav>
      </section>
    </div>
  </main>
</template>

<script setup lang="ts">
import { EVENT_TABLES, getTablePanelPath } from '../../../shared/tables'

const tables = EVENT_TABLES
</script>

<style scoped>
.table-picker { max-width: 900px; }
.table-picker h1 { max-width: 760px; }
.table-choice-grid { display: grid; grid-template-columns: repeat(2, minmax(0, 1fr)); gap: 14px; margin-top: 30px; }
.table-choice { display: grid; align-content: start; justify-items: start; min-height: 170px; }
.table-choice h2 { margin: 20px 0 0; font: 600 20px 'Space Grotesk', sans-serif; }
.table-choice .card-link { margin-top: 18px; }
@media (max-width: 640px) { .table-choice-grid { grid-template-columns: 1fr; } }
</style>
