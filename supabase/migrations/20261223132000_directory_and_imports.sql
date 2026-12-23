-- Keep referral tracking limited to known sources, including game directories.
create or replace function public.morph_count(channel text, action text, board text) returns void
language plpgsql security definer set search_path='' as $$
begin
  if channel in ('challenge','result','story','friends','calendar','duo','weekly','badge','streak','instagram',
                 'facebook','reddit','tiktok','youtube','threads','x','pinterest','google','bing','duckduckgo','dledex',
                 'dailyguessinggames','dlehunt','krillionverse','other','direct')
     and action in ('visit','start','finish','share','card','return','week') and board in ('site','4','5','grid') then
    insert into public.morph_totals values ((now() at time zone 'America/New_York')::date,channel,action,board,1)
      on conflict(day,source,event,game) do update set total=public.morph_totals.total+1;
  end if;
end;
$$;

-- When someone plays as a guest before creating an account, the guest round
-- lives in the immutable initial snapshot. Use it only without a dated save.
create index morph_signup_days on public.morph_player_progress using gin
  ((array[data#>>'{initial,four,date}',data#>>'{initial,five,date}',data#>>'{initial,board,dailySeed}']))
  where slot='initial';

create or replace function public.morph_scores(p_club uuid,p_board text)
returns table(nickname text,mine boolean,score int,hard boolean)
language sql stable security definer set search_path='' as $$
  with today as (select to_char(now() at time zone 'America/New_York','YYYY-MM-DD') as d),
  members as (
    select m.nickname,m.player=auth.uid() as mine,t.d,
      case when p.slot is null then i.data->'initial'->
        (case p_board when '4' then 'four' when '5' then 'five' else 'board' end)
        else p.data->'board' end as b
    from public.morph_members m cross join today t
    left join public.morph_player_progress p on p.user_id=m.player and p.slot=t.d||':'||p_board
    left join public.morph_player_progress i on p.slot is null and i.user_id=m.player and i.slot='initial'
    where p_board in ('4','5','grid') and m.club=p_club and exists (
      select 1 from public.morph_members me where me.club=p_club and me.player=auth.uid())
  ), scored as materialized (
    select nickname,mine,public.morph_finish(b,p_board,d) as score,
      coalesce(p_board<>'grid' and b->>'hard'='true',false) as hard from members
  )
  select nickname,mine,score,score is not null and hard from scored;
$$;

create or replace function public.morph_percentile(p_day text,p_board text) returns integer
language sql stable security definer set search_path='' as $$
  with boards as (
    select user_id,data->'board' as b from public.morph_player_progress
      where slot=p_day||':'||p_board and slot not in ('initial','badges')
    union all
    select i.user_id,i.data->'initial'->(case p_board when '4' then 'four' when '5' then 'five' else 'board' end)
      from public.morph_player_progress i where i.slot='initial'
        and array[i.data#>>'{initial,four,date}',i.data#>>'{initial,five,date}',i.data#>>'{initial,board,dailySeed}']
          @> array[p_day]
        and not exists(select 1 from public.morph_player_progress p
          where p.user_id=i.user_id and p.slot=p_day||':'||p_board)
  ), finishes as (
    select user_id,public.morph_finish(b,p_board,p_day) as score,
      coalesce(p_board<>'grid' and b->>'hard'='true',false) as hard
    from boards
    where p_day=to_char(now() at time zone 'America/New_York','YYYY-MM-DD') and p_board in ('4','5','grid')
  )
  select case when count(*)>=20 then floor(100.0*count(*) filter (where
    case when p_board='grid' then f.score<me.score else f.score>me.score end)/count(*))::int end
  from finishes me join finishes f on f.hard=me.hard and f.user_id<>me.user_id
  where me.user_id=auth.uid() and me.score is not null and f.score is not null;
$$;
notify pgrst,'reload schema';
