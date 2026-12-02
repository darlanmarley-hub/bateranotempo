import { supabase } from '../../lib/supabase';

export { supabase };
export const isSupabaseConfigured = Boolean(supabase);
