REVOKE ALL ON public.morph_attempts FROM public, anon, authenticated;
GRANT SELECT ON public.morph_attempts TO authenticated;