import { NextResponse } from 'next/server';
import { requireAdmin } from '@/lib/admin-auth';
import { fetchAllRows } from '@/lib/paginate';

export async function GET() {
  try {
    const { db } = await requireAdmin();
    const [nominationsResult, votes, participantsResult, candidates] = await Promise.all([
      db.from('nominations').select('id,slug,title,is_open,selection_mode').order('created_at', { ascending: true }),
      fetchAllRows(db.from('votes').select('nomination_id,candidate_id,participant_id', { count: 'exact' }).order('created_at', { ascending: true }).order('id', { ascending: true })),
      db.from('participants').select('id', { count: 'exact', head: true }).eq('is_active', true).gte('grade', 1).lte('grade', 11),
      fetchAllRows(db.from('candidates').select('id,nomination_id,display_name,is_approved', { count: 'exact' }).order('created_at', { ascending: true }).order('id', { ascending: true })),
    ]);
    if (nominationsResult.error || participantsResult.error) throw nominationsResult.error || participantsResult.error;
    const nominations = (nominationsResult.data || []).map(nomination => {
      const nominationVotes = votes.filter(vote => vote.nomination_id === nomination.id);
      const counts = new Map<string, number>();
      for (const vote of nominationVotes) counts.set(vote.candidate_id, (counts.get(vote.candidate_id) || 0) + 1);
      const ranked = candidates
        .filter(candidate => candidate.nomination_id === nomination.id)
        .map(candidate => ({
          id: candidate.id, name: candidate.display_name,
          votes: counts.get(candidate.id) || 0, approved: candidate.is_approved,
          percent: nominationVotes.length ? Math.round((counts.get(candidate.id) || 0) / nominationVotes.length * 1000) / 10 : 0,
        }))
        .sort((a, b) => b.votes - a.votes || a.name.localeCompare(b.name, 'ru'));
      return { ...nomination, total: nominationVotes.length, ranked };
    });
    const participants = participantsResult.count || 0;
    const participantsVoted = new Set(votes.map(vote => vote.participant_id)).size;
    const mostPopular = [...nominations].sort((a, b) => b.total - a.total)[0] || null;
    const mostPopularTitle = mostPopular && mostPopular.total > 0 ? mostPopular.title : null;
    const competitive = nominations
      .map(item => ({ ...item, gap: item.ranked.filter(candidate => candidate.approved).slice(0, 2).reduce((acc, candidate, index) => index === 0 ? candidate.votes : acc - candidate.votes, 0) }))
      .filter(item => item.ranked.filter(candidate => candidate.approved).length >= 2 && item.total > 0)
      .sort((a, b) => a.gap - b.gap)[0] || null;
    return NextResponse.json({
      nominations, totalVotes: votes.length, participants, participantsVoted, uniqueCandidates: candidates.length,
      completionPercent: participants ? Math.round(votes.length / (participants * 12) * 1000) / 10 : 0,
      mostPopularNomination: mostPopularTitle, mostCompetitiveNomination: competitive?.title || null,
    }, { headers: { 'Cache-Control': 'private, no-store' } });
  } catch (error) {
    const message = error instanceof Error ? error.message : 'Ошибка';
    const status = message === 'UNAUTHORIZED' || message === 'FORBIDDEN' ? 401 : 500;
    return NextResponse.json({ message: status === 401 ? 'Доступ запрещён.' : 'Не удалось загрузить статистику.' }, { status });
  }
}
