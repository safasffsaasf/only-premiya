import { createBrowserClient } from '@supabase/ssr';

export function supabaseBrowser() {
  const publicKey = process.env.NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY || process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY;
  if (!process.env.NEXT_PUBLIC_SUPABASE_URL || !publicKey) throw new Error('Не настроены публичные переменные Supabase.');
  return createBrowserClient(process.env.NEXT_PUBLIC_SUPABASE_URL, publicKey);
}
