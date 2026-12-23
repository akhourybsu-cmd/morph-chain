-- api_rate_limits: service role bypasses RLS; check_rate_limit is security definer
DROP POLICY "Service role can manage rate limits" ON public.api_rate_limits;

-- active_sessions
DROP POLICY "Update sessions by device token" ON public.active_sessions;
CREATE POLICY "Players update own sessions" ON public.active_sessions
  FOR UPDATE TO authenticated
  USING (
    user_id = (select auth.uid())
    OR (select public.has_role((select auth.uid()), 'admin'::public.app_role))
  )
  WITH CHECK (
    (select public.has_role((select auth.uid()), 'admin'::public.app_role))
    OR (
      user_id = (select auth.uid())
      AND device_token ~ '^[a-f0-9-]{36}$'
      AND game_type = ANY (ARRAY['chain','rush','grid','alibi'])
    )
  );

-- morphcode_matchmaking: own-row policy remains; pairing moves to a function
DROP POLICY "Users can view queue" ON public.morphcode_matchmaking;

CREATE OR REPLACE FUNCTION public.morphcode_join_queue()
RETURNS uuid
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path TO 'public'
AS $$
DECLARE
  who uuid := auth.uid();
  w record;
  v_match uuid;
BEGIN
  IF who IS NULL THEN
    RAISE EXCEPTION 'Sign in first';
  END IF;

  SELECT id, user_id INTO w
  FROM morphcode_matchmaking
  WHERE user_id <> who
  ORDER BY joined_at
  LIMIT 1
  FOR UPDATE SKIP LOCKED;

  IF FOUND THEN
    DELETE FROM morphcode_matchmaking WHERE id = w.id OR user_id = who;
    INSERT INTO morphcode_matches (player_a, player_b, status, current_round)
    VALUES (w.user_id, who, 'setup', 1)
    RETURNING id INTO v_match;
    INSERT INTO morphcode_rounds (match_id, round_number, first_guesser, status)
    VALUES (v_match, 1, CASE WHEN random() < 0.5 THEN w.user_id ELSE who END, 'setup');
    RETURN v_match;
  END IF;

  INSERT INTO morphcode_matchmaking (user_id, timer_mode)
  VALUES (who, 'live')
  ON CONFLICT (user_id) DO UPDATE SET joined_at = now();
  RETURN NULL;
END;
$$;
REVOKE EXECUTE ON FUNCTION public.morphcode_join_queue() FROM public, anon;
GRANT EXECUTE ON FUNCTION public.morphcode_join_queue() TO authenticated, service_role;

-- morphcode_presence: self and accepted friends
DROP POLICY "Authenticated users can view presence" ON public.morphcode_presence;
CREATE POLICY "View own and friends presence" ON public.morphcode_presence
  FOR SELECT TO authenticated
  USING (
    user_id = (select auth.uid())
    OR user_id IN (
      SELECT CASE WHEN f.user_id = (select auth.uid()) THEN f.friend_id ELSE f.user_id END
      FROM public.morphcode_friends f
      WHERE f.status = 'accepted'
        AND (f.user_id = (select auth.uid()) OR f.friend_id = (select auth.uid()))
    )
  );

-- morphcode_stats: self and match opponents
DROP POLICY "Anyone can view morphcode stats" ON public.morphcode_stats;
CREATE POLICY "View own and opponents stats" ON public.morphcode_stats
  FOR SELECT TO authenticated
  USING (
    user_id = (select auth.uid())
    OR user_id IN (
      SELECT CASE WHEN m.player_a = (select auth.uid()) THEN m.player_b ELSE m.player_a END
      FROM public.morphcode_matches m
      WHERE m.player_a = (select auth.uid()) OR m.player_b = (select auth.uid())
    )
  );

-- user_profiles: self, friends, match opponents
DROP POLICY "Users can view other profiles" ON public.user_profiles;
CREATE POLICY "View own, friends and opponents profiles" ON public.user_profiles
  FOR SELECT TO authenticated
  USING (
    user_id = (select auth.uid())
    OR user_id IN (
      SELECT CASE WHEN f.user_id = (select auth.uid()) THEN f.friend_id ELSE f.user_id END
      FROM public.morphcode_friends f
      WHERE f.user_id = (select auth.uid()) OR f.friend_id = (select auth.uid())
    )
    OR user_id IN (
      SELECT CASE WHEN m.player_a = (select auth.uid()) THEN m.player_b ELSE m.player_a END
      FROM public.morphcode_matches m
      WHERE m.player_a = (select auth.uid()) OR m.player_b = (select auth.uid())
    )
    OR user_id IN (
      SELECT CASE WHEN c.player_a = (select auth.uid()) THEN c.player_b ELSE c.player_a END
      FROM public.clash_matches c
      WHERE c.player_a = (select auth.uid()) OR c.player_b = (select auth.uid())
    )
  );

CREATE OR REPLACE FUNCTION public.find_profile_by_friend_code(p_code text)
RETURNS TABLE(user_id uuid, display_name text)
LANGUAGE sql
STABLE SECURITY DEFINER
SET search_path TO 'public'
AS $$
  SELECT p.user_id, p.display_name
  FROM public.user_profiles p
  WHERE auth.uid() IS NOT NULL
    AND p.friend_code = upper(trim(p_code))
  LIMIT 1;
$$;
REVOKE EXECUTE ON FUNCTION public.find_profile_by_friend_code(text) FROM public, anon;
GRANT EXECUTE ON FUNCTION public.find_profile_by_friend_code(text) TO authenticated, service_role;

-- avatars: bind every rule to the owner's folder
DROP POLICY "Users can view avatars" ON storage.objects;
DROP POLICY "avatars_read_public" ON storage.objects;
DROP POLICY "avatars_update_own_path" ON storage.objects;
DROP POLICY "avatars_delete_own_path" ON storage.objects;

CREATE POLICY "avatars_read_own_path" ON storage.objects
  FOR SELECT TO authenticated
  USING (bucket_id = 'avatars' AND (storage.foldername(name))[1] = (select auth.uid())::text);
CREATE POLICY "avatars_update_own_path" ON storage.objects
  FOR UPDATE TO authenticated
  USING (bucket_id = 'avatars' AND (storage.foldername(name))[1] = (select auth.uid())::text)
  WITH CHECK (bucket_id = 'avatars' AND (storage.foldername(name))[1] = (select auth.uid())::text);
CREATE POLICY "avatars_delete_own_path" ON storage.objects
  FOR DELETE TO authenticated
  USING (bucket_id = 'avatars' AND (storage.foldername(name))[1] = (select auth.uid())::text);