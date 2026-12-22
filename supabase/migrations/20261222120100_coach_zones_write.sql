-- Trener wpisuje wyniki badań i strefy sportowca, część 2/2 (decyzja właściciela 22.12.2026, zamknięta beta).
-- `zones_write` staje się OSOBNĄ pozycją zaproszenia, domyślnie wyłączoną, i działa tylko po jawnej zgodzie sportowca:
--   * zaproszenie (oba kierunki): zakres z zones_write przechodzi tylko z nową wersją zgody ZGODA-TRENER-PELNA@0.2-beta;
--     wersja 0.1-beta dalej obowiązuje dla zakresu, który opisywała, i nigdy nie daje zones_write;
--   * istniejąca para: sportowiec włącza to na swoim aktywnym połączeniu (allow_coach_zones_write, osobna zgoda
--     ZGODA-TRENER-STREFY@0.1-beta) i wyłącza jednym kliknięciem (withdraw_coach_zones_write). Oba zdarzenia w legal_events.
-- Migracja nie zmienia żadnego wiersza: istniejące połączenia i zaproszenia mają ten sam zakres co przed nią.
-- Zapis trenera do athlete_zones (RLS bez zmian w sensie „tylko nowa wersja, created_by = trener”):
--   * wymaga teraz razem zones_read i zones_write; edycja i usuwanie dalej tylko dla właściciela;
--   * trigger ogranicza to, co trener może wpisać: data badania od 2000-01-01 do dziś (Europe/Warsaw), choć jeden wynik,
--     hr_zones ≤ 8 KB, bez notatki; wynik bazowy i tempa (oraz pola spoza formularza) przepisuje z wersji sportowca;
--   * usunięcie konta trenera odpina go od dodanych wersji (dotąd kończyło się błędem).
-- Rollback: supabase/rollback/20261222120100_coach_zones_write.down.sql.

-- ============================================================================
-- 1. Zakres i zgoda: zones_write dozwolone w zaproszeniu, ale tylko z nową wersją zgody
-- ============================================================================

-- Jak w 20261221090100, plus zones_write (tylko razem z zones_read).
create or replace function private.coach_scope(p public.coach_permission[])
returns public.coach_permission[]
language sql
immutable
set search_path = ''
as $$
  select case
    when s is null or cardinality(s) = 0 then null
    when not (s <@ '{activities,plan_read,plan_write,zones_read,zones_write,races_read,wellness_read,strength_read,strength_write,nutrition_read}'::public.coach_permission[]) then null
    when 'plan_write' = any (s) and not 'plan_read' = any (s) then null
    when 'zones_write' = any (s) and not 'zones_read' = any (s) then null
    when 'strength_write' = any (s) and not 'strength_read' = any (s) then null
    else s
  end
  from (select array(select distinct x from unnest(p) x where x is not null order by x) as s) v;
$$;

-- Jak w 20261221090100, plus nowe wersje:
--   athlete_consent:     ZGODA-TRENER-PELNA 0.1-beta (bez zones_write) i 0.2-beta,
--   zones_write_consent: ZGODA-TRENER-STREFY (włączenie na istniejącym połączeniu).
create or replace function private.valid_text_proof(p_kind text, p_version text, p_hash text)
returns boolean
language sql
immutable
set search_path = ''
as $$
  select coalesce(case p_kind
      when 'athlete_consent' then p_version = any (array['ZGODA-TRENER-PELNA@0.1-beta', 'ZGODA-TRENER-PELNA@0.2-beta'])
      when 'zones_write_consent' then p_version = any (array['ZGODA-TRENER-STREFY@0.1-beta'])
      when 'coach_terms' then p_version = any (array['TRN-WARUNKI-002@0.1'])
    end, false)
    and lower(coalesce(p_hash, '')) ~ '^[0-9a-f]{64}$';
$$;

-- Czy wersja zgody z zaproszenia opisuje ten zakres. 0.1-beta nie wspominała o wpisywaniu stref, więc go nie daje.
-- Nieznana wersja = nie (fail-closed).
create function private.consent_covers_scope(p_version text, p_scope public.coach_permission[])
returns boolean
language sql
immutable
set search_path = ''
as $$
  select coalesce(case p_version
      when 'ZGODA-TRENER-PELNA@0.1-beta' then not ('zones_write' = any (p_scope))
      when 'ZGODA-TRENER-PELNA@0.2-beta' then true
    end, false);
$$;
revoke all on function private.consent_covers_scope(text, public.coach_permission[]) from public, anon, authenticated;

-- Treść jak w 20261221090100, plus sprawdzenie, czy wersja zgody obejmuje zakres.
create or replace function public.invite_coach(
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
  if not private.consent_covers_scope(p_consent_version, v_scope) then
    raise exception 'sharing consent does not cover zones_write' using errcode = '22023';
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

create or replace function public.accept_invite_as_athlete(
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
  if not private.consent_covers_scope(p_consent_version, v_scope) then
    raise exception 'sharing consent does not cover zones_write' using errcode = '22023';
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

-- ============================================================================
-- 2. Istniejące połączenie: sportowiec włącza i wyłącza wpisywanie stref
-- ============================================================================

-- Włączenie: tylko sportowiec, tylko jego aktywne połączenie, tylko z tekstem zgody i tylko gdy trener widzi strefy
-- (nie dokładamy po cichu zones_read). Reszta zakresu bez zmian. Ponowne włączenie nic nie robi.
create function public.allow_coach_zones_write(p_link_id uuid, p_consent_version text, p_consent_hash text)
returns void
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_uid uuid := auth.uid();
  v_link public.coach_links;
  v_scope public.coach_permission[];
begin
  if v_uid is null or not private.age_verified() then
    raise exception 'not allowed' using errcode = '42501';
  end if;
  if not private.valid_text_proof('zones_write_consent', p_consent_version, p_consent_hash) then
    raise exception 'zones consent not confirmed' using errcode = '22023';
  end if;

  select * into v_link from public.coach_links cl
  where cl.id = p_link_id and cl.athlete_id = v_uid and cl.status = 'active'
  for update;
  -- Jeden komunikat dla „nie ma / cudze / cofnięte / oczekujące” (bez wyroczni).
  if v_link.id is null then
    raise exception 'invalid link' using errcode = '22023';
  end if;
  if not 'zones_read' = any (v_link.permissions) then
    raise exception 'invalid scope' using errcode = '22023';
  end if;
  if 'zones_write' = any (v_link.permissions) then
    return;
  end if;

  v_scope := array(select distinct x from unnest(v_link.permissions || '{zones_write}'::public.coach_permission[]) x order by x);
  update public.coach_links set permissions = v_scope where id = v_link.id;

  insert into public.legal_events (user_id, event_type, document_version, document_hash, metadata)
  values (v_uid, 'coach_sharing_consented', p_consent_version, lower(p_consent_hash),
          jsonb_build_object('coach_link_id', v_link.id, 'permissions', to_jsonb(v_scope::text[]),
                             'added', jsonb_build_array('zones_write'), 'direction', v_link.direction::text));
end;
$$;
comment on function public.allow_coach_zones_write is
  'Sportowiec pozwala trenerowi z aktywnego połączenia dodawać wersje stref; osobna zgoda (wersja + SHA-256) w legal_events.';

-- Wyłączenie: działa od razu (coach_can czyta zakres przy każdym zapytaniu), bez warunków wstępnych poza własnością.
create function public.withdraw_coach_zones_write(p_link_id uuid)
returns void
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_uid uuid := auth.uid();
  v_link public.coach_links;
  v_scope public.coach_permission[];
begin
  if v_uid is null then
    raise exception 'not allowed' using errcode = '42501';
  end if;

  select * into v_link from public.coach_links cl
  where cl.id = p_link_id and cl.athlete_id = v_uid and cl.status = 'active'
  for update;
  if v_link.id is null then
    raise exception 'invalid link' using errcode = '22023';
  end if;
  if not 'zones_write' = any (v_link.permissions) then
    return;
  end if;

  v_scope := array_remove(v_link.permissions, 'zones_write');
  update public.coach_links set permissions = v_scope where id = v_link.id;

  insert into public.legal_events (user_id, event_type, metadata)
  values (v_uid, 'coach_sharing_withdrawn',
          jsonb_build_object('coach_link_id', v_link.id, 'permissions', to_jsonb(v_scope::text[]),
                             'removed', jsonb_build_array('zones_write'), 'direction', v_link.direction::text));
end;
$$;
comment on function public.withdraw_coach_zones_write is
  'Sportowiec wyłącza trenerowi dodawanie wersji stref (od razu); reszta zakresu bez zmian, zdarzenie w legal_events.';

revoke all on function public.allow_coach_zones_write(uuid, text, text) from public, anon;
revoke all on function public.withdraw_coach_zones_write(uuid) from public, anon;
grant execute on function public.allow_coach_zones_write(uuid, text, text) to authenticated;
grant execute on function public.withdraw_coach_zones_write(uuid) to authenticated;

-- ============================================================================
-- 3. athlete_zones: co trener może wpisać
-- ============================================================================

-- Zapis tylko razem z podglądem (sportowiec mógł zawęzić zakres do samego zones_write zwykłym UPDATE).
drop policy athlete_zones_insert on public.athlete_zones;
create policy athlete_zones_insert on public.athlete_zones for insert to authenticated
  with check (
    created_by = (select auth.uid()) and (select private.age_verified())
    and (user_id = (select auth.uid())
      or (private.coach_can(user_id, 'zones_read') and private.coach_can(user_id, 'zones_write')))
  );

-- Wersja dodawana przez kogoś innego niż właściciel. Działa z prawami trenera (nie security definer): czyta tylko to,
-- co i tak widzi przez zones_read; o prawie do zapisu decyduje polityka powyżej.
create function private.guard_coach_zones_insert()
returns trigger
language plpgsql
set search_path = ''
as $$
declare
  v_prev public.athlete_zones;
begin
  if not private.is_client_role() or new.user_id is not distinct from auth.uid() then
    return new;
  end if;

  -- Data badania: nie z przyszłości (wersja włączyłaby się sama, bez wiedzy sportowca) i nie absurdalna.
  if new.valid_from is null
     or new.valid_from > (now() at time zone 'Europe/Warsaw')::date
     or new.valid_from < date '2000-01-01' then
    raise exception 'invalid test date' using errcode = '22023';
  end if;
  -- Pusta wersja wyzerowałaby sportowcowi strefy tętna.
  if num_nonnulls(new.hr_max, new.lthr, new.lt1_hr, new.lt2_hr, new.lt2_pace_s_per_km) = 0
     and coalesce(jsonb_typeof(new.hr_zones), 'null') = 'null' then
    raise exception 'no test results' using errcode = '22023';
  end if;
  if new.hr_zones is not null
     and (jsonb_typeof(new.hr_zones) not in ('object', 'null') or octet_length(new.hr_zones::text) > 8192) then
    raise exception 'invalid zones' using errcode = '22023';
  end if;
  if new.note is not null then
    raise exception 'note not allowed' using errcode = '22023';
  end if;

  -- Wynik bazowy, tempa i pola spoza formularza: zawsze z wersji obowiązującej w dniu badania, nigdy od trenera.
  select * into v_prev from public.athlete_zones z
  where z.user_id = new.user_id and z.valid_from <= new.valid_from
  order by z.valid_from desc, z.created_at desc, z.id desc
  limit 1;
  new.pace_zones := v_prev.pace_zones;
  new.race_result_id := v_prev.race_result_id;
  new.hr_rest := v_prev.hr_rest;
  new.lt1_pace_s_per_km := v_prev.lt1_pace_s_per_km;
  new.threshold_power := v_prev.threshold_power;
  return new;
end;
$$;
revoke all on function private.guard_coach_zones_insert() from public, anon, authenticated;

create trigger athlete_zones_coach_insert before insert on public.athlete_zones
  for each row execute function private.guard_coach_zones_insert();

-- Autor wersji zostaje niezmienny, ale usunięcie konta trenera musi móc go odpiąć (created_by → null, FK on delete
-- set null). Dotychczasowy trigger blokował to, więc trener, który dodał strefy, nie mógłby usunąć swojego konta.
create function private.guard_zones_author()
returns trigger
language plpgsql
set search_path = ''
as $$
begin
  if new.created_by is distinct from old.created_by and (new.created_by is not null or private.is_client_role()) then
    raise exception 'column athlete_zones.created_by is immutable' using errcode = '42501';
  end if;
  return new;
end;
$$;
revoke all on function private.guard_zones_author() from public, anon, authenticated;

drop trigger athlete_zones_immutable on public.athlete_zones;
create trigger athlete_zones_immutable before update on public.athlete_zones
  for each row execute function private.forbid_column_changes('id', 'user_id', 'created_at');
create trigger athlete_zones_author before update on public.athlete_zones
  for each row execute function private.guard_zones_author();

comment on column public.athlete_zones.created_by is
  'Kto dodał wersję: sportowiec albo jego trener (zones_write). Niezmienne; null = konto autora usunięto.';
