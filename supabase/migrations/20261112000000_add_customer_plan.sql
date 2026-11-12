-- Adiciona coluna de plano ('standard' para R$ 67 e 'pro' para R$ 87 / Upgrade)
ALTER TABLE public.customers
  ADD COLUMN IF NOT EXISTS plan TEXT DEFAULT 'standard';

UPDATE public.customers
  SET plan = 'standard'
  WHERE plan IS NULL;

