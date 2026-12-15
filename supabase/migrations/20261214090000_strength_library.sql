-- Własna biblioteka ćwiczeń (moduł siłowy, plan docs/plans/strength-training.md §6, docs/plans/modules.md §3).
-- Migracja tylko dodająca: jedna tabela. Nazwa ćwiczenia, link do filmu, grupa i opcjonalny klucz katalogu —
-- wklejane raz z arkusza i podpowiadane w edytorze planu. To nie są dane zdrowotne, ale lista jest prywatna:
-- widzi ją i zmienia wyłącznie właściciel (także trener nie ma do niej dostępu).
-- Rollback: supabase/rollback/20261214090000_strength_library.down.sql.

create table public.strength_library (
  id uuid primary key default gen_random_uuid(),
  owner_id uuid not null default auth.uid() references public.profiles (id) on delete cascade,
  name text not null check (char_length(btrim(name)) between 1 and 120),
  -- tylko https (jak strength_prescriptions.video_url); pusty = bez filmu
  video_url text not null default '' check (video_url = '' or (video_url ~* '^https://' and char_length(video_url) <= 500)),
  group_name text not null default '' check (char_length(group_name) <= 80),
  catalog_key text check (char_length(catalog_key) <= 80),
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);
comment on table public.strength_library is
  'Własna biblioteka ćwiczeń (nazwa, film, grupa): prywatna, tylko właściciel.';
create index strength_library_owner on public.strength_library (owner_id, created_at desc, id desc);

create trigger strength_library_server_defaults before insert on public.strength_library
  for each row execute function private.enforce_server_defaults();
create trigger strength_library_updated_at before update on public.strength_library
  for each row execute function private.set_updated_at();
create trigger strength_library_immutable before update on public.strength_library
  for each row execute function private.forbid_column_changes('id', 'owner_id', 'created_at');

alter table public.strength_library enable row level security;

create policy strength_library_select on public.strength_library for select to authenticated
  using (owner_id = (select auth.uid()));
create policy strength_library_insert on public.strength_library for insert to authenticated
  with check (owner_id = (select auth.uid()) and (select private.age_verified()));
create policy strength_library_update on public.strength_library for update to authenticated
  using (owner_id = (select auth.uid())) with check (owner_id = (select auth.uid()));
create policy strength_library_delete on public.strength_library for delete to authenticated
  using (owner_id = (select auth.uid()));

revoke all on public.strength_library from anon;
revoke truncate, references, trigger on public.strength_library from authenticated;
