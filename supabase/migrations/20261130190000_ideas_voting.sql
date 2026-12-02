-- Głosowanie nad pomysłami (#74, zatwierdzone przez właściciela 30.11.2026): zalogowani zgłaszają pomysły i głosują,
-- publicznie widać tylko zaakceptowane pomysły z licznikiem głosów (widok public_ideas, nigdy author_id/user_id).
--
-- Zasady: RLS na obu tabelach; jeden głos na pomysł i wycofywalny; limit 3 zgłoszeń na 24 h; nowy pomysł czeka
-- na akceptację administratora (status 'pending'); autor nie zmienia statusu; brak nowych danych osobowych poza
-- identyfikatorem konta; usunięcie konta anonimizuje pomysł (author_id → null) i kasuje głosy.
--
-- Migracja tylko dodająca. Rollback: supabase/rollback/20261130190000_ideas_voting.down.sql.

create table public.ideas (
  id uuid primary key default gen_random_uuid(),
  author_id uuid default auth.uid() references public.profiles (id) on delete set null,
  title text not null check (char_length(title) between 3 and 80),
  body text not null default '' check (char_length(body) <= 1000),
  status text not null default 'pending' check (status in ('pending', 'approved', 'planned', 'done', 'rejected')),
  moderation_note text check (moderation_note is null or char_length(moderation_note) <= 500),
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);
comment on table public.ideas is
  'Pomysły użytkowników. Autor widzi swoje; publicznie tylko zaakceptowane przez widok public_ideas (bez autora).';
create index ideas_author on public.ideas (author_id, created_at desc, id desc);
create index ideas_status on public.ideas (status, created_at desc, id desc);

create table public.idea_votes (
  idea_id uuid not null references public.ideas (id) on delete cascade,
  user_id uuid not null default auth.uid() references public.profiles (id) on delete cascade,
  created_at timestamptz not null default now(),
  primary key (idea_id, user_id)
);
comment on table public.idea_votes is 'Głosy na pomysły: jeden na parę (pomysł, konto), czytelny tylko dla głosującego.';
create index idea_votes_user on public.idea_votes (user_id, created_at desc);

create trigger ideas_server_defaults before insert on public.ideas
  for each row execute function private.enforce_server_defaults();
create trigger ideas_updated_at before update on public.ideas
  for each row execute function private.set_updated_at();
create trigger ideas_immutable before update on public.ideas
  for each row execute function private.forbid_column_changes('author_id');

-- Limit zgłoszeń (3 / 24 h) i status początkowy; autor nie zmienia statusu ani notatki moderacji.
create function private.guard_idea_write()
returns trigger
language plpgsql
set search_path = ''
as $$
begin
  if not private.is_client_role() or private.is_admin() then
    return new;
  end if;
  if tg_op = 'INSERT' then
    new.status := 'pending';
    new.moderation_note := null;
    if (select count(*) from public.ideas i
        where i.author_id = new.author_id and i.created_at > now() - interval '24 hours') >= 3 then
      raise exception 'idea daily limit reached' using errcode = 'P0001';
    end if;
  elsif new.status is distinct from old.status or new.moderation_note is distinct from old.moderation_note then
    raise exception 'only moderators change idea status' using errcode = '42501';
  end if;
  return new;
end;
$$;
create trigger ideas_guard before insert or update on public.ideas
  for each row execute function private.guard_idea_write();

-- Czy na pomysł można głosować (zaakceptowany); funkcja definer, bo autor/głosujący nie czyta cudzych pomysłów.
create function private.idea_votable(p_idea uuid)
returns boolean
language sql
stable
security definer
set search_path = ''
as $$
  select exists (select 1 from public.ideas i where i.id = p_idea and i.status in ('approved', 'planned'));
$$;

alter table public.ideas enable row level security;
alter table public.idea_votes enable row level security;

create policy ideas_select on public.ideas for select to authenticated
  using (author_id = (select auth.uid()) or (select private.is_admin()));
create policy ideas_insert on public.ideas for insert to authenticated
  with check (author_id = (select auth.uid()) and (select private.age_verified()));
create policy ideas_update on public.ideas for update to authenticated
  using ((author_id = (select auth.uid()) and status = 'pending') or (select private.is_admin()))
  with check ((author_id = (select auth.uid()) and status = 'pending') or (select private.is_admin()));
create policy ideas_delete on public.ideas for delete to authenticated
  using ((author_id = (select auth.uid()) and status = 'pending') or (select private.is_admin()));

create policy idea_votes_select on public.idea_votes for select to authenticated
  using (user_id = (select auth.uid()));
create policy idea_votes_insert on public.idea_votes for insert to authenticated
  with check (user_id = (select auth.uid()) and (select private.age_verified()) and (select private.idea_votable(idea_id)));
create policy idea_votes_delete on public.idea_votes for delete to authenticated
  using (user_id = (select auth.uid()));

revoke all on public.ideas, public.idea_votes from anon;
revoke truncate, references, trigger on public.ideas, public.idea_votes from authenticated;
revoke update on public.idea_votes from authenticated;

-- Publicznie: tylko zaakceptowane pomysły i liczba głosów. Bez autora i bez listy głosujących.
create view public.public_ideas with (security_barrier = true) as
select
  i.id, i.title, i.body, i.status, i.created_at,
  (select count(*) from public.idea_votes v where v.idea_id = i.id)::int as vote_count
from public.ideas i
where i.status in ('approved', 'planned', 'done');

revoke all on public.public_ideas from public, anon, authenticated;
grant select on public.public_ideas to anon, authenticated;
