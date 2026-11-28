<template>
  <main class="app-shell">
    <div class="page-wrap">
      <header class="topbar">
        <NuxtLink class="brand" to="/" aria-label="Yo estuve ahí, inicio">
          <span class="brand-mark">PRE</span>
          <span>Yo estuve ahí</span>
        </NuxtLink>
        <span class="event-chip">Premios Twins · 2026</span>
      </header>

      <section class="hero" aria-labelledby="hero-title">
        <span class="eyebrow">Edición PRE Choice</span>
        <h1 id="hero-title">Un evento.<br><span>Ocho mesas.</span><br>Un recuerdo.</h1>
        <p>La emoción de responder juntos. Prepará el juego y viví cada pregunta en tiempo real.</p>
        <div class="hero-actions">
          <NuxtLink class="button button-primary" to="/admin">Abrir control del juego <span aria-hidden="true">↗</span></NuxtLink>
          <NuxtLink class="button button-quiet" to="/display">Ver pantalla principal</NuxtLink>
        </div>
        <div class="setup-note">Modo de preparación · Falta aplicar el esquema y conectar el flujo del juego</div>
      </section>

      <section aria-labelledby="roles-title">
        <div class="section-heading">
          <div>
            <span class="eyebrow">Accesos del evento</span>
            <h2 id="roles-title">¿Desde dónde estás jugando?</h2>
          </div>
          <p>Elegí el acceso según tu rol.</p>
        </div>

        <div class="role-grid">
          <NuxtLink class="role-card" to="/display">
            <span class="role-icon" aria-hidden="true">◉</span>
            <h3>Pantalla principal</h3>
            <p>Preguntas, progreso de las mesas y la revelación final.</p>
            <span class="card-link">Abrir pantalla <span aria-hidden="true">→</span></span>
          </NuxtLink>
          <NuxtLink class="role-card" to="/admin">
            <span class="role-icon" aria-hidden="true">⌘</span>
            <h3>Control del juego</h3>
            <p>Administrá el ritmo de la ronda desde la laptop o tablet.</p>
            <span class="card-link">Abrir control <span aria-hidden="true">→</span></span>
          </NuxtLink>
          <NuxtLink class="role-card" to="/mesa/48-chicas-10">
            <span class="role-icon" aria-hidden="true">✳</span>
            <h3>Panel de mesa</h3>
            <p>Registrá participantes y respuestas desde el celular.</p>
            <span class="card-link">Abrir mesa de ejemplo <span aria-hidden="true">→</span></span>
          </NuxtLink>
        </div>
      </section>

      <footer class="page-footer">
        <span>YO ESTUVE AHÍ · PRE CHOICE</span>
        <span>Premios Twins 2026</span>
      </footer>
    </div>
  </main>
</template>
