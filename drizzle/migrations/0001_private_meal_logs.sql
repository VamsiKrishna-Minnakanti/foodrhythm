CREATE TABLE public.meal_logs (id text NOT NULL, user_id uuid NOT NULL, data jsonb NOT NULL, PRIMARY KEY (user_id, id));
GRANT SELECT, INSERT, UPDATE, DELETE ON public.meal_logs TO authenticated;
GRANT ALL ON public.meal_logs TO service_role;
ALTER TABLE public.meal_logs ENABLE ROW LEVEL SECURITY;
CREATE POLICY "Own meal logs" ON public.meal_logs FOR ALL TO authenticated USING (user_id = auth.uid()) WITH CHECK (user_id = auth.uid());
ALTER PUBLICATION supabase_realtime ADD TABLE public.meal_logs;