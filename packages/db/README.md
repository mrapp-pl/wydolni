# @wydolni/db

Supabase database types for web, mobile and agents, plus schema tests. The schema itself (SQL migrations, RLS, Storage)
lives in `supabase/migrations/`, pgTAP tests in `supabase/tests/database/`.

```ts
import type { Database, Tables, TablesInsert } from "@wydolni/db";
const supabase = createClient<Database>(url, anonKey);
type Activity = Tables<"activities">;
```

## Commands

| Command | What it does | Docker |
|---|---|---|
| `pnpm --filter @wydolni/db test` | migrations + all pgTAP tests in PGlite (in-process Postgres), rollback, types freshness | no |
| `pnpm --filter @wydolni/db gen:types` | `src/types.ts` from migrations (PGlite, same format as `supabase gen types`) | no |
| `pnpm --filter @wydolni/db gen:types:supabase` | official generator from local Supabase (`supabase start`) | yes |
| `pnpm --filter @wydolni/db db:test` | `supabase test db` — the same tests on a real Supabase image | yes |

## Rules (from CLAUDE.md)

- RLS on every table; a new table = policies + a pgTAP test (two users, a coach without an invitation).
  The `01_schema_guards` ratchet watches the list of tables, RLS, policies and `anon` privileges.
- Additive migrations only, one per branch, named `YYYYMMDDHHMMSS_description.sql`, rollback in
  `supabase/rollback/<name>.down.sql` (a test checks that the rollback cleans the schema and the migrations can be applied again).
- After every schema change run `gen:types` (`types.test.ts` catches a forgotten refresh).
- The server assigns `id` and `created_at`; `consents` and `legal_events` are append-only, no cascades.
- Data with `source = 'strava'` is for the owner only — never a coach, other users, public views or AI.

## Tests in PGlite vs real Supabase

`test/supabase-stub.sql` is a minimal stand-in for what Supabase creates before migrations (roles `anon`/`authenticated`/
`service_role`, `auth.uid()`/`auth.jwt()` from `request.jwt.claims`, `storage.buckets`/`objects`, default privileges).
PGlite is Postgres 18, local Supabase is 17 — migrations use only syntax from PG ≤ 15. Final confirmation is
`db:test` on the Supabase image (Storage has its own triggers there, which the stub does not reproduce).
