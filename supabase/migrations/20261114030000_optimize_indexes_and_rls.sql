-- Supabase Postgres Best Practices Optimization:
-- 1. Missing indexes on foreign keys and hot query predicates
-- 2. RLS policy optimization using (select auth.uid()), TO authenticated, and WITH CHECK
-- 3. Secure search_path on SECURITY DEFINER trigger function

-- 1. Index on setlists(user_id) for RLS & FK cascade performance
CREATE INDEX IF NOT EXISTS idx_setlists_user_id
  ON public.setlists (user_id);

-- 2. Case-insensitive email index on public.customers for ilike / LOWER(email) lookups
DO $$
BEGIN
  IF to_regclass('public.customers') IS NOT NULL THEN
    CREATE INDEX IF NOT EXISTS idx_customers_email_lower
      ON public.customers (LOWER(email));
  END IF;
END $$;

-- 3. Partial index on public.planos(syncpay_plano) for webhook/plan lookups
DO $$
BEGIN
  IF to_regclass('public.planos') IS NOT NULL THEN
    CREATE INDEX IF NOT EXISTS idx_planos_syncpay_plano
      ON public.planos (syncpay_plano)
      WHERE syncpay_plano IS NOT NULL;
  END IF;
END $$;

-- 4. Index on public.user_sessions(user_id) if table exists
DO $$
BEGIN
  IF to_regclass('public.user_sessions') IS NOT NULL THEN
    CREATE INDEX IF NOT EXISTS idx_user_sessions_user_id
      ON public.user_sessions (user_id);
  END IF;
END $$;

-- 5. Optimize RLS policies on public.profiles:
--    Use (select auth.uid()) for InitPlan caching, TO authenticated, and WITH CHECK on UPDATE
DROP POLICY IF EXISTS "Users can view own profile" ON public.profiles;
CREATE POLICY "Users can view own profile"
  ON public.profiles
  FOR SELECT
  TO authenticated
  USING ((select auth.uid()) = id);

DROP POLICY IF EXISTS "Users can update own profile" ON public.profiles;
CREATE POLICY "Users can update own profile"
  ON public.profiles
  FOR UPDATE
  TO authenticated
  USING ((select auth.uid()) = id)
  WITH CHECK ((select auth.uid()) = id);

-- 6. Optimize RLS policies on public.setlists:
--    Use (select auth.uid()) for InitPlan caching, TO authenticated, and WITH CHECK on UPDATE
DROP POLICY IF EXISTS "Users can view own setlists" ON public.setlists;
CREATE POLICY "Users can view own setlists"
  ON public.setlists
  FOR SELECT
  TO authenticated
  USING ((select auth.uid()) = user_id);

DROP POLICY IF EXISTS "Users can insert own setlists" ON public.setlists;
CREATE POLICY "Users can insert own setlists"
  ON public.setlists
  FOR INSERT
  TO authenticated
  WITH CHECK ((select auth.uid()) = user_id);

DROP POLICY IF EXISTS "Users can update own setlists" ON public.setlists;
CREATE POLICY "Users can update own setlists"
  ON public.setlists
  FOR UPDATE
  TO authenticated
  USING ((select auth.uid()) = user_id)
  WITH CHECK ((select auth.uid()) = user_id);

DROP POLICY IF EXISTS "Users can delete own setlists" ON public.setlists;
CREATE POLICY "Users can delete own setlists"
  ON public.setlists
  FOR DELETE
  TO authenticated
  USING ((select auth.uid()) = user_id);

-- 7. Harden SECURITY DEFINER trigger function with explicit empty search_path
CREATE OR REPLACE FUNCTION public.handle_new_user()
RETURNS trigger
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = ''
AS $$
BEGIN
  INSERT INTO public.profiles (id, email)
  VALUES (new.id, new.email);
  RETURN new;
END;
$$;
