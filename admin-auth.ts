import 'server-only';
import { createServerClient } from '@supabase/ssr';
import { cookies } from 'next/headers';
import { supabaseAdmin } from '@/lib/supabase-admin';

export async function requireAdmin() {
  const url = process.env.NEXT_PUBLIC_SUPABASE_URL;
  const publicKey = process.env.NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY || process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY;
  if (!url || !publicKey) throw new Error('SUPABASE_PUBLIC_CONFIG_MISSING');
  const jar = await cookies();
  const supabase = createServerClient(url, publicKey, {
    cookies: {
      getAll: () => jar.getAll(),
      setAll: (values) => {
        for (const { name, value, options } of values) {
          try { jar.set(name, value, options); } catch { /* Proxy refreshes sessions before the route runs. */ }
        }
      },
    },
  });
  const { data: { user }, error } = await supabase.auth.getUser();
  if (error || !user) throw new Error('UNAUTHORIZED');
  const db = supabaseAdmin();
  const { data, error: adminError } = await db.from('admins').select('user_id').eq('user_id', user.id).maybeSingle();
  if (adminError) throw new Error('ADMIN_CHECK_FAILED');
  if (!data) throw new Error('FORBIDDEN');
  return { user, db };
}
