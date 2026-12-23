-- No page URLs, accounts, invite codes or words in the activity counters.
create table public.morph_totals (
  day date not null, source text not null, event text not null, game text not null, total bigint not null,
  primary key(day,source,event,game)
);
alter table public.morph_totals enable row level security;
revoke all on public.morph_totals from public,anon,authenticated;
create function public.morph_count(channel text, action text, board text) returns void
language plpgsql security definer set search_path='' as $$
begin
  if channel in ('challenge','result','story','friends','calendar','duo','weekly','badge','streak','instagram',
                 'facebook','reddit','tiktok','youtube','threads','x','pinterest','google','other','direct')
     and action in ('visit','start','finish','share','card','return','week') and board in ('site','4','5','grid') then
    insert into public.morph_totals values ((now() at time zone 'America/New_York')::date,channel,action,board,1)
      on conflict(day,source,event,game) do update set total=public.morph_totals.total+1;
  end if;
end;
$$;
revoke execute on function public.morph_count from public;
grant execute on function public.morph_count to anon,authenticated;

-- UUIDs are invitations. Membership is explicit. The last member leaving
-- invalidates the link. The only directly readable rows are your own.
create table public.morph_members (
  player uuid not null references auth.users(id) on delete cascade,
  club uuid not null, nickname text not null check(nickname ~ '^[a-zA-Z0-9_-]{2,16}$'),
  joined timestamptz not null default now(), primary key(player,club)
);
create unique index morph_club_names on public.morph_members(club,lower(nickname));
alter table public.morph_members enable row level security;
revoke all on public.morph_members from public,anon,authenticated;
grant select,delete on public.morph_members to authenticated;
create policy my_groups on public.morph_members for select to authenticated using (player=(select auth.uid()));
create policy leave_group on public.morph_members for delete to authenticated using (player=(select auth.uid()));

create function public.morph_join(p_name text,p_invite uuid default null) returns uuid
language plpgsql security definer set search_path='' as $$
declare who uuid=auth.uid(); room uuid=coalesce(p_invite,gen_random_uuid());
begin
  if who is null then raise exception 'Sign in first'; end if;
  perform pg_advisory_xact_lock(hashtextextended(who::text, 42));
  if (select count(*) from public.morph_members where player=who)>=12 then raise exception 'Group limit'; end if;
  perform pg_advisory_xact_lock(hashtextextended(room::text, 43));
  if p_invite is not null and not exists(select 1 from public.morph_members where club=room) then
    raise exception 'Unknown group';
  end if;
  if (select count(*) from public.morph_members where club=room)>=50 then raise exception 'Group full'; end if;
  insert into public.morph_members(player,club,nickname) values(who,room,p_name);
  return room;
end;
$$;

-- Interpret the stored daily slot only. Filter incomplete, malformed and
-- classic rounds; never accept a score or player identity as an RPC argument.
create function public.morph_finish(b jsonb,board text,played text)
returns integer language plpgsql immutable set search_path='' as $$
declare pts integer; levels integer; lowest integer; n integer;
begin
  if board='grid' and b->>'dailySeed'=played and b->>'rules'='colors'
      and b->>'moves'='15' and b->>'isEnded'='true' and b->>'isWin'='true'
      and jsonb_array_length(b->'submittedWords')=15 and jsonb_array_length(b->'grid')=5 then
    select count(*),sum(level),min(level) into n,levels,lowest from
      (select (cell->>'progress')::integer as level from jsonb_array_elements(b->'grid') r,
       lateral jsonb_array_elements(r) cell where jsonb_array_length(r)=5 and
       cell->>'progress' ~ '^([0-9]|[12][0-9]|30)$') valid;
    pts=levels+lowest*10;
    if n=25 and pts between 60 and 1000 and b->>'score'=pts::text then return pts; end if;
  elsif board in ('4','5') and b->>'wordLength'=board and b->>'date'=played
      and b->>'completed'='true' and b->>'won'='true' and b->'moves'->-1->>'to'=b->>'goal'
      and jsonb_array_length(b->'moves') between 1 and 20 then
    return jsonb_array_length(b->'moves');
  end if;
  return null;
exception when data_exception then return null;
end;
$$;
revoke execute on function public.morph_finish from public,anon,authenticated;
create index morph_daily_slots on public.morph_player_progress(slot) where slot not in ('initial','badges');

create function public.morph_scores(p_club uuid,p_board text)
returns table(nickname text,mine boolean,score int,hard boolean)
language sql stable security definer set search_path='' as $$
  with today as (select to_char(now() at time zone 'America/New_York','YYYY-MM-DD') as d)
  select m.nickname,m.player=auth.uid(),public.morph_finish(p.data->'board',p_board,t.d),
    coalesce(p_board<>'grid' and p.data->'board'->>'won'='true' and p.data->'board'->>'hard'='true',false)
  from public.morph_members m cross join today t left join public.morph_player_progress p
    on p.user_id=m.player and p.slot=t.d||':'||p_board
  where p_board in ('4','5','grid') and m.club=p_club and exists (
    select 1 from public.morph_members me where me.club=p_club and me.player=auth.uid());
$$;

create function public.morph_percentile(p_day text,p_board text) returns integer
language sql stable security definer set search_path='' as $$
  with finishes as (
    select p.user_id,public.morph_finish(p.data->'board',p_board,p_day) as score,
      coalesce(p_board<>'grid' and p.data->'board'->>'hard'='true',false) as hard
    from public.morph_player_progress p
    where p_day=to_char(now() at time zone 'America/New_York','YYYY-MM-DD') and p_board in ('4','5','grid')
      and p.slot=p_day||':'||p_board and p.slot not in ('initial','badges')
  )
  select case when count(*)>=20 then floor(100.0*count(*) filter (where
    case when p_board='grid' then f.score<me.score else f.score>me.score end)/count(*))::int end
  from finishes me join finishes f on f.hard=me.hard and f.user_id<>me.user_id
  where me.user_id=auth.uid() and me.score is not null and f.score is not null;
$$;
revoke execute on function public.morph_join,public.morph_scores,public.morph_percentile from public,anon;
grant execute on function public.morph_join,public.morph_scores,public.morph_percentile to authenticated;
notify pgrst,'reload schema';
