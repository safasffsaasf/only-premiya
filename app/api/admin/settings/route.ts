import { NextResponse } from 'next/server';
import { requireAdmin } from '@/lib/admin-auth';

export async function GET() {
  try {
    const { db } = await requireAdmin();
    const { data, error } = await db.from('settings').select('key,value').in('key', ['voting_closes_at', 'live_reveal_index', 'voting_closed']);
    if (error) throw error;
    return NextResponse.json(Object.fromEntries((data || []).map(item => [item.key, item.value])), { headers: { 'Cache-Control': 'private, no-store' } });
  } catch {
    return NextResponse.json({ message: 'Доступ запрещён.' }, { status: 401 });
  }
}

export async function POST(req: Request) {
  try {
    const { db } = await requireAdmin();
    const body = await req.json();
    if (body.action === 'deadline') {
      const date = new Date(body.value);
      if (!Number.isFinite(date.getTime())) throw new Error('Укажи корректную дату окончания.');
      const { error } = await db.from('settings').upsert({ key: 'voting_closes_at', value: date.toISOString() });
      if (error) throw error;
    } else if (body.action === 'reveal') {
      const index = Number(body.index);
      if (!Number.isInteger(index) || index < -1 || index > 11) throw new Error('Некорректный номер номинации.');
      const { error } = await db.from('settings').upsert({ key: 'live_reveal_index', value: index });
      if (error) throw error;
    } else {
      throw new Error('Неизвестная настройка.');
    }
    return NextResponse.json({ ok: true });
  } catch (error) {
    const message = error instanceof Error ? error.message : 'Ошибка';
    const status = ['UNAUTHORIZED', 'FORBIDDEN'].includes(message) ? 401 : 400;
    return NextResponse.json({ message: status === 401 ? 'Доступ запрещён.' : message }, { status });
  }
}
