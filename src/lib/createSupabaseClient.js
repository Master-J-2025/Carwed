import { createClient } from '@supabase/supabase-js';

export function createSupabaseClient(supabaseUrl, supabaseAnonKey, options = {}) {
  const { fetch: fetchImplementation, storage } = options;
  const clientOptions = {
    auth: {
      persistSession: true,
      autoRefreshToken: true,
      detectSessionInUrl: false,
      ...(storage ? { storage } : {}),
    },
  };

  if (fetchImplementation) {
    clientOptions.global = { fetch: fetchImplementation };
  }

  return createClient(supabaseUrl, supabaseAnonKey, clientOptions);
}
