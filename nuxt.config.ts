// https://nuxt.com/docs/api/configuration/nuxt-config
export default defineNuxtConfig({
  compatibilityDate: '2025-07-15',
  devtools: { enabled: true },
  modules: ['@nuxtjs/supabase'],
  css: ['~/assets/css/main.css'],
  runtimeConfig: {
    eventLeaderPin: '',
    eventAdminPin: '',
  },
  supabase: {
    // Keep the preparation screens server-renderable before credentials are added.
    url: process.env.NUXT_PUBLIC_SUPABASE_URL || 'http://127.0.0.1:54321',
    key: process.env.NUXT_PUBLIC_SUPABASE_KEY || 'local-development-placeholder',
    redirect: false,
    types: false,
  },
  hooks: {
    'vite:extendConfig'(config) {
      const legacyCssSourcemap = config.css?.devSourcemap
      if (legacyCssSourcemap === undefined) return

      const devSourcemap = config.dev?.sourcemap
      if (typeof devSourcemap !== 'boolean') {
        config.dev ??= {}
        config.dev.sourcemap = {
          ...devSourcemap,
          css: devSourcemap?.css ?? legacyCssSourcemap,
        }
      }

      if (config.css) delete config.css.devSourcemap
    },
  },
  app: {
    head: {
      title: 'Yo estuve ahí',
      meta: [
        { name: 'theme-color', content: '#ffffff' },
        { name: 'description', content: 'Un juego de preguntas en vivo para Premios Twins 2026.' },
      ],
    },
  },
})
