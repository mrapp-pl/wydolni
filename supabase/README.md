# supabase/

Supabase CLI configuration (local database, seed, tests). Cloud project: EU region (Frankfurt) — created by the
owner; keys only in environment variables, never in the repo (template in `.env.example`).

| Path | Contents |
|---|---|
| `config.toml` | local stack (`supabase start`); `enable_signup = false` — registration closed until the owner decides |
| `migrations/` | schema, RLS, Storage, public views; additive only, one per branch |
| `rollback/` | `<migration>.down.sql` for every migration |
| `tests/database/` | pgTAP tests (`supabase test db`; without Docker: `pnpm --filter @wydolni/db test`) |
| `seed.sql` | local data after `supabase db reset` (empty for now) |

Production (`grrawovrnchroxuqefyi`, Frankfurt): migrations are applied by the GitHub integration on every push to `main`.
The integration must point at `mrapp-pl/wydolni` (Supabase → Project Settings → Integrations → GitHub, working directory `.`,
production branch `main`). From 1 to 14 Dec 2026 it was not linked after the move to this repository, and six migrations
waited. Check after every merge with a migration: Database → Migrations in the dashboard must list the new version.
`config.toml` does not reach production (no `[remotes]` block) — production sign-in settings are in the dashboard.

Locally (needs Docker): `pnpm dlx supabase@3.0.0 start`, then `db reset` and `test db`.
Data model description: `ARCHITECTURE.md` → "Baza danych"; TS types: `packages/db`.
