
Já esta configurado na vercel, agora; coloque pra mim esses arquivos do supabase no codigo que vc me passou...



VITE_SUPABASE_ANON_KEY
0ceefa576ff95248bb8b1a72b61e88d6f7f9eba8634dfba50b5ef32cc4483fdb


VITE_SUPABASE_URL
https://wviioxdatdbvbwvgibjf.supabase.co




import { createClient } from '@supabase/supabase-js';

const supabaseUrl = import.meta.env.VITE_SUPABASE_URL || "";
const supabaseAnonKey = import.meta.env.VITE_SUPABASE_ANON_KEY || "";

export const supabase = createClient(supabaseUrl, supabaseAnonKey);

export const hasSupabaseConfig =
  supabaseUrl.startsWith("http") && supabaseAnonKey.length > 0;