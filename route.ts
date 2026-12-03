import { NextResponse } from 'next/server';
import { supabaseAdmin } from '@/lib/supabase-admin';

export async function GET() {
  try {
    const db = supabaseAdmin();
    const [{ data, error }, votesResult, participantsResult] = await Promise.all([
      db.from('settings').select('key,value').in('key', ['voting_closed', 'voting_closes_at']),
      db.from('votes').select('id', { count: 'exact', head: true }),
      db.from('participants').select('id', { count: 'exact', head: true }).eq('is_active', true).gte('grade', 1).lte('grade', 11),
    ]);
    if (error || votesResult.error || participantsResult.error) throw error || votesResult.error || participantsResult.error;
    const settings = Object.fromEntries((data || []).map(item => [item.key, item.value]));
    const closesAt = settings.voting_closes_at ? new Date(String(settings.voting_closes_at)) : null;
    const closed = settings.voting_closed === true || Boolean(closesAt && !Number.isNaN(closesAt.getTime()) && closesAt.getTime() <= Date.now());
    return NextResponse.json({ closed, closesAt: settings.voting_closes_at ?? null, totalVotes: votesResult.count || 0, eligibleParticipants: participantsResult.count || 0 }, { headers: { 'Cache-Control': 'no-store' } });
  } catch {
    return NextResponse.json({ closed: true, unavailable: true }, { status: 503, headers: { 'Cache-Control': 'no-store' } });
  }
}
