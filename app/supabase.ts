import { createClient, type SupabaseClient } from "@supabase/supabase-js";

const fallbackUrl = "https://fzlawmxazlqcbmwvuzpm.supabase.co";
const fallbackKey = "sb_publishable_3iUmX-B07jCKP-hHVbrxxA_3K8b988n";

export function supabaseConfig() {
  return {
    url: process.env.NEXT_PUBLIC_SUPABASE_URL || fallbackUrl,
    key: process.env.NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY || fallbackKey,
  };
}

let client: SupabaseClient | undefined;

export function supabase() {
  if (client) return client;
  const { url, key } = supabaseConfig();
  client = createClient(url, key, {
    auth: {
      flowType: "pkce",
      detectSessionInUrl: true,
      persistSession: true,
      autoRefreshToken: true,
    },
  });
  return client;
}

export function authCallbackUrl() {
  return location.origin + "/auth/callback";
}
