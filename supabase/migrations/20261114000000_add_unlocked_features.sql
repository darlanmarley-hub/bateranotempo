ALTER TABLE public.customers
ADD COLUMN IF NOT EXISTS unlocked_features TEXT[] DEFAULT '{}';

UPDATE public.customers
SET unlocked_features = '{}'
WHERE unlocked_features IS NULL;

