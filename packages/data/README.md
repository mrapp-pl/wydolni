# @wydolni/data

Data layer shared by `apps/web` and `apps/mobile`. Until the Supabase project exists, the app runs in
**local mode**: data lives on the device (web: `localStorage`, mobile: AsyncStorage).

## Rules for modules (journal, nutrition, shoes, blog…)

- Each domain has its own file `src/<domain>.ts` with a `create<Domain>Repo(store)` function returning the domain's
  collections and operations. Take row types from `@wydolni/db` (`Tables<"shoes">` etc.) so local mode and Supabase
  have the same shape. Collection name = table name.
- `localCollection` assigns `id` and `created_at` (like the server). In local mode `user_id` = `LOCAL_USER_ID`.
- Calculations (pace, kcal, shoe mileage) always live in `@wydolni/core`, never in the repository.
- Every repo has tests on `memoryStore()`.
- Export and deletion: every collection has `exportAll()` and `clear()` — `src/account.ts` collects them
  (`exportAllData`, `deleteAllData`). **A new collection = an entry in `LOCAL_COLLECTIONS`** in `account.ts`; without it
  `account.test.ts` (a ratchet test) is red. The collection name in the repository must be a literal.
- `deleteAllData` also removes other keys prefixed `wydolni:` (e.g. the web theme) if the store has `getAllKeys()`
  (web, AsyncStorage and `memoryStore` do).

## Storage adapters in the apps

- web: `apps/web/src/lib/data.ts` → `webStorage(window.localStorage)` (client components only).
- mobile: `apps/mobile/src/lib/data.ts` → AsyncStorage.

## Account (Supabase)

- Store with an account: `withRemote(store, supabaseRemote(client))` (`remote.ts`, `supabase.ts`). Every
  `localCollection` operation checks the session: signed in → Supabase table, signed out → device. Repositories do not change.
- Repositories write `LOCAL_USER_ID`; the adapter swaps it for `auth.uid()` in both directions.
- **A new collection = a table (migration + RLS + pgTAP test) and an entry in `TABLE_SPECS` and `MIGRATION_PLAN`**, or a
  deliberate `DEVICE_ONLY_COLLECTIONS` entry — otherwise `supabase.test.ts` (a ratchet test) is red.
- `deviceCollection` — always the device (local export/deletion, moving data to the account: `migrate.ts`).
- Consents, onboarding and account deletion: `account-remote.ts`. Adapter tests use the fake `testing/fake-supabase.ts`.
