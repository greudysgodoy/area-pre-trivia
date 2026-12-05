<template>
  <main class="app-shell home-page">
    <div class="page-wrap home-wrap">
      <header class="home-topbar">
        <NuxtLink class="home-brand" to="/" aria-label="Yo estuve ahí, inicio">
          <img class="home-logo" src="/logo-pre.png" alt="Área Preadolescentes">
          <span class="home-brand-copy">
            <span class="home-brand-name">Yo estuve ahí</span>
            <span class="home-brand-area">Área Preadolescentes</span>
          </span>
        </NuxtLink>
        <span class="home-event-chip"><span aria-hidden="true">🏆</span> PREMIOS TWINS · 2026</span>
      </header>

      <section class="home-hero" aria-labelledby="hero-title">
        <div class="home-intro">
          <span class="home-edition"><span aria-hidden="true">✦</span> EDICIÓN PRE CHOICE</span>
          <h1 id="hero-title">Yo estuve <span>ahí.</span></h1>
          <p>El juego en vivo del Área PRE para Premios Twins 2026. Elige cómo quieres vivir el evento y prepárate para jugar.</p>
        </div>

        <section class="home-access" aria-labelledby="roles-title">
          <div class="home-section-heading">
            <span>ACCESOS DEL EVENTO</span>
            <h2 id="roles-title">¿Cómo quieres entrar?</h2>
          </div>

          <div class="home-role-list">
            <NuxtLink class="home-role-card" to="/display">
              <span class="home-role-icon home-role-icon-display" aria-hidden="true">◉</span>
              <span class="home-role-copy">
                <span class="home-role-title">Pantalla principal</span>
                <span class="home-device-tag">PROYECTOR / TV</span>
                <span class="home-role-description">Preguntas, progreso de las mesas y la revelación final para el auditorio.</span>
              </span>
              <span class="home-arrow" aria-hidden="true">→</span>
            </NuxtLink>

            <NuxtLink class="home-role-card" to="/admin">
              <span class="home-role-icon home-role-icon-admin" aria-hidden="true">⌘</span>
              <span class="home-role-copy">
                <span class="home-role-title">Control del juego</span>
                <span class="home-device-tag">LAPTOP / TABLET</span>
                <span class="home-role-description">Administra el ritmo de cada pregunta, el reloj y el avance de las rondas.</span>
              </span>
              <span class="home-arrow" aria-hidden="true">→</span>
            </NuxtLink>

            <NuxtLink class="home-role-card" to="/mesa">
              <span class="home-role-icon home-role-icon-table" aria-hidden="true">✳</span>
              <span class="home-role-copy">
                <span class="home-role-title">Panel de mesa</span>
                <span class="home-device-tag">TELÉFONO</span>
                <span class="home-role-description">Dirige tu mesa desde el teléfono y envía las respuestas de tu equipo.</span>
              </span>
              <span class="home-arrow" aria-hidden="true">→</span>
            </NuxtLink>
          </div>
        </section>
      </section>

      <footer class="home-footer">
        <span>YO ESTUVE AHÍ · ÁREA PRE</span>
        <span>Premios Twins 2026</span>
      </footer>
    </div>
  </main>
</template>
