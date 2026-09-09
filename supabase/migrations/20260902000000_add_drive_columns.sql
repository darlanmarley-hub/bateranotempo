-- Add Google Drive automation columns to customers table
ALTER TABLE public.customers 
  ADD COLUMN IF NOT EXISTS purchased_at TIMESTAMPTZ DEFAULT NOW(),
  ADD COLUMN IF NOT EXISTS drive_unlocked BOOLEAN DEFAULT FALSE,
  ADD COLUMN IF NOT EXISTS drive_permission_id TEXT;
