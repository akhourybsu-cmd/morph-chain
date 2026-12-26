-- least()/greatest() skip nulls, which turned "never played before" into today.
CREATE OR REPLACE FUNCTION public.morph_log(p jsonb) RETURNS void
LANGUAGE plpgsql SECURITY DEFINER SET search_path = '' AS $$
DECLARE
  today date := (now() AT TIME ZONE 'America/New_York')::date;
  n integer; done boolean; began boolean; target date;
  score integer := (p->>'score')::integer; best integer := (p->>'best')::integer; seconds integer := (p->>'seconds')::integer;
  d_any date := (p->>'prevAny')::date; d_game date := (p->>'prevGame')::date;
  d_board date := (p->>'prevBoard')::date; d_first date := (p->>'firstDay')::date;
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
    (p->>'id')::uuid, least(100000, greatest(0, coalesce((p->>'rev')::integer, 0))), p->>'board', p->>'mode', target, today,
    CASE WHEN began THEN today END, CASE WHEN began THEN now() END, CASE WHEN done THEN now() END,
    n, done AND coalesce((p->>'won')::boolean, false),
    CASE WHEN score IS NOT NULL THEN least(1000, greatest(0, score)) END,
    CASE WHEN best IS NOT NULL THEN least(20, greatest(0, best)) END,
    CASE WHEN seconds IS NOT NULL THEN least(86400, greatest(0, seconds)) END,
    least(100, greatest(0, coalesce((p->>'hints')::integer, 0))), least(100, greatest(0, coalesce((p->>'reveals')::integer, 0))),
    least(500, greatest(0, coalesce((p->>'undos')::integer, 0))), least(500, greatest(0, coalesce((p->>'rejected')::integer, 0))),
    least(500, greatest(0, coalesce((p->>'unknown')::integer, 0))),
    coalesce((p->>'hard')::boolean, false), p->>'device', coalesce((p->>'signedIn')::boolean, false),
    CASE WHEN d_any > today THEN today ELSE d_any END, CASE WHEN d_game > today THEN today ELSE d_game END,
    CASE WHEN d_board > today THEN today ELSE d_board END, CASE WHEN d_first > today THEN today ELSE d_first END)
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