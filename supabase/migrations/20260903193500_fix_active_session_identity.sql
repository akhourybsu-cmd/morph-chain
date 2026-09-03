-- Make guest session identifiers and upsert conflict targets agree with the client.
-- Existing pre-fix device tokens are replaced client-side with UUIDs.

ALTER TABLE public.active_sessions
  DROP CONSTRAINT IF EXISTS active_sessions_device_game_date_unique;

DROP INDEX IF EXISTS public.idx_active_sessions_unique;

UPDATE public.active_sessions SET word_length = 0 WHERE word_length IS NULL;
UPDATE public.active_sessions SET mode = '' WHERE mode IS NULL;

ALTER TABLE public.active_sessions
  ALTER COLUMN word_length SET DEFAULT 0,
  ALTER COLUMN word_length SET NOT NULL,
  ALTER COLUMN mode SET DEFAULT '',
  ALTER COLUMN mode SET NOT NULL;

ALTER TABLE public.active_sessions
  ADD CONSTRAINT active_sessions_scope_unique
  UNIQUE (device_token, game_type, puzzle_date, word_length, mode);

ALTER TABLE public.active_sessions
  DROP CONSTRAINT IF EXISTS active_sessions_game_type_check;

ALTER TABLE public.active_sessions
  ADD CONSTRAINT active_sessions_game_type_check
  CHECK (game_type IN ('chain', 'rush', 'grid', 'alibi'));

DROP POLICY IF EXISTS "Insert sessions with valid data" ON public.active_sessions;
DROP POLICY IF EXISTS "Update sessions by device token" ON public.active_sessions;

CREATE POLICY "Insert sessions with valid data"
ON public.active_sessions FOR INSERT
WITH CHECK (
  device_token ~* '^[0-9a-f]{8}-[0-9a-f]{4}-[1-5][0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$' AND
  game_type IN ('chain', 'rush', 'grid', 'alibi') AND
  mode IN ('', 'normal', 'hard', 'daily', 'practice', 'archive')
);

CREATE POLICY "Update sessions by device token"
ON public.active_sessions FOR UPDATE
USING (true)
WITH CHECK (
  device_token ~* '^[0-9a-f]{8}-[0-9a-f]{4}-[1-5][0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$' AND
  game_type IN ('chain', 'rush', 'grid', 'alibi') AND
  mode IN ('', 'normal', 'hard', 'daily', 'practice', 'archive')
);
