ALTER POLICY "Admins read plays" ON public.morph_attempts
  USING ((SELECT public.has_role((SELECT auth.uid()), 'admin'::public.app_role)));
ALTER POLICY "Admins read totals" ON public.morph_totals
  USING ((SELECT public.has_role((SELECT auth.uid()), 'admin'::public.app_role)));