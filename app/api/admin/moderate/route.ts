import { normalizeCandidate } from '@/lib/normalize';
import { NextResponse } from 'next/server';
import { requireAdmin } from '@/lib/admin-auth';

export async function POST(req: Request) {
  try {
    const { user, db } = await requireAdmin();
    const body = await req.json();
    const action = String(body.action || '');
    let details: Record<string, unknown> = { action };

    if (action === 'rename' || action === 'approve' || action === 'delete') {
      const { data: candidate, error: candidateError } = await db.from('candidates')
        .select('id,nomination_id,nominations(selection_mode)')
        .eq('id', body.id).single();
      if (candidateError || !candidate) throw new Error('Кандидат не найден.');
      const mode = (candidate as any).nominations?.selection_mode;
      if (mode === 'fixed') throw new Error('Утверждённый список этой номинации нельзя редактировать.');

      if (action === 'rename') {
        const name = String(body.name || '').normalize('NFKC').trim().replace(/\s+/g, ' ');
        if (name.length < 2 || name.length > 180 || /[<>]/.test(name)) throw new Error('Название должно содержать от 2 до 180 символов.');
        const { error } = await db.from('candidates').update({ display_name: name, normalized_name: normalizeCandidate(name) }).eq('id', body.id);
        if (error) throw error;
        details = { action, id: body.id, name };
      } else if (action === 'approve') {
        if (typeof body.approved !== 'boolean') throw new Error('Некорректный статус модерации.');
        const { error } = await db.from('candidates').update({ is_approved: body.approved }).eq('id', body.id);
        if (error) throw error;
        details = { action, id: body.id, approved: Boolean(body.approved) };
      } else {
        const { data, error } = await db.rpc('admin_delete_candidate', { p_id: body.id });
        if (error) throw error;
        details = { action, id: body.id, result: data };
      }
    } else if (action === 'merge') {
      const from = String(body.from || '');
      const to = String(body.to || '');
      if (!from || !to || from === to) throw new Error('Выбери два разных варианта.');
      const { data, error } = await db.rpc('admin_merge_candidates', { p_from: from, p_to: to });
      if (error) throw error;
      details = { action, from, to, result: data };
    } else if (action === 'toggle-nomination') {
      if (typeof body.open !== 'boolean') throw new Error('Некорректный статус номинации.');
      const { error } = await db.from('nominations').update({ is_open: body.open }).eq('id', body.id);
      if (error) throw error;
      details = { action, id: body.id, open: Boolean(body.open) };
    } else if (action === 'close-voting') {
      if (typeof body.closed !== 'boolean') throw new Error('Некорректный статус голосования.');
      const { error } = await db.from('settings').upsert({ key: 'voting_closed', value: body.closed });
      if (error) throw error;
      details = { action, closed: Boolean(body.closed) };
    } else {
      return NextResponse.json({ message: 'Неизвестное действие.' }, { status: 400 });
    }

    const { error: auditError } = await db.from('audit_log').insert({ admin_id: user.id, action, details });
    if (auditError) throw auditError;
    return NextResponse.json({ ok: true });
  } catch (error) {
    const message = error instanceof Error ? error.message : 'Ошибка';
    const status = ['UNAUTHORIZED', 'FORBIDDEN'].includes(message) ? 401 : 400;
    return NextResponse.json({ message: status === 401 ? 'Доступ запрещён.' : message }, { status });
  }
}
