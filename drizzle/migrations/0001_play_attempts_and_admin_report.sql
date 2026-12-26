-- One row per board opened. Deliberately no account, device or player identifier and no words.
-- Distinct players are derived from the dates a browser reports about its own previous play.
CREATE TABLE public.morph_attempts (
  id uuid PRIMARY KEY,
  rev integer NOT NULL DEFAULT 0,
  board text NOT NULL CHECK (board IN ('4','5','grid')),
  mode text NOT NULL CHECK (mode IN ('daily','practice','archive','replay')),
  puzzle_day date,
  opened_on date NOT NULL,
  opened_at timestamptz NOT NULL DEFAULT now(),
  played_on date,
  played_at timestamptz,
  finished_at timestamptz,
  moves smallint NOT NULL DEFAULT 0,
  won boolean NOT NULL DEFAULT false,
  score smallint,
  best smallint,
  seconds integer,
  hints smallint NOT NULL DEFAULT 0,
  reveals smallint NOT NULL DEFAULT 0,
  undos smallint NOT NULL DEFAULT 0,
  rejected smallint NOT NULL DEFAULT 0,
  unknown_words smallint NOT NULL DEFAULT 0,
  hard boolean NOT NULL DEFAULT false,
  device text NOT NULL CHECK (device IN ('phone','tablet','desktop')),
  signed_in boolean NOT NULL DEFAULT false,
  prev_any date,
  prev_game date,
  prev_board date,
  first_day date
);
COMMENT ON COLUMN public.morph_attempts.prev_any IS 'Last Eastern day this browser played either game before this attempt. A window starting at F has one row per player where prev is null or before F.';
GRANT SELECT ON public.morph_attempts TO authenticated;
GRANT ALL ON public.morph_attempts TO service_role;
ALTER TABLE public.morph_attempts ENABLE ROW LEVEL SECURITY;
CREATE POLICY "Admins read plays" ON public.morph_attempts FOR SELECT TO authenticated
  USING ((SELECT public.has_role(auth.uid(), 'admin'::public.app_role)));
CREATE INDEX morph_attempts_opened ON public.morph_attempts (opened_on);
CREATE INDEX morph_attempts_played ON public.morph_attempts (played_on);
CREATE INDEX morph_attempts_first ON public.morph_attempts (first_day);

GRANT SELECT ON public.morph_totals TO authenticated;
CREATE POLICY "Admins read totals" ON public.morph_totals FOR SELECT TO authenticated
  USING ((SELECT public.has_role(auth.uid(), 'admin'::public.app_role)));

-- Open to guests, so everything is bounded here and a finished play is final.
CREATE FUNCTION public.morph_log(p jsonb) RETURNS void
LANGUAGE plpgsql SECURITY DEFINER SET search_path = '' AS $$
DECLARE
  today date := (now() AT TIME ZONE 'America/New_York')::date;
  n integer; done boolean; began boolean; target date;
BEGIN
  n := least(20, greatest(0, coalesce((p->>'moves')::integer, 0)));
  done := coalesce((p->>'finished')::boolean, false) AND n > 0;
  began := n > 0 OR coalesce((p->>'played')::boolean, false);
  target := (p->>'puzzleDay')::date;
  IF target < date '2025-10-06' OR target > today + 1 THEN RETURN; END IF;
  INSERT INTO public.morph_attempts AS a (
    id, rev, board, mode, puzzle_day, opened_on, played_on, played_at, finished_at, moves, won, score, best,
    seconds, hints, reveals, undos, rejected, unknown_words, hard, device, signed_in, prev_any, prev_game, prev_board, first_day)
  VALUES (
    (p->>'id')::uuid, least(100000, greatest(0, (p->>'rev')::integer)), p->>'board', p->>'mode', target, today,
    CASE WHEN began THEN today END, CASE WHEN began THEN now() END, CASE WHEN done THEN now() END,
    n, done AND coalesce((p->>'won')::boolean, false),
    least(1000, greatest(0, (p->>'score')::integer)), least(20, greatest(0, (p->>'best')::integer)),
    least(86400, greatest(0, (p->>'seconds')::integer)),
    least(100, greatest(0, coalesce((p->>'hints')::integer, 0))), least(100, greatest(0, coalesce((p->>'reveals')::integer, 0))),
    least(500, greatest(0, coalesce((p->>'undos')::integer, 0))), least(500, greatest(0, coalesce((p->>'rejected')::integer, 0))),
    least(500, greatest(0, coalesce((p->>'unknown')::integer, 0))),
    coalesce((p->>'hard')::boolean, false), p->>'device', coalesce((p->>'signedIn')::boolean, false),
    least(today, (p->>'prevAny')::date), least(today, (p->>'prevGame')::date), least(today, (p->>'prevBoard')::date),
    least(today, (p->>'firstDay')::date))
  ON CONFLICT (id) DO UPDATE SET
    rev = excluded.rev,
    played_on = coalesce(a.played_on, excluded.played_on), played_at = coalesce(a.played_at, excluded.played_at),
    finished_at = excluded.finished_at, moves = excluded.moves, won = excluded.won, score = excluded.score,
    best = excluded.best, seconds = excluded.seconds, hints = excluded.hints, reveals = excluded.reveals,
    undos = excluded.undos, rejected = excluded.rejected, unknown_words = excluded.unknown_words,
    hard = excluded.hard, signed_in = excluded.signed_in,
    prev_any = CASE WHEN a.played_on IS NULL THEN excluded.prev_any ELSE a.prev_any END,
    prev_game = CASE WHEN a.played_on IS NULL THEN excluded.prev_game ELSE a.prev_game END,
    prev_board = CASE WHEN a.played_on IS NULL THEN excluded.prev_board ELSE a.prev_board END,
    first_day = CASE WHEN a.played_on IS NULL THEN excluded.first_day ELSE a.first_day END
  WHERE a.finished_at IS NULL AND excluded.rev > a.rev AND a.board = excluded.board AND a.mode = excluded.mode;
EXCEPTION WHEN data_exception OR integrity_constraint_violation THEN
  RETURN;
END;
$$;
REVOKE EXECUTE ON FUNCTION public.morph_log(jsonb) FROM public;
GRANT EXECUTE ON FUNCTION public.morph_log(jsonb) TO anon, authenticated, service_role;

-- Runs with the caller's own access, so the admin-only policies above decide what is counted.
CREATE FUNCTION public.morph_play_summary(p_from date, p_to date, p_scope text) RETURNS jsonb
LANGUAGE sql STABLE SET search_path = '' AS $$
  WITH a AS (
    SELECT t.*, coalesce(played_on BETWEEN p_from AND p_to, false) AS p, opened_on BETWEEN p_from AND p_to AS o,
      CASE p_scope WHEN 'all' THEN prev_any WHEN 'chain' THEN prev_game WHEN 'grid' THEN prev_game ELSE prev_board END AS prev
    FROM public.morph_attempts t
    WHERE (opened_on BETWEEN p_from AND p_to OR played_on BETWEEN p_from AND p_to)
      AND (p_scope = 'all' OR board = p_scope OR (p_scope = 'chain' AND board <> 'grid'))
  )
  SELECT jsonb_build_object(
    'players', count(*) FILTER (WHERE p AND (prev IS NULL OR prev < p_from)),
    'newPlayers', count(*) FILTER (WHERE p AND prev IS NULL),
    'attempts', count(*) FILTER (WHERE p),
    'finished', count(*) FILTER (WHERE p AND finished_at IS NOT NULL),
    'won', count(*) FILTER (WHERE p AND won),
    'bestRoute', count(*) FILTER (WHERE p AND won AND board <> 'grid' AND moves <= best),
    'hinted', count(*) FILTER (WHERE p AND hints > 0),
    'hard', count(*) FILTER (WHERE p AND hard),
    'signedIn', count(*) FILTER (WHERE p AND signed_in),
    'undone', count(*) FILTER (WHERE p AND undos > 0),
    'rejected', coalesce(sum(rejected) FILTER (WHERE p), 0),
    'unknownWords', coalesce(sum(unknown_words) FILTER (WHERE p), 0),
    'moves', round(avg(moves) FILTER (WHERE p AND won AND board <> 'grid'), 1),
    'score', round(avg(score) FILTER (WHERE p AND finished_at IS NOT NULL AND board = 'grid')),
    'seconds', round((percentile_cont(0.5) WITHIN GROUP (ORDER BY seconds) FILTER (WHERE p AND finished_at IS NOT NULL))::numeric),
    'opened', count(*) FILTER (WHERE o),
    'openedPlayed', count(*) FILTER (WHERE o AND played_on IS NOT NULL),
    'openedFinished', count(*) FILTER (WHERE o AND finished_at IS NOT NULL)
  ) FROM a;
$$;
REVOKE EXECUTE ON FUNCTION public.morph_play_summary(date, date, text) FROM public, anon;
GRANT EXECUTE ON FUNCTION public.morph_play_summary(date, date, text) TO authenticated, service_role;

CREATE FUNCTION public.morph_play_report(p_days integer DEFAULT 30, p_game text DEFAULT 'all') RETURNS jsonb
LANGUAGE plpgsql STABLE SET search_path = '' AS $$
DECLARE
  today date := (now() AT TIME ZONE 'America/New_York')::date;
  span integer := least(366, greatest(1, p_days));
  d_from date := today - span + 1;
  since date;
  report jsonb;
BEGIN
  IF NOT public.has_role(auth.uid(), 'admin'::public.app_role) THEN
    RAISE EXCEPTION 'Admins only' USING errcode = '42501';
  END IF;
  IF p_game NOT IN ('all','chain','grid') THEN RAISE EXCEPTION 'Unknown game' USING errcode = '22023'; END IF;
  SELECT min(opened_on) INTO since FROM public.morph_attempts;

  WITH scoped AS (
    SELECT a.*, CASE WHEN a.board = 'grid' THEN 'grid' ELSE 'chain' END AS game,
      CASE WHEN p_game = 'all' THEN a.prev_any ELSE a.prev_game END AS prev
    FROM public.morph_attempts a
    WHERE a.played_on BETWEEN d_from AND today
      AND (p_game = 'all' OR (p_game = 'grid') = (a.board = 'grid'))
  ), first_timers AS (
    -- Across both games: a player who starts with Chain and returns for Grid did come back.
    SELECT first_day, played_on, prev_any FROM public.morph_attempts
    WHERE first_day BETWEEN d_from AND today AND played_on BETWEEN first_day AND first_day + 7
  ), totals AS (
    SELECT * FROM public.morph_totals WHERE day BETWEEN d_from AND today
  )
  SELECT jsonb_build_object(
    'today', today, 'from', d_from, 'since', since,
    'current', public.morph_play_summary(d_from, today, p_game),
    'previous', CASE WHEN since <= d_from - span THEN public.morph_play_summary(d_from - span, d_from - 1, p_game) END,
    'boards', jsonb_build_object(
      '4', public.morph_play_summary(d_from, today, '4'),
      '5', public.morph_play_summary(d_from, today, '5'),
      'grid', public.morph_play_summary(d_from, today, 'grid')),
    'days', (SELECT jsonb_agg(jsonb_build_object('day', d.day::date,
        'chain', coalesce(s.chain, 0), 'grid', coalesce(s.grid, 0), 'players', coalesce(s.players, 0)) ORDER BY d.day)
      FROM generate_series(d_from::timestamp, today::timestamp, interval '1 day') d(day)
      LEFT JOIN (SELECT played_on, count(*) FILTER (WHERE game = 'chain') AS chain, count(*) FILTER (WHERE game = 'grid') AS grid,
          count(*) FILTER (WHERE prev IS NULL OR prev < played_on) AS players
        FROM scoped GROUP BY played_on) s ON s.played_on = d.day::date),
    'modes', (SELECT coalesce(jsonb_agg(m ORDER BY m.attempts DESC, m.mode), '[]') FROM (
      SELECT mode, count(*) AS attempts, count(finished_at) AS finished FROM scoped GROUP BY mode) m),
    'devices', (SELECT coalesce(jsonb_agg(m ORDER BY m.attempts DESC, m.device), '[]') FROM (
      SELECT device, count(*) AS attempts, count(finished_at) AS finished FROM scoped GROUP BY device) m),
    'chainResults', (SELECT coalesce(jsonb_agg(m), '[]') FROM (
      SELECT board, greatest(0, moves - best) AS over, count(*) AS n FROM scoped WHERE won AND board <> 'grid' GROUP BY 1, 2) m),
    'gridScores', (SELECT coalesce(jsonb_agg(m), '[]') FROM (
      SELECT score, count(*) AS n FROM scoped WHERE finished_at IS NOT NULL AND board = 'grid' AND score IS NOT NULL GROUP BY 1) m),
    'stops', (SELECT coalesce(jsonb_agg(m ORDER BY m.moves), '[]') FROM (
      SELECT game, moves, count(*) AS n FROM scoped WHERE finished_at IS NULL GROUP BY 1, 2) m),
    'hours', (SELECT coalesce(jsonb_agg(m), '[]') FROM (
      SELECT extract(isodow FROM played_at AT TIME ZONE 'America/New_York')::integer AS dow,
        extract(hour FROM played_at AT TIME ZONE 'America/New_York')::integer AS hour, count(*) AS n FROM scoped GROUP BY 1, 2) m),
    'puzzles', (SELECT coalesce(jsonb_agg(m ORDER BY m.day DESC, m.board), '[]') FROM (
      SELECT puzzle_day AS day, board, count(*) AS attempts, count(finished_at) AS finished, count(*) FILTER (WHERE won) AS won,
        round(avg(moves) FILTER (WHERE won), 1) AS moves, max(best) AS best,
        round(avg(score) FILTER (WHERE finished_at IS NOT NULL)) AS score,
        count(*) FILTER (WHERE hints > 0) AS hinted,
        round((percentile_cont(0.5) WITHIN GROUP (ORDER BY seconds) FILTER (WHERE finished_at IS NOT NULL))::numeric) AS seconds
      FROM scoped WHERE mode = 'daily' AND puzzle_day IS NOT NULL GROUP BY 1, 2) m),
    'returning', (SELECT jsonb_build_object(
        'nextOf', count(*) FILTER (WHERE played_on = first_day AND prev_any IS NULL AND first_day < today),
        'next', count(*) FILTER (WHERE played_on = first_day + 1 AND prev_any = first_day),
        'weekOf', count(*) FILTER (WHERE played_on = first_day AND prev_any IS NULL AND first_day <= today - 7),
        'week', count(*) FILTER (WHERE played_on > first_day AND prev_any = first_day AND first_day <= today - 7))
      FROM first_timers),
    'visits', (SELECT coalesce(sum(total), 0) FROM totals WHERE event = 'visit'),
    'shares', (SELECT coalesce(sum(total), 0) FROM totals WHERE event IN ('share','card')
      AND (p_game = 'all' OR (game <> 'site' AND (p_game = 'grid') = (game = 'grid')))),
    'sources', (SELECT coalesce(jsonb_agg(m ORDER BY m.visits DESC, m.source), '[]') FROM (
      SELECT source, sum(total) AS visits FROM totals WHERE event = 'visit' GROUP BY 1) m),
    'recent', (SELECT coalesce(jsonb_agg(m ORDER BY m.at DESC), '[]') FROM (
      SELECT played_at AS at, board, mode, puzzle_day AS day, moves, won, finished_at IS NOT NULL AS finished, score, best,
        seconds, hints, rejected, hard, device, prev_any IS NULL AS fresh
      FROM scoped ORDER BY played_at DESC LIMIT 15) m),
    'history', (SELECT coalesce(jsonb_agg(m ORDER BY m.month DESC, m.game), '[]') FROM (
      SELECT date_trunc('month', puzzle_date)::date AS month, 'chain' AS game, count(*) AS games,
        count(DISTINCT user_id) AS players, count(*) FILTER (WHERE completed) AS finished
      FROM public.player_sessions WHERE p_game <> 'grid' GROUP BY 1
      UNION ALL
      SELECT date_trunc('month', date_local)::date, 'grid', count(*), count(DISTINCT user_id), count(*) FILTER (WHERE completed)
      FROM public.grid_sessions WHERE p_game <> 'chain' GROUP BY 1
      UNION ALL
      SELECT date_trunc('month', day)::date, CASE WHEN game = 'grid' THEN 'grid' ELSE 'chain' END,
        sum(total) FILTER (WHERE event = 'start'), NULL, coalesce(sum(total) FILTER (WHERE event = 'finish'), 0)
      FROM public.morph_totals
      WHERE event IN ('start','finish') AND game <> 'site' AND (since IS NULL OR day < since)
        AND (p_game = 'all' OR (p_game = 'grid') = (game = 'grid'))
      GROUP BY 1, 2) m)
  ) INTO report;
  RETURN report;
END;
$$;
REVOKE EXECUTE ON FUNCTION public.morph_play_report(integer, text) FROM public, anon;
GRANT EXECUTE ON FUNCTION public.morph_play_report(integer, text) TO authenticated, service_role;