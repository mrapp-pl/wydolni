-- Pełne zaproszenia trener ↔ sportowiec, część 2/2 (decyzja właściciela 21.12.2026, zamknięta beta).
-- Trener może widzieć PEŁNY zakres po jawnej zgodzie sportowca: treningi ze strumieniami i tętnem (bez wierszy Stravy —
-- polityki aktywności zostają bez zmian), plan biegowy (podgląd i edycja z notatką trenera), strefy, starty,
-- regeneracja (sen, HRV, tętno spoczynkowe, waga, kroki), plan siłowy (podgląd i edycja) oraz dieta (tylko odczyt).
-- Zgoda sportowca jest zapisywana na serwerze (legal_events: wersja + SHA-256 treści, id połączenia, zakres),
-- dostęp cofa się od razu (status 'revoked' — istniejąca polityka i guard_coach_link_update).
-- Dwa kierunki:
--   a) sportowiec zaprasza trenera (invite_coach) — zgoda przy tworzeniu, trener przyjmuje z warunkami TRN-WARUNKI-002;
--   b) trener zaprasza sportowca (invite_athlete) — trener potwierdza warunki przy tworzeniu, sportowiec wybiera zakres
--      (podzbiór propozycji) i wyraża zgodę przy przyjęciu.
-- Osoba zaproszona może nie mieć konta: anon dostaje tylko podgląd (coach_invite_preview: ważne?/kierunek/adres
-- zamaskowany/imię zapraszającego). Zgodność wpisanego adresu sprawdza tylko serwer (coach_invite_email_matches,
-- wyłącznie service_role). Ogólne RPC create_coach_invite / accept_coach_invite zostają zamknięte dla klienta.
-- Limity: 10 oczekujących i 20 nowych zaproszeń na dobę na zapraszającego (trwale w bazie, niezależnie od limitu na IP).
-- Klient może tylko ZAWĘZIĆ zakres (zmiana uprawnień poza zawężeniem wymaga nowego zaproszenia i nowej zgody).
-- Rollback: supabase/rollback/20261221090100_coach_invites_full.down.sql.

-- ============================================================================
-- 1. coach_links: kierunek zaproszenia; przy zaproszeniu od trenera sportowiec znany dopiero przy przyjęciu
-- ============================================================================

create type public.coach_invite_direction as enum ('athlete_invites_coach', 'coach_invites_athlete');

alter table public.coach_links
  add column direction public.coach_invite_direction not null default 'athlete_invites_coach';
comment on column public.coach_links.direction is
  'Kto zaprasza: sportowiec trenera (invited_email = trener) albo trener sportowca (invited_email = sportowiec).';

alter table public.coach_links alter column athlete_id drop not null;
alter table public.coach_links
  add constraint coach_links_inviter_known check (
    case direction
      when 'athlete_invites_coach' then athlete_id is not null
      else coach_id is not null
    end
  ),
  add constraint coach_links_active_has_athlete check (status <> 'active' or athlete_id is not null),
  -- Oczekujące zaproszenie od trenera nie ma jeszcze sportowca (ustawia go dopiero accept_invite_as_athlete).
  add constraint coach_links_coach_sent_pending_no_athlete check (
    direction <> 'coach_invites_athlete' or status <> 'pending' or athlete_id is null
  );

-- athlete_id był niezmienny (forbid_column_changes); teraz wolno go ustawić raz (null → sportowiec) — robi to tylko
-- accept_invite_as_athlete (klientowi zmianę athlete_id blokuje dalej guard_coach_link_update). Kierunek niezmienny.
drop trigger coach_links_immutable on public.coach_links;
create trigger coach_links_immutable before update on public.coach_links
  for each row execute function private.forbid_column_changes('id', 'direction', 'created_at');

create function private.guard_coach_link_athlete()
returns trigger
language plpgsql
set search_path = ''
as $$
begin
  if old.athlete_id is not null and new.athlete_id is distinct from old.athlete_id then
    raise exception 'column coach_links.athlete_id is immutable' using errcode = '42501';
  end if;
  return new;
end;
$$;
revoke all on function private.guard_coach_link_athlete() from public, anon, authenticated;

create trigger coach_links_athlete_set_once before update on public.coach_links
  for each row execute function private.guard_coach_link_athlete();

create index coach_links_coach_pending on public.coach_links (coach_id, created_at desc, id desc)
  where direction = 'coach_invites_athlete';

-- Ścieżka przyjęcia ogólna/siłowa obsługuje tylko zaproszenia od sportowca (inaczej przypisałaby trenera zamiast
-- sportowca). Treść bez zmian poza warunkiem kierunku.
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
    and cl.direction = 'athlete_invites_coach'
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

-- Zakres zmienia klient tylko w dół: sportowiec (athlete_id) może ZAWĘZIĆ uprawnienia aktywnego albo oczekującego
-- połączenia (new <@ old). Poszerzenie = nowe zaproszenie z nową zgodą (legal_events). Oczekujące zaproszenie od
-- trenera (athlete_id puste) ma zakres-propozycję — nikt go nie zmienia (trener może je tylko cofnąć).
-- Reszta bez zmian względem 20261103180000_security_hardening (pola serwera, tylko odwołanie statusu).
create or replace function private.guard_coach_link_update()
returns trigger
language plpgsql
set search_path = ''
as $$
begin
  if not private.is_client_role() then
    return new;
  end if;
  if (new.athlete_id, new.coach_id, new.invited_email, new.invite_token_hash, new.expires_at, new.accepted_at, new.revoked_at)
     is distinct from
     (old.athlete_id, old.coach_id, old.invited_email, old.invite_token_hash, old.expires_at, old.accepted_at, old.revoked_at) then
    raise exception 'coach link fields are managed by the server' using errcode = '42501';
  end if;
  if new.status is distinct from old.status then
    if new.status <> 'revoked' or old.status = 'revoked' then
      raise exception 'coach link can only be revoked' using errcode = '42501';
    end if;
    new.revoked_at := now();
    new.invite_token_hash := null;
  end if;
  if new.permissions is distinct from old.permissions then
    if old.athlete_id is null or auth.uid() is distinct from old.athlete_id then
      raise exception 'only the athlete changes coach permissions' using errcode = '42501';
    end if;
    if new.permissions is null or not (new.permissions <@ old.permissions) then
      raise exception 'coach permissions can only be narrowed; widening needs a new invite and consent' using errcode = '42501';
    end if;
  end if;
  return new;
end;
$$;

-- Limit dobowy zaproszeń zapraszającego (sportowiec → trener i trener → sportowiec razem): trwały, w bazie.
create function private.coach_invites_last_day(p_uid uuid)
returns integer
language sql
stable
set search_path = ''
as $$
  select count(*)::int from public.coach_links cl
  where cl.created_at > now() - interval '24 hours'
    and ((cl.direction = 'athlete_invites_coach' and cl.athlete_id = p_uid)
      or (cl.direction = 'coach_invites_athlete' and cl.coach_id = p_uid));
$$;
revoke all on function private.coach_invites_last_day(uuid) from public, anon, authenticated;

-- create_coach_invite (zamknięte dla klienta; wołają je invite_coach i create_strength_coach_invite): jak w
-- 20261102120000_initial_schema, plus adres ≤ 254 znaki i limit 20 zaproszeń na dobę.
create or replace function public.create_coach_invite(
  p_email text,
  p_permissions public.coach_permission[] default '{activities,plan_read,plan_write,zones_read,races_read}'
)
returns table (link_id uuid, token text)
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_uid uuid := auth.uid();
  v_email text := lower(trim(p_email));
  v_token text;
  v_id uuid;
begin
  if v_uid is null or not private.age_verified() then
    raise exception 'not allowed' using errcode = '42501';
  end if;
  if v_email is null or v_email !~ '^[^@\s]+@[^@\s]+$' or char_length(v_email) > 254 then
    raise exception 'invalid email' using errcode = '22023';
  end if;
  if v_email = lower(coalesce(auth.jwt() ->> 'email', '')) then
    raise exception 'cannot invite yourself' using errcode = '22023';
  end if;
  if (select count(*) from public.coach_links cl
      where cl.athlete_id = v_uid and cl.status = 'pending' and cl.expires_at > now()) >= 10 then
    raise exception 'too many pending invites' using errcode = '54000';
  end if;
  if private.coach_invites_last_day(v_uid) >= 20 then
    raise exception 'too many invites today' using errcode = '54000';
  end if;

  -- 2 × uuid v4 = 244 bity losowości (pg_strong_random); w bazie tylko skrót.
  v_token := replace(gen_random_uuid()::text || gen_random_uuid()::text, '-', '');
  insert into public.coach_links (athlete_id, invited_email, invite_token_hash, permissions, expires_at)
  values (v_uid, v_email, encode(sha256(convert_to(v_token, 'UTF8')), 'hex'),
          coalesce(p_permissions, '{}'), now() + interval '7 days')
  returning id into v_id;

  return query select v_id, v_token;
end;
$$;

-- ============================================================================
-- 2. Dieta dla trenera: tylko odczyt, tylko z jawnym nutrition_read (dane zdrowotne, art. 9 — zgoda sportowca)
-- ============================================================================
-- Tabele żywienia nie mają kolumny źródła (Strava ich nie dostarcza). Zapis zostaje wyłącznie właściciela.

create policy meals_coach_select on public.meals for select to authenticated
  using (private.coach_can(user_id, 'nutrition_read'));
create policy nutrition_days_coach_select on public.nutrition_days for select to authenticated
  using (private.coach_can(user_id, 'nutrition_read'));
create policy nutrition_settings_coach_select on public.nutrition_settings for select to authenticated
  using (private.coach_can(user_id, 'nutrition_read'));
create policy water_days_coach_select on public.water_days for select to authenticated
  using (private.coach_can(user_id, 'nutrition_read'));

comment on table public.meals is
  'Posiłki dnia. Dane zdrowotne (art. 9) — właściciel; trener tylko odczyt z nutrition_read (zgoda sportowca); nigdy publicznie.';
comment on table public.nutrition_settings is
  'Dane do wyliczeń żywienia (płeć, rok, wzrost, waga zapasowa, deficyt). Art. 9 — właściciel; trener tylko odczyt z nutrition_read.';
comment on table public.nutrition_days is
  'Ustawienia dnia żywienia (typ dnia, km). Art. 9 — właściciel; trener tylko odczyt z nutrition_read.';
comment on table public.water_days is
  'Woda wypita w danym dniu (ml). Dane zdrowotne — właściciel; trener tylko odczyt z nutrition_read.';

-- ============================================================================
-- 3. Pomocnicze (tylko wewnątrz funkcji security definer)
-- ============================================================================

-- Zakres pełnego zaproszenia: niepusty podzbiór dozwolonych uprawnień; edycja tylko razem z podglądem.
-- Bez zones_write (decyzja: strefy tylko do odczytu). Wynik posortowany i bez powtórzeń; null = zły zakres.
create function private.coach_scope(p public.coach_permission[])
returns public.coach_permission[]
language sql
immutable
set search_path = ''
as $$
  select case
    when s is null or cardinality(s) = 0 then null
    when not (s <@ '{activities,plan_read,plan_write,zones_read,races_read,wellness_read,strength_read,strength_write,nutrition_read}'::public.coach_permission[]) then null
    when 'plan_write' = any (s) and not 'plan_read' = any (s) then null
    when 'strength_write' = any (s) and not 'strength_read' = any (s) then null
    else s
  end
  from (select array(select distinct x from unnest(p) x where x is not null order by x) as s) v;
$$;

-- Dowód pokazanej treści: wersja z listy dozwolonych (tylko teksty, które aplikacja dziś pokazuje) i SHA-256.
-- Nowa wersja tekstu w @wydolni/core/coach-invite albo strength-coach-invite = nowa migracja z nową wersją tutaj.
--   athlete_consent: zgoda sportowca (ZGODA-TRENER-PELNA, robocza 0.1-beta przed opinią prawnika),
--   coach_terms:     warunki trenera (TRN-WARUNKI-002).
create function private.valid_text_proof(p_kind text, p_version text, p_hash text)
returns boolean
language sql
immutable
set search_path = ''
as $$
  select coalesce(case p_kind
      when 'athlete_consent' then p_version = any (array['ZGODA-TRENER-PELNA@0.1-beta'])
      when 'coach_terms' then p_version = any (array['TRN-WARUNKI-002@0.1'])
    end, false)
    and lower(coalesce(p_hash, '')) ~ '^[0-9a-f]{64}$';
$$;

-- r***@m***.pl — pierwsza litera nazwy i domeny oraz końcówka domeny; reszta ukryta.
create function private.mask_email(p text)
returns text
language sql
immutable
set search_path = ''
as $$
  select case
    when p is null or position('@' in p) = 0 then null
    else left(split_part(p, '@', 1), 1) || '***@' || left(split_part(p, '@', 2), 1) || '***'
      || case when position('.' in split_part(p, '@', 2)) > 0
              then '.' || regexp_replace(split_part(p, '@', 2), '^.*\.', '') else '' end
  end;
$$;

create function private.coach_invite_token_hash(p_token text)
returns text
language sql
immutable
set search_path = ''
as $$
  select encode(sha256(convert_to(coalesce(p_token, ''), 'UTF8')), 'hex');
$$;

revoke all on function private.coach_scope(public.coach_permission[]) from public, anon, authenticated;
revoke all on function private.valid_text_proof(text, text, text) from public, anon, authenticated;
revoke all on function private.mask_email(text) from public, anon, authenticated;
revoke all on function private.coach_invite_token_hash(text) from public, anon, authenticated;

-- ============================================================================
-- 4. Sportowiec zaprasza trenera (zakres do wyboru) — zgoda zapisana przy tworzeniu
-- ============================================================================

create function public.invite_coach(
  p_email text,
  p_permissions public.coach_permission[],
  p_consent_version text,
  p_consent_hash text
)
returns table (link_id uuid, token text)
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_scope public.coach_permission[] := private.coach_scope(p_permissions);
  v_id uuid;
  v_token text;
begin
  if auth.uid() is null or not private.age_verified() then
    raise exception 'not allowed' using errcode = '42501';
  end if;
  if not private.valid_text_proof('athlete_consent', p_consent_version, p_consent_hash) then
    raise exception 'sharing consent not confirmed' using errcode = '22023';
  end if;
  if v_scope is null then
    raise exception 'invalid scope' using errcode = '22023';
  end if;

  -- Adres, „nie samego siebie”, limity (10 oczekujących, 20 na dobę) i token (SHA-256 w bazie) — jak w create_coach_invite.
  select i.link_id, i.token into v_id, v_token from public.create_coach_invite(p_email, v_scope) i;

  insert into public.legal_events (user_id, event_type, document_version, document_hash, metadata)
  values (auth.uid(), 'coach_sharing_consented', p_consent_version, lower(p_consent_hash),
          jsonb_build_object('coach_link_id', v_id, 'permissions', to_jsonb(v_scope::text[]),
                             'direction', 'athlete_invites_coach'));

  return query select v_id, v_token;
end;
$$;
comment on function public.invite_coach is
  'Sportowiec zaprasza trenera e-mailem z wybranym zakresem; zgoda (wersja + SHA-256) w legal_events. Token 7 dni.';

-- ============================================================================
-- 5. Trener zaprasza sportowca — warunki trenera przy tworzeniu, zakres to propozycja
-- ============================================================================

create function public.invite_athlete(
  p_email text,
  p_permissions public.coach_permission[],
  p_terms_version text,
  p_terms_hash text
)
returns table (link_id uuid, token text)
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_uid uuid := auth.uid();
  v_email text := lower(btrim(coalesce(p_email, '')));
  v_scope public.coach_permission[] := private.coach_scope(p_permissions);
  v_token text;
  v_id uuid;
begin
  if v_uid is null or not private.age_verified() then
    raise exception 'not allowed' using errcode = '42501';
  end if;
  if not private.valid_text_proof('coach_terms', p_terms_version, p_terms_hash) then
    raise exception 'coach terms not confirmed' using errcode = '22023';
  end if;
  if v_scope is null then
    raise exception 'invalid scope' using errcode = '22023';
  end if;
  if v_email !~ '^[^@\s]+@[^@\s]+$' or char_length(v_email) > 254 then
    raise exception 'invalid email' using errcode = '22023';
  end if;
  if v_email = lower(coalesce(auth.jwt() ->> 'email', '')) then
    raise exception 'cannot invite yourself' using errcode = '22023';
  end if;
  if (select count(*) from public.coach_links cl
      where cl.coach_id = v_uid and cl.direction = 'coach_invites_athlete'
        and cl.status = 'pending' and cl.expires_at > now()) >= 10 then
    raise exception 'too many pending invites' using errcode = '54000';
  end if;
  if private.coach_invites_last_day(v_uid) >= 20 then
    raise exception 'too many invites today' using errcode = '54000';
  end if;

  -- 2 × uuid v4 = 244 bity losowości; w bazie tylko skrót.
  v_token := replace(gen_random_uuid()::text || gen_random_uuid()::text, '-', '');
  insert into public.coach_links (athlete_id, coach_id, direction, invited_email, invite_token_hash, permissions, expires_at)
  values (null, v_uid, 'coach_invites_athlete', v_email, private.coach_invite_token_hash(v_token), v_scope,
          now() + interval '7 days')
  returning id into v_id;

  insert into public.legal_events (user_id, event_type, document_version, document_hash, metadata)
  values (v_uid, 'coach_terms_confirmed', p_terms_version, lower(p_terms_hash),
          jsonb_build_object('coach_link_id', v_id, 'direction', 'coach_invites_athlete'));

  return query select v_id, v_token;
end;
$$;
comment on function public.invite_athlete is
  'Trener zaprasza sportowca e-mailem (proponowany zakres); potwierdza warunki TRN-WARUNKI-002 (legal_events). Token 7 dni.';

-- ============================================================================
-- 6. Przyjęcie zaproszeń
-- ============================================================================

-- Trener przyjmuje zaproszenie od sportowca (dowolny zakres z pełnego zestawu, także stare linki siłowe).
-- Wcześniejsze aktywne połączenie tej samej pary zastępuje nowe (nowy zakres po nowej zgodzie sportowca).
create function public.accept_invite_as_coach(p_token text, p_terms_version text, p_terms_hash text)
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
  if not private.valid_text_proof('coach_terms', p_terms_version, p_terms_hash) then
    raise exception 'coach terms not confirmed' using errcode = '22023';
  end if;

  select * into v_link from public.coach_links cl
  where cl.invite_token_hash = private.coach_invite_token_hash(p_token)
    and cl.status = 'pending'
    and cl.direction = 'athlete_invites_coach'
    and cl.expires_at > now()
  for update;

  -- Jeden komunikat dla „nie ma / wygasło / inny adres / własne” (bez wyroczni).
  if v_link.id is null
     or v_link.invited_email <> lower(coalesce(auth.jwt() ->> 'email', ''))
     or v_link.athlete_id = v_uid then
    raise exception 'invalid or expired invite' using errcode = '22023';
  end if;

  update public.coach_links set status = 'revoked', revoked_at = now(), invite_token_hash = null
  where athlete_id = v_link.athlete_id and coach_id = v_uid and status = 'active';

  update public.coach_links
  set coach_id = v_uid, status = 'active', accepted_at = now(), invite_token_hash = null
  where id = v_link.id;

  insert into public.legal_events (user_id, event_type, document_version, document_hash, metadata)
  values (v_uid, 'coach_terms_confirmed', p_terms_version, lower(p_terms_hash),
          jsonb_build_object('coach_link_id', v_link.id, 'direction', 'athlete_invites_coach'));

  return v_link.id;
end;
$$;
comment on function public.accept_invite_as_coach is
  'Trener przyjmuje zaproszenie od sportowca (adres z JWT = zaproszony) i potwierdza warunki TRN-WARUNKI-002.';

-- Sportowiec przyjmuje zaproszenie od trenera: wybiera zakres (podzbiór propozycji) i wyraża zgodę.
create function public.accept_invite_as_athlete(
  p_token text,
  p_permissions public.coach_permission[],
  p_consent_version text,
  p_consent_hash text
)
returns uuid
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_uid uuid := auth.uid();
  v_scope public.coach_permission[] := private.coach_scope(p_permissions);
  v_link public.coach_links;
begin
  if v_uid is null or not private.age_verified() then
    raise exception 'not allowed' using errcode = '42501';
  end if;
  if not private.valid_text_proof('athlete_consent', p_consent_version, p_consent_hash) then
    raise exception 'sharing consent not confirmed' using errcode = '22023';
  end if;

  select * into v_link from public.coach_links cl
  where cl.invite_token_hash = private.coach_invite_token_hash(p_token)
    and cl.status = 'pending'
    and cl.direction = 'coach_invites_athlete'
    and cl.expires_at > now()
  for update;

  if v_link.id is null
     or v_link.invited_email <> lower(coalesce(auth.jwt() ->> 'email', ''))
     or v_link.coach_id = v_uid then
    raise exception 'invalid or expired invite' using errcode = '22023';
  end if;
  if v_scope is null or not (v_scope <@ v_link.permissions) then
    raise exception 'invalid scope' using errcode = '22023';
  end if;

  update public.coach_links set status = 'revoked', revoked_at = now(), invite_token_hash = null
  where athlete_id = v_uid and coach_id = v_link.coach_id and status = 'active';

  update public.coach_links
  set athlete_id = v_uid, permissions = v_scope, status = 'active', accepted_at = now(), invite_token_hash = null
  where id = v_link.id;

  insert into public.legal_events (user_id, event_type, document_version, document_hash, metadata)
  values (v_uid, 'coach_sharing_consented', p_consent_version, lower(p_consent_hash),
          jsonb_build_object('coach_link_id', v_link.id, 'permissions', to_jsonb(v_scope::text[]),
                             'direction', 'coach_invites_athlete'));

  return v_link.id;
end;
$$;
comment on function public.accept_invite_as_athlete is
  'Sportowiec przyjmuje zaproszenie trenera z wybranym zakresem (podzbiór propozycji); zgoda w legal_events.';

-- ============================================================================
-- 7. Podgląd zaproszenia
-- ============================================================================

-- Dla każdego (także anon) z tokenem: TYLKO czy ważne, kierunek, zamaskowany adres i imię zapraszającego.
-- Zły/wygasły/użyty/cofnięty token = jeden wiersz valid = false bez innych pól.
create function public.coach_invite_preview(p_token text)
returns table (valid boolean, direction text, email_masked text, inviter_name text)
language sql
stable
security definer
set search_path = ''
as $$
  with link as (
    select cl.direction, cl.invited_email,
           case cl.direction when 'athlete_invites_coach' then cl.athlete_id else cl.coach_id end as inviter
    from public.coach_links cl
    where coalesce(p_token, '') ~ '^[0-9a-f]{64}$'
      and cl.invite_token_hash = private.coach_invite_token_hash(p_token)
      and cl.status = 'pending'
      and cl.expires_at > now()
  )
  select true, l.direction::text, private.mask_email(l.invited_email),
         (select nullif(btrim(p.display_name), '') from public.profiles p where p.id = l.inviter)
  from link l
  union all
  select false, null, null, null
  where not exists (select 1 from link);
$$;
comment on function public.coach_invite_preview is
  'Podgląd zaproszenia dla strony /app/zaproszenie: ważne?, kierunek, adres zamaskowany, imię zapraszającego. Nic więcej.';

-- Dla zalogowanego z adresem z zaproszenia: szczegóły do ekranu przyjęcia (zakres). Inny adres = brak wierszy.
create function public.coach_invite_details(p_token text)
returns table (link_id uuid, direction text, inviter_name text, permissions public.coach_permission[], expires_at timestamptz)
language sql
stable
security definer
set search_path = ''
as $$
  select cl.id, cl.direction::text,
         (select nullif(btrim(p.display_name), '') from public.profiles p
          where p.id = case cl.direction when 'athlete_invites_coach' then cl.athlete_id else cl.coach_id end),
         cl.permissions, cl.expires_at
  from public.coach_links cl
  where auth.uid() is not null
    and cl.invite_token_hash = private.coach_invite_token_hash(p_token)
    and cl.status = 'pending'
    and cl.expires_at > now()
    and cl.invited_email = lower(coalesce(auth.jwt() ->> 'email', ''));
$$;
comment on function public.coach_invite_details is
  'Szczegóły zaproszenia (kierunek, zapraszający, zakres) tylko dla konta z zaproszonym adresem.';

-- Tylko serwer (zakładanie konta z zaproszenia): czy wpisany adres to adres z ważnego zaproszenia. Bez ujawniania adresu.
create function public.coach_invite_email_matches(p_token text, p_email text)
returns boolean
language sql
stable
security definer
set search_path = ''
as $$
  select exists (
    select 1 from public.coach_links cl
    where cl.invite_token_hash = private.coach_invite_token_hash(p_token)
      and cl.status = 'pending'
      and cl.expires_at > now()
      and cl.invited_email = lower(btrim(coalesce(p_email, '')))
  );
$$;
comment on function public.coach_invite_email_matches is
  'Serwer (service_role): zgodność adresu z ważnym zaproszeniem przed założeniem konta. Klient nie ma dostępu.';

-- ============================================================================
-- 8. Uprawnienia funkcji
-- ============================================================================

revoke all on function public.invite_coach(text, public.coach_permission[], text, text) from public, anon;
revoke all on function public.invite_athlete(text, public.coach_permission[], text, text) from public, anon;
revoke all on function public.accept_invite_as_coach(text, text, text) from public, anon;
revoke all on function public.accept_invite_as_athlete(text, public.coach_permission[], text, text) from public, anon;
revoke all on function public.coach_invite_details(text) from public, anon;
revoke all on function public.coach_invite_preview(text) from public;
revoke all on function public.coach_invite_email_matches(text, text) from public, anon, authenticated;

grant execute on function public.invite_coach(text, public.coach_permission[], text, text) to authenticated;
grant execute on function public.invite_athlete(text, public.coach_permission[], text, text) to authenticated;
grant execute on function public.accept_invite_as_coach(text, text, text) to authenticated;
grant execute on function public.accept_invite_as_athlete(text, public.coach_permission[], text, text) to authenticated;
grant execute on function public.coach_invite_details(text) to authenticated;
grant execute on function public.coach_invite_preview(text) to anon, authenticated;
grant execute on function public.coach_invite_email_matches(text, text) to service_role;
