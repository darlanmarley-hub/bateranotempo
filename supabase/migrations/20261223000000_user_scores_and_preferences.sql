-- Create dedicated tables for user-created scores (Criador de Partitura)
-- and user study preferences (favorites, studied checks, schedules, endurance goals, custom goals, tunings)
-- Following Supabase Postgres Best Practices: explicit RLS with (select auth.uid()), TO authenticated, and indexed user_id.

-- 1. public.user_scores: stores scores created in DrumScoreCreator
CREATE TABLE IF NOT EXISTS public.user_scores (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  user_id uuid NOT NULL REFERENCES auth.users(id) ON DELETE CASCADE,
  local_id text NOT NULL,
  name text NOT NULL,
  bpm integer NOT NULL DEFAULT 90,
  time_signature text NOT NULL DEFAULT '4/4',
  subdivision integer NOT NULL DEFAULT 16,
  beat_subdivisions jsonb NOT NULL DEFAULT '[]'::jsonb,
  measure_count integer NOT NULL DEFAULT 1,
  grid jsonb NOT NULL DEFAULT '{}'::jsonb,
  sticking jsonb NOT NULL DEFAULT '{}'::jsonb,
  created_at timestamptz NOT NULL DEFAULT now(),
  updated_at timestamptz NOT NULL DEFAULT now(),
  CONSTRAINT user_scores_user_local_unique UNIQUE (user_id, local_id)
);

CREATE INDEX IF NOT EXISTS idx_user_scores_user_id_created
  ON public.user_scores (user_id, created_at DESC);

ALTER TABLE public.user_scores ENABLE ROW LEVEL SECURITY;

DROP POLICY IF EXISTS "Users can view own scores" ON public.user_scores;
CREATE POLICY "Users can view own scores"
  ON public.user_scores
  FOR SELECT
  TO authenticated
  USING ((select auth.uid()) = user_id);

DROP POLICY IF EXISTS "Users can insert own scores" ON public.user_scores;
CREATE POLICY "Users can insert own scores"
  ON public.user_scores
  FOR INSERT
  TO authenticated
  WITH CHECK ((select auth.uid()) = user_id);

DROP POLICY IF EXISTS "Users can update own scores" ON public.user_scores;
CREATE POLICY "Users can update own scores"
  ON public.user_scores
  FOR UPDATE
  TO authenticated
  USING ((select auth.uid()) = user_id)
  WITH CHECK ((select auth.uid()) = user_id);

DROP POLICY IF EXISTS "Users can delete own scores" ON public.user_scores;
CREATE POLICY "Users can delete own scores"
  ON public.user_scores
  FOR DELETE
  TO authenticated
  USING ((select auth.uid()) = user_id);

-- 2. public.user_study_state: stores favorites, studied exercises, schedules, endurance goals, custom goals, tunings
CREATE TABLE IF NOT EXISTS public.user_study_state (
  user_id uuid PRIMARY KEY REFERENCES auth.users(id) ON DELETE CASCADE,
  favorite_studies jsonb NOT NULL DEFAULT '[]'::jsonb,
  studied_exercises jsonb NOT NULL DEFAULT '[]'::jsonb,
  custom_schedules jsonb NOT NULL DEFAULT '[]'::jsonb,
  completed_schedule_items jsonb NOT NULL DEFAULT '[]'::jsonb,
  endurance_goals jsonb NOT NULL DEFAULT '[]'::jsonb,
  samba_endurance_goals jsonb NOT NULL DEFAULT '[]'::jsonb,
  custom_goals jsonb NOT NULL DEFAULT '[]'::jsonb,
  drum_tunings jsonb NOT NULL DEFAULT '{}'::jsonb,
  updated_at timestamptz NOT NULL DEFAULT now()
);

ALTER TABLE public.user_study_state ENABLE ROW LEVEL SECURITY;

DROP POLICY IF EXISTS "Users can view own study state" ON public.user_study_state;
CREATE POLICY "Users can view own study state"
  ON public.user_study_state
  FOR SELECT
  TO authenticated
  USING ((select auth.uid()) = user_id);

DROP POLICY IF EXISTS "Users can insert own study state" ON public.user_study_state;
CREATE POLICY "Users can insert own study state"
  ON public.user_study_state
  FOR INSERT
  TO authenticated
  WITH CHECK ((select auth.uid()) = user_id);

DROP POLICY IF EXISTS "Users can update own study state" ON public.user_study_state;
CREATE POLICY "Users can update own study state"
  ON public.user_study_state
  FOR UPDATE
  TO authenticated
  USING ((select auth.uid()) = user_id)
  WITH CHECK ((select auth.uid()) = user_id);

DROP POLICY IF EXISTS "Users can delete own study state" ON public.user_study_state;
CREATE POLICY "Users can delete own study state"
  ON public.user_study_state
  FOR DELETE
  TO authenticated
  USING ((select auth.uid()) = user_id);
