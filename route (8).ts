import { requireAdmin } from '@/lib/admin-auth';
import { fetchAllRows } from '@/lib/paginate';

export async function GET() {
  try {
    const { db } = await requireAdmin();
    const data = await fetchAllRows(db.from('votes')
      .select('created_at,nominations(title),candidates(display_name)', { count: 'exact' })
      .order('created_at', { ascending: true }).order('id', { ascending: true }));
    const quote = (value: unknown) => `"${String(value ?? '').replaceAll('"', '""')}"`;
    const lines = [
      ['Время', 'Номинация', 'Выбранный вариант'].map(quote).join(','),
      ...(data as any[]).map(row => [row.created_at, row.nominations?.title, row.candidates?.display_name].map(quote).join(',')),
    ];
    return new Response('\uFEFF' + lines.join('\r\n'), {
      headers: {
        'Content-Type': 'text/csv; charset=utf-8',
        'Content-Disposition': 'attachment; filename="only-premiya-results.csv"',
        'Cache-Control': 'private, no-store',
      },
    });
  } catch (error) {
    const message = error instanceof Error ? error.message : '';
    const status = message === 'UNAUTHORIZED' || message === 'FORBIDDEN' ? 401 : 500;
    return new Response(status === 401 ? 'Доступ запрещён.' : 'Ошибка экспорта.', { status });
  }
}
