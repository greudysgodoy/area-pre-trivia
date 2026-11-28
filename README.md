# Yo estuve ahí

Real-time team trivia for Premios Twins 2026. The application is built with Nuxt 4, Vue 3, and Supabase.

## Local development

1. Install dependencies with `pnpm install`.
2. Copy `.env.example` to `.env` and set the Supabase project URL and publishable key.
3. Start Nuxt with `pnpm dev`.

The Supabase service-role/secret key must never be exposed through a `NUXT_PUBLIC_*` variable. The database migration and row-level security rules are defined but have not been applied; the current screens are preparation views, not a live game.

## Event content and database

- Add event questions to `questions.json`; use only four choices (`A`–`D`) and local media paths under `/media/` (files belong in `public/media/`). The bank is validated at startup. The current ten examples are generic drafts, not verified facts about this year's specific activities.
- Apply `supabase/migrations/20261127000100_create_event_schema.sql` to create the eight fixed tables, game state, private roster/answers, and public progress projections.
- The migration intentionally grants anonymous clients read-only access to game phase and aggregate table progress. Private player names and answers are not available to anonymous clients.

## Routes

- `/display` — projector screen
- `/admin` — moderator console
- `/mesa/[id]` — table leader panel

The project uses the PRE reference palette (teal, lime, and white). Questions and local media will live in the repository; question editing and uploads are intentionally out of scope.
