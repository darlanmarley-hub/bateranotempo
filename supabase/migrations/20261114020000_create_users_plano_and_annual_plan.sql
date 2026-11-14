-- 1. Ajustar tabela public.planos (igual ao modelo Pozzoli no Bolso)
DROP INDEX IF EXISTS public.planos_nome_unique_idx;

ALTER TABLE public.planos
  ALTER COLUMN duracao_dias SET DEFAULT 365,
  ALTER COLUMN ativo SET DEFAULT true;

-- Atualizar plano vitalício existente com duracao_dias = 36500
UPDATE public.planos
SET
  nome = 'Plano Vitalicio',
  duracao_dias = 36500,
  ativo = true,
  syncpay_plano = 'BATERA NO TEMPO VITALÍCIO'
WHERE id = 'd7de6b03-1600-4240-9936-b2c0e7fa108a';

-- Atualizar o segundo registro para o Plano Anual (365 dias) com syncpay_plano = 'BATERA NO TEMPO - ANUAL'
UPDATE public.planos
SET
  nome = 'Plano Anual',
  duracao_dias = 365,
  ativo = true,
  syncpay_plano = 'BATERA NO TEMPO - ANUAL'
WHERE id = 'fcacf101-ff58-42bf-8d5b-e2e95a6891de';

-- Garantir registro Plano Vitalicio genérico (syncpay_plano NULL) igual à primeira linha da imagem
INSERT INTO public.planos (nome, duracao_dias, ativo, syncpay_plano)
SELECT 'Plano Vitalicio', 36500, true, NULL
WHERE NOT EXISTS (
  SELECT 1 FROM public.planos WHERE nome = 'Plano Vitalicio' AND syncpay_plano IS NULL
);

-- Garantir registro Plano Anual caso não tenha sido atualizado acima
INSERT INTO public.planos (nome, duracao_dias, ativo, syncpay_plano)
SELECT 'Plano Anual', 365, true, 'BATERA NO TEMPO - ANUAL'
WHERE NOT EXISTS (
  SELECT 1 FROM public.planos WHERE syncpay_plano = 'BATERA NO TEMPO - ANUAL'
);

-- 2. Garantir colunas em public.customers para compatibilidade com o app
ALTER TABLE public.customers
  ADD COLUMN IF NOT EXISTS unlocked_features TEXT[] DEFAULT '{}',
  ADD COLUMN IF NOT EXISTS pro_expires_at TIMESTAMPTZ;

-- 3. Criar tabela public.users_plano (igual ao modelo Pozzoli no Bolso)
CREATE TABLE IF NOT EXISTS public.users_plano (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid() REFERENCES auth.users(id) ON DELETE CASCADE,
  created_at TIMESTAMPTZ NOT NULL DEFAULT now(),
  updated_at TIMESTAMPTZ NOT NULL DEFAULT now(),
  plano_id UUID REFERENCES public.planos(id) ON DELETE SET NULL,
  data_inicio TIMESTAMPTZ,
  data_final TIMESTAMPTZ,
  status TEXT DEFAULT 'primeiro-acesso'::text
);

CREATE INDEX IF NOT EXISTS idx_users_plano_plano_id ON public.users_plano(plano_id);

-- Habilitar RLS e criar políticas seguras para public.users_plano
ALTER TABLE public.users_plano ENABLE ROW LEVEL SECURITY;

DO $$
BEGIN
  IF NOT EXISTS (
    SELECT 1 FROM pg_policies
    WHERE schemaname = 'public' AND tablename = 'users_plano' AND policyname = 'Users can view own users_plano'
  ) THEN
    CREATE POLICY "Users can view own users_plano"
      ON public.users_plano
      FOR SELECT
      TO authenticated
      USING ((SELECT auth.uid()) = id);
  END IF;
END $$;

GRANT SELECT ON public.users_plano TO authenticated;
GRANT SELECT ON public.planos TO authenticated;

-- 4. Popular public.users_plano para os clientes já existentes em public.customers
INSERT INTO public.users_plano (id, created_at, updated_at, plano_id, data_inicio, data_final, status)
SELECT
  c.id,
  COALESCE(c.purchased_at, now()),
  now(),
  COALESCE(
    c.plano_id,
    CASE
      WHEN LOWER(COALESCE(c.plan, '')) IN ('pro', 'anual', 'annual', 'completo', '87') THEN (
        SELECT id FROM public.planos WHERE syncpay_plano = 'BATERA NO TEMPO - ANUAL' LIMIT 1
      )
      ELSE 'd7de6b03-1600-4240-9936-b2c0e7fa108a'::uuid
    END
  ),
  COALESCE(c.purchased_at, now()),
  CASE
    WHEN LOWER(COALESCE(c.plan, '')) IN ('pro', 'anual', 'annual', 'completo', '87')
      THEN COALESCE(c.pro_expires_at, COALESCE(c.purchased_at, now()) + INTERVAL '365 days')
    ELSE NULL
  END,
  CASE
    WHEN c.status = 'first-access' THEN 'primeiro-acesso'
    WHEN c.status = 'approved' THEN 'ativo'
    ELSE COALESCE(c.status, 'primeiro-acesso')
  END
FROM public.customers c
INNER JOIN auth.users u ON u.id = c.id
ON CONFLICT (id) DO NOTHING;
