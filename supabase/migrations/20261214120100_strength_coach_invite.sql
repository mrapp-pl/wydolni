-- Zaproszenie trenera do planu siłowego, część 2/2 (plan docs/plans/strength-training.md §4).
-- Ogólne RPC zaproszeń (create_coach_invite / accept_coach_invite) zostają zamknięte dla klienta
-- (20261103180000_security_hardening): obejmują dane o zdrowiu i trasy GPS (ZGODA-TRENER-003, PRYW-GPS-001).
-- Tu otwieramy wąską ścieżkę: zaproszenie TYLKO z uprawnieniami strength_read + strength_write (plan siłowy,
-- zapis serii, notatki do ćwiczeń i odpowiedź trenera). Bez tętna, snu, wagi, aktywności i tras.
-- Przyjęcie wymaga potwierdzenia warunków przez trenera; zapis w legal_events (wersja + SHA-256 treści).
-- Cofnięcie: każda strona ustawia status 'revoked' (polityka coach_links_update + guard_coach_link_update).
-- Rollback: supabase/rollback/20261214120100_strength_coach_invite.down.sql.

create function public.create_strength_coach_invite(p_email text)
returns table (link_id uuid, token text)
language sql
security definer
set search_path = ''
as $$
  -- Walidacja (konto 16+, adres, nie samego siebie, limit oczekujących) w create_coach_invite.
  select i.link_id, i.token from public.create_coach_invite(p_email, '{strength_read,strength_write}') i;
$$;
comment on function public.create_strength_coach_invite is
  'Sportowiec zaprasza trenera tylko do planu siłowego (strength_read + strength_write). Token jednorazowy, 7 dni.';

create function public.accept_strength_coach_invite(p_token text, p_terms_version text, p_terms_hash text)
returns uuid
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_hash text := lower(coalesce(p_terms_hash, ''));
  v_permissions public.coach_permission[];
  v_id uuid;
begin
  if auth.uid() is null or not private.age_verified() then
    raise exception 'not allowed' using errcode = '42501';
  end if;
  if coalesce(btrim(p_terms_version), '') = '' or char_length(p_terms_version) > 40 or v_hash !~ '^[0-9a-f]{64}$' then
    raise exception 'coach terms not confirmed' using errcode = '22023';
  end if;

  select cl.permissions into v_permissions from public.coach_links cl
  where cl.invite_token_hash = encode(sha256(convert_to(coalesce(p_token, ''), 'UTF8')), 'hex')
    and cl.status = 'pending';
  -- Ta ścieżka przyjmuje wyłącznie zaproszenia do planu siłowego; ten sam komunikat co przy złym tokenie.
  if v_permissions is null or not (v_permissions <@ '{strength_read,strength_write}'::public.coach_permission[]) then
    raise exception 'invalid or expired invite' using errcode = '22023';
  end if;

  v_id := public.accept_coach_invite(p_token);

  insert into public.legal_events (user_id, event_type, document_version, document_hash, metadata)
  values (auth.uid(), 'coach_terms_confirmed', btrim(p_terms_version), v_hash, jsonb_build_object('coach_link_id', v_id));

  return v_id;
end;
$$;
comment on function public.accept_strength_coach_invite is
  'Trener przyjmuje zaproszenie do planu siłowego i potwierdza warunki (TRN-WARUNKI-002); zapis w legal_events.';

revoke all on function public.create_strength_coach_invite(text) from public, anon;
revoke all on function public.accept_strength_coach_invite(text, text, text) from public, anon;
grant execute on function public.create_strength_coach_invite(text) to authenticated;
grant execute on function public.accept_strength_coach_invite(text, text, text) to authenticated;
