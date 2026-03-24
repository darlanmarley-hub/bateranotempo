import { createClient } from '@supabase/supabase-js';

// 🔥 CONFIG FIXA (TESTE DIRETO)
const supabaseUrl = "https://wviioxdatdbvbwvgibjf.supabase.co";
const supabaseAnonKey = "0ceefa576ff95248bb8b1a72b61e88d6f7f9eba8634dfba50b5ef32cc4483fdb";

export const supabase = createClient(supabaseUrl, supabaseAnonKey);

// ✅ validação
export const hasSupabaseConfig = true;