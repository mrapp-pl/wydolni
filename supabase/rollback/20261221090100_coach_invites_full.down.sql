-- Rollback migracji 20261221090100_coach_invites_full.sql: zamyka pełne zaproszenia i odczyt diety przez trenera.
-- UWAGA: usuwa OCZEKUJĄCE zaproszenia od trenera do sportowca (athlete_id puste — bez kolumny kierunku nie da się ich
-- zachować). Przyjęte połączenia zostają (mają sportowca i trenera) z dotychczasowym zakresem; dowody w legal_events
-- zostają. Zakres `nutrition_read` w istniejących połączeniach przestaje cokolwiek otwierać (brak polityk).

drop function if exists public.coach_invite_email_matches(text, text);
drop function if exists public.coach_invite_details(text);
drop function if exists public.coach_invite_preview(text);
drop function if exists public.accept_invite_as_athlete(text, public.coach_permission[], text, text);
drop function if exists public.accept_invite_as_coach(text, text, text);
drop function if exists public.invite_athlete(text, public.coach_permission[], text, text);
drop function if exists public.invite_coach(text, public.coach_permission[], text, text);
drop function if exists private.coach_invite_token_hash(text);
drop function if exists private.mask_email(text);
drop function if exists private.valid_text_proof(text, text);
drop function if exists private.coach_scope(public.coach_permission[]);

drop policy if exists meals_coach_select on public.meals;
drop policy if exists nutrition_days_coach_select on public.nutrition_days;
drop policy if exists nutrition_settings_coach_select on public.nutrition_settings;
drop policy if exists water_days_coach_select on public.water_days;

comment on table public.meals is 'Posiłki dnia. Dane zdrowotne (art. 9) — tylko właściciel, nigdy publicznie ani dla trenera.';
comment on table public.nutrition_settings is
  'Dane do wyliczeń żywienia (płeć, rok, wzrost, waga zapasowa, deficyt). Art. 9 — tylko właściciel, nigdy trener ani publicznie.';
comment on table public.nutrition_days is 'Ustawienia dnia żywienia (typ dnia, km). Art. 9 — tylko właściciel.';
comment on table public.water_days is 'Woda wypita w danym dniu (ml). Dane zdrowotne — tylko właściciel.';

-- Treść accept_coach_invite sprzed migracji (bez warunku kierunku).
create or replace function public.accept_coach_invite(p_token text)
returns uuid
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_uid uuid := auth.uid();
  v_link public.coach_links;
begin
  if v_uid is null or not private.age_verified() then
    raise exception 'not allowed' using errcode = '42501';
  end if;

  select * into v_link from public.coach_links cl
  where cl.invite_token_hash = encode(sha256(convert_to(coalesce(p_token, ''), 'UTF8')), 'hex')
    and cl.status = 'pending'
    and cl.expires_at > now()
  for update;

  -- Jeden komunikat dla „nie ma / wygasło / inny adres” (bez wyroczni).
  if v_link.id is null
     or v_link.invited_email <> lower(coalesce(auth.jwt() ->> 'email', ''))
     or v_link.athlete_id = v_uid
     or exists (select 1 from public.coach_links cl
                where cl.athlete_id = v_link.athlete_id and cl.coach_id = v_uid and cl.status = 'active') then
    raise exception 'invalid or expired invite' using errcode = '22023';
  end if;

  update public.coach_links
  set coach_id = v_uid, status = 'active', accepted_at = now(), invite_token_hash = null
  where id = v_link.id;

  return v_link.id;
end;
$$;

drop trigger if exists coach_links_athlete_set_once on public.coach_links;
drop function if exists private.guard_coach_link_athlete();
drop trigger if exists coach_links_immutable on public.coach_links;
create trigger coach_links_immutable before update on public.coach_links
  for each row execute function private.forbid_column_changes('id', 'athlete_id', 'created_at');

delete from public.coach_links where athlete_id is null;
drop index if exists public.coach_links_coach_pending;
alter table public.coach_links drop constraint if exists coach_links_active_has_athlete;
alter table public.coach_links drop constraint if exists coach_links_inviter_known;
alter table public.coach_links alter column athlete_id set not null;
alter table public.coach_links drop column if exists direction;
drop type if exists public.coach_invite_direction;
