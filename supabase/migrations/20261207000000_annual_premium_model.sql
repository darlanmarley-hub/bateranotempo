-- Modelo de tabelas para Plano Anual Premium (espelhado do modelo Pozzoli no Bolso)
-- Preserva integralmente os usuários vitalícios existentes em public.customers e public.users_plano.

-- 1. Enum tipo_plano (usado em public.user_plans)
DO $$
BEGIN
  IF NOT EXISTS (SELECT 1 FROM pg_type WHERE typname = 'tipo_plano') THEN
    CREATE TYPE public.tipo_plano AS ENUM ('vitalicio', 'anual', 'premium');
  END IF;
END $$;

-- 2. Tabela public.profiles
CREATE TABLE IF NOT EXISTS public.profiles (
  id UUID PRIMARY KEY REFERENCES auth.users(id) ON DELETE CASCADE,
  email TEXT,
  nome TEXT,
  plano TEXT NOT NULL DEFAULT 'vitalicio'::text,
  plano_expira_em TIMESTAMPTZ,
  created_at TIMESTAMPTZ NOT NULL DEFAULT timezone('utc'::text, now()),
  updated_at TIMESTAMPTZ NOT NULL DEFAULT timezone('utc'::text, now())
);

ALTER TABLE public.profiles
  ADD COLUMN IF NOT EXISTS email TEXT,
  ADD COLUMN IF NOT EXISTS nome TEXT,
  ADD COLUMN IF NOT EXISTS plano TEXT NOT NULL DEFAULT 'vitalicio'::text,
  ADD COLUMN IF NOT EXISTS plano_expira_em TIMESTAMPTZ,
  ADD COLUMN IF NOT EXISTS created_at TIMESTAMPTZ NOT NULL DEFAULT timezone('utc'::text, now()),
  ADD COLUMN IF NOT EXISTS updated_at TIMESTAMPTZ NOT NULL DEFAULT timezone('utc'::text, now());

ALTER TABLE public.profiles ENABLE ROW LEVEL SECURITY;

DO $$
BEGIN
  IF NOT EXISTS (
    SELECT 1 FROM pg_policies
    WHERE schemaname = 'public' AND tablename = 'profiles' AND policyname = 'Users can view own profile'
  ) THEN
    CREATE POLICY "Users can view own profile"
      ON public.profiles
      FOR SELECT
      TO authenticated
      USING ((SELECT auth.uid()) = id);
  END IF;
END $$;

GRANT SELECT ON public.profiles TO authenticated;

-- 3. Tabela public.user_plans (colunas idênticas ao modelo das imagens)
CREATE TABLE IF NOT EXISTS public.user_plans (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  user_id UUID NOT NULL REFERENCES auth.users(id) ON DELETE CASCADE,
  plano_id public.tipo_plano NOT NULL DEFAULT 'anual'::public.tipo_plano,
  data_inicio TIMESTAMPTZ NOT NULL DEFAULT timezone('utc'::text, now()),
  data_final TIMESTAMPTZ,
  status TEXT NOT NULL DEFAULT 'ativo'::text,
  created_at TIMESTAMPTZ NOT NULL DEFAULT timezone('utc'::text, now()),
  updated_at TIMESTAMPTZ NOT NULL DEFAULT timezone('utc'::text, now()),
  syncpay_transaction_id TEXT
);

ALTER TABLE public.user_plans
  ADD COLUMN IF NOT EXISTS user_id UUID REFERENCES auth.users(id) ON DELETE CASCADE,
  ADD COLUMN IF NOT EXISTS plano_id public.tipo_plano NOT NULL DEFAULT 'anual'::public.tipo_plano,
  ADD COLUMN IF NOT EXISTS data_inicio TIMESTAMPTZ NOT NULL DEFAULT timezone('utc'::text, now()),
  ADD COLUMN IF NOT EXISTS data_final TIMESTAMPTZ,
  ADD COLUMN IF NOT EXISTS status TEXT NOT NULL DEFAULT 'ativo'::text,
  ADD COLUMN IF NOT EXISTS created_at TIMESTAMPTZ NOT NULL DEFAULT timezone('utc'::text, now()),
  ADD COLUMN IF NOT EXISTS updated_at TIMESTAMPTZ NOT NULL DEFAULT timezone('utc'::text, now()),
  ADD COLUMN IF NOT EXISTS syncpay_transaction_id TEXT;

CREATE INDEX IF NOT EXISTS idx_user_plans_user_id ON public.user_plans(user_id);
CREATE UNIQUE INDEX IF NOT EXISTS idx_user_plans_user_plano_unique ON public.user_plans(user_id, plano_id);

ALTER TABLE public.user_plans ENABLE ROW LEVEL SECURITY;

DO $$
BEGIN
  IF NOT EXISTS (
    SELECT 1 FROM pg_policies
    WHERE schemaname = 'public' AND tablename = 'user_plans' AND policyname = 'Users can view own user_plans'
  ) THEN
    CREATE POLICY "Users can view own user_plans"
      ON public.user_plans
      FOR SELECT
      TO authenticated
      USING ((SELECT auth.uid()) = user_id);
  END IF;
END $$;

GRANT SELECT ON public.user_plans TO authenticated;

-- 4. Tabela public.webhook_raw_events (log dedicado para webhooks SyncPay)
CREATE TABLE IF NOT EXISTS public.webhook_raw_events (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  type TEXT,
  payload JSONB,
  created_at TIMESTAMPTZ NOT NULL DEFAULT timezone('utc'::text, now())
);

ALTER TABLE public.webhook_raw_events ENABLE ROW LEVEL SECURITY;

-- 5. Garantir plano 'Plano Anual' ativo em public.planos
INSERT INTO public.planos (nome, duracao_dias, ativo, syncpay_plano)
SELECT 'Plano Anual', 365, true, 'BATERA NO TEMPO - ANUAL'
WHERE NOT EXISTS (
  SELECT 1 FROM public.planos WHERE syncpay_plano = 'BATERA NO TEMPO - ANUAL'
);

-- 6. Backfill seguro em public.profiles e public.user_plans para usuários existentes
INSERT INTO public.profiles (id, email, nome, plano, plano_expira_em, created_at, updated_at)
SELECT
  u.id,
  LOWER(COALESCE(c.email, u.email)),
  c.name,
  CASE
    WHEN LOWER(COALESCE(c.plan, '')) IN ('pro', 'anual', 'annual', 'premium', 'completo', '87')
      AND (c.pro_expires_at IS NULL OR c.pro_expires_at > now())
    THEN 'anual'
    ELSE 'vitalicio'
  END,
  CASE
    WHEN LOWER(COALESCE(c.plan, '')) IN ('pro', 'anual', 'annual', 'premium', 'completo', '87')
    THEN c.pro_expires_at
    ELSE NULL
  END,
  COALESCE(c.purchased_at, u.created_at, now()),
  now()
FROM auth.users u
LEFT JOIN public.customers c ON c.id = u.id
ON CONFLICT (id) DO NOTHING;

INSERT INTO public.user_plans (user_id, plano_id, data_inicio, data_final, status, created_at, updated_at)
SELECT
  c.id,
  CASE
    WHEN LOWER(COALESCE(c.plan, '')) IN ('pro', 'anual', 'annual', 'premium', 'completo', '87')
    THEN 'anual'::public.tipo_plano
    ELSE 'vitalicio'::public.tipo_plano
  END,
  COALESCE(c.purchased_at, now()),
  CASE
    WHEN LOWER(COALESCE(c.plan, '')) IN ('pro', 'anual', 'annual', 'premium', 'completo', '87')
    THEN COALESCE(c.pro_expires_at, COALESCE(c.purchased_at, now()) + INTERVAL '365 days')
    ELSE NULL
  END,
  CASE
    WHEN c.status IN ('canceled', 'cancelado', 'refunded', 'reembolsado') THEN 'cancelado'
    ELSE 'ativo'
  END,
  COALESCE(c.purchased_at, now()),
  now()
FROM public.customers c
INNER JOIN auth.users u ON u.id = c.id
ON CONFLICT (user_id, plano_id) DO NOTHING;
