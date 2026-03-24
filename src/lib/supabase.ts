import { createClient } from '@supabase/supabase-js'

// 🔥 Pega variáveis do ambiente (Vercel)
const supabaseUrl = import.meta.env.VITE_SUPABASE_URL
const supabaseAnonKey = import.meta.env.VITE_SUPABASE_ANON_KEY

// ✅ Verifica se está configurado
export const hasSupabaseConfig = !!supabaseUrl && !!supabaseAnonKey

// ⚠️ Evita erro se não tiver config
export const supabase = createClient(
  supabaseUrl || 'https://placeholder.supabase.co',
  supabaseAnonKey || 'placeholder'
)
