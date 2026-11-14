ALTER TABLE public.customers
ADD COLUMN IF NOT EXISTS pro_expires_at TIMESTAMPTZ;

