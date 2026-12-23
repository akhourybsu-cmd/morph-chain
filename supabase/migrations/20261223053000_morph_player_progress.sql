-- Account progress is private. One slot per player, board and Eastern date,
-- plus a one-time import of pre-account counters and a badge book.
create table public.morph_player_progress (
  user_id uuid not null references auth.users(id) on delete cascade,
  slot text not null check (slot in ('initial', 'badges') or slot ~ '^[0-9]{4}-[0-9]{2}-[0-9]{2}:(4|5|grid)$'),
  data jsonb not null check (jsonb_typeof(data) = 'object' and octet_length(data::text) <= 524288),
  revision bigint not null,
  primary key (user_id, slot)
);
create index morph_player_changes on public.morph_player_progress (user_id, revision);
alter table public.morph_player_progress enable row level security;
revoke all on public.morph_player_progress from anon, public, authenticated;
grant select, insert(user_id, slot, data), update(data) on public.morph_player_progress to authenticated;
create policy read_my_progress on public.morph_player_progress for select to authenticated
  using ((select auth.uid()) = user_id);
create policy create_my_progress on public.morph_player_progress for insert to authenticated
  with check ((select auth.uid()) = user_id);
create policy update_my_progress on public.morph_player_progress for update to authenticated
  using ((select auth.uid()) = user_id and slot <> 'initial')
  with check ((select auth.uid()) = user_id and slot <> 'initial');

-- A server-assigned change cursor also provides optimistic locking for two
-- devices updating one board. Serialize only saves belonging to this user.
create sequence public.morph_progress_revision;
revoke all on sequence public.morph_progress_revision from public, anon, authenticated;
create function public.stamp_morph_progress() returns trigger
language plpgsql security definer set search_path = '' as $$
begin
  if auth.uid() is distinct from new.user_id then
    raise exception 'Progress must belong to the signed-in player';
  end if;
  perform pg_catalog.pg_advisory_xact_lock(pg_catalog.hashtextextended(new.user_id::text, 0));
  new.revision := nextval('public.morph_progress_revision');
  return new;
end;
$$;
revoke execute on function public.stamp_morph_progress() from public, anon, authenticated;
create trigger stamp_morph_progress before insert or update on public.morph_player_progress
  for each row execute function public.stamp_morph_progress();
