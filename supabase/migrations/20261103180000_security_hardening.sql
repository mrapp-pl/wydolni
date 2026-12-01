-- Utwardzenie przed otwarciem rejestracji (audyt 2026-11-03, docs/sesje/2026-11-03-security-audit.md § A).
-- Migracja nie zmienia ani nie usuwa danych: zabiera klientowi uprawnienia i dokłada kontrole.
-- Rollback: supabase/rollback/20261103180000_security_hardening.down.sql.

-- ============================================================================
-- 1. Zaproszenia trenera zamknięte do czasu modułu trenera (fail-closed)
-- ============================================================================
-- Trener z domyślnym zakresem widziałby tętno i trasy z punktami start/meta bez osobnej zgody na wgląd trenera
-- (ZGODA-TRENER-003) i bez stref prywatności (PRYW-GPS-001). Aplikacja nie ma jeszcze modułu trenera, więc RPC
-- zostają tylko dla serwera. Otwarcie = osobna migracja z grantem, zgodą coach_health i strefami prywatności.
-- Istniejące powiązania działają dalej (odwołanie przez biegacza lub trenera bez zmian).
revoke execute on function public.create_coach_invite(text, public.coach_permission[]) from authenticated;
revoke execute on function public.accept_coach_invite(text) from authenticated;

-- ============================================================================
-- 2. Storage: klient nie wgrywa ani nie podmienia plików
-- ============================================================================
-- delete_my_account nie usuwa plików ze Storage (PRAWA-USUN-002), a aplikacja dziś żadnych nie zapisuje.
-- Do czasu serwerowego sprzątania przy usunięciu konta pliki zapisuje tylko serwer. Odczyt i usuwanie własnych
-- plików zostają.
drop policy activity_files_owner_insert on storage.objects;
drop policy activity_files_owner_update on storage.objects;

-- ============================================================================
-- 3. coach_links.revoked_at ustawia wyłącznie trigger przy odwołaniu
-- ============================================================================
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
  if new.permissions is distinct from old.permissions and auth.uid() is distinct from old.athlete_id then
    raise exception 'only the athlete changes coach permissions' using errcode = '42501';
  end if;
  return new;
end;
$$;

-- ============================================================================
-- 4. Odpowiedź na komentarz tylko w tym samym wątku
-- ============================================================================
-- security definer: autor odpowiedzi nie widzi cudzego komentarza w tabeli bazowej (blog czyta się przez widok),
-- a sprawdzenie zwraca tylko „tak/nie”, bez treści.
create function private.check_comment_parent()
returns trigger
language plpgsql
security definer
set search_path = ''
as $$
begin
  if new.parent_id is not null and not exists (
    select 1 from public.comments c
    where c.id = new.parent_id
      and c.post_id is not distinct from new.post_id
      and c.activity_id is not distinct from new.activity_id
  ) then
    raise exception 'parent comment must be in the same thread' using errcode = '23514';
  end if;
  return new;
end;
$$;

revoke all on function private.check_comment_parent() from public, anon, authenticated;

create trigger comments_parent_thread before insert on public.comments
  for each row execute function private.check_comment_parent();

-- ============================================================================
-- 5. Autor wersji stref jest niezmienny
-- ============================================================================
drop trigger athlete_zones_immutable on public.athlete_zones;
create trigger athlete_zones_immutable before update on public.athlete_zones
  for each row execute function private.forbid_column_changes('id', 'user_id', 'created_by', 'created_at');

-- ============================================================================
-- 6. Zgłoszenie powstaje bez rozstrzygnięcia
-- ============================================================================
drop policy reports_insert on public.reports;
create policy reports_insert on public.reports for insert to authenticated
  with check (
    reporter_id = (select auth.uid()) and status = 'open'
    and resolved_by is null and resolved_at is null and resolution_note is null
  );
