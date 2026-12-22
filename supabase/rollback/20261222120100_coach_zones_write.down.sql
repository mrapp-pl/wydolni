-- Rollback migracji 20261222120100_coach_zones_write.sql: trener nie może już dostać zones_write.
-- UWAGA: zdejmuje zones_write ze wszystkich połączeń i zaproszeń (fail-closed; bez tej migracji sportowiec nie ma jak
-- go wyłączyć osobno). Wersje stref dodane przez trenerów i dowody w legal_events zostają.

update public.coach_links set permissions = array_remove(permissions, 'zones_write') where 'zones_write' = any (permissions);

drop trigger if exists athlete_zones_coach_insert on public.athlete_zones;
drop function if exists private.guard_coach_zones_insert();
comment on column public.athlete_zones.created_by is null;
drop trigger if exists athlete_zones_author on public.athlete_zones;
drop function if exists private.guard_zones_author();
drop trigger if exists athlete_zones_immutable on public.athlete_zones;
create trigger athlete_zones_immutable before update on public.athlete_zones
  for each row execute function private.forbid_column_changes('id', 'user_id', 'created_by', 'created_at');

drop policy if exists athlete_zones_insert on public.athlete_zones;
create policy athlete_zones_insert on public.athlete_zones for insert to authenticated
  with check (
    created_by = (select auth.uid()) and (select private.age_verified())
    and (user_id = (select auth.uid()) or private.coach_can(user_id, 'zones_write'))
  );

drop function if exists public.withdraw_coach_zones_write(uuid);
drop function if exists public.allow_coach_zones_write(uuid, text, text);

-- Funkcje w wersjach z 20261221090100_coach_invites_full.
create or replace function private.coach_scope(p public.coach_permission[])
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

create or replace function private.valid_text_proof(p_kind text, p_version text, p_hash text)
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

drop function if exists private.consent_covers_scope(text, public.coach_permission[]);
