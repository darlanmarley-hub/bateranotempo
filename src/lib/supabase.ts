import { createClient } from '@supabase/supabase-js'

// 🔥 Pega variáveis do ambiente (Vercel)
const supabaseUrl = import.meta.env.VITE_SUPABASE_URLhttps://wviioxdatdbvbwvgibjf.supabase.co
const supabaseAnonKey = import.meta.env.VITE_SUPABASE_ANON_KEYeyJhbGciOiJIUzI1NiIsInR5cCI6IkpXVCJ9.eyJpc3MiOiJzdXBhYmFzZSIsInJlZiI6Ind2aWlveGRhdGRidmJ3dmdpYmpmIiwicm9sZSI6InNlcnZpY2Vfcm9sZSIsImlhdCI6MTc3NDEyMjg3MywiZXhwIjoyMDg5Njk4ODczfQ.JYtqcOX3Qc5JG1ceNJ9HjsEnCe_80YbzobQ4PnQVVVY

// ✅ Verifica se está configurado
export const hasSupabaseConfig = !!supabaseUrl && !!supabaseAnonKey

// ⚠️ Evita erro se não tiver config
export const supabase = createClient(
  supabaseUrl || 'https://placeholder.supabase.co',
  supabaseAnonKey || 'placeholder'
)
