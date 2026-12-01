-- Rollback migracji 20261103180000_security_hardening.sql. Nie dotyka danych — przywraca uprawnienia i kontrole
-- z migracji początkowej (ponownie otwiera zaproszenia trenera i wgrywanie plików przez klienta).

grant execute on function public.create_coach_invite(text, public.coach_permission[]) to authenticated;
grant execute on function public.accept_coach_invite(text) to authenticated;

create policy activity_files_owner_insert on storage.objects for insert to authenticated
  with check (
    bucket_id = 'activity-files'
    and (storage.foldername(name))[1] = (select auth.uid())::text
    and (select private.age_verified())
  );
create policy activity_files_owner_update on storage.objects for update to authenticated
  using (bucket_id = 'activity-files' and (storage.foldername(name))[1] = (select auth.uid())::text)
  with check (bucket_id = 'activity-files' and (storage.foldername(name))[1] = (select auth.uid())::text);

create or replace function private.guard_coach_link_update()
returns trigger
language plpgsql
set search_path = ''
as $$
begin
  if not private.is_client_role() then
    return new;
  end if;
  if (new.athlete_id, new.coach_id, new.invited_email, new.invite_token_hash, new.expires_at, new.accepted_at)
     is distinct from
     (old.athlete_id, old.coach_id, old.invited_email, old.invite_token_hash, old.expires_at, old.accepted_at) then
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

drop trigger if exists comments_parent_thread on public.comments;
drop function if exists private.check_comment_parent();

drop trigger athlete_zones_immutable on public.athlete_zones;
create trigger athlete_zones_immutable before update on public.athlete_zones
  for each row execute function private.forbid_column_changes('id', 'user_id', 'created_at');

drop policy reports_insert on public.reports;
create policy reports_insert on public.reports for insert to authenticated
  with check (reporter_id = (select auth.uid()) and status = 'open' and resolved_by is null);
