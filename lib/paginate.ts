import 'server-only';
/** Fetch every row in bounded pages, including when Supabase max_rows is below the requested page size. */
export async function fetchAllRows<T = any>(query: any, pageSize = 500): Promise<T[]> {
  const rows: T[] = [];
  let offset = 0;
  for (;;) {
    const { data, error, count } = await query.range(offset, offset + pageSize - 1);
    if (error) throw error;
    const page = (data || []) as T[];
    rows.push(...page);
    if (count !== null && count !== undefined) {
      if (rows.length >= count) return rows;
      if (page.length === 0) throw new Error('Не удалось полностью получить все записи из базы.');
      offset += page.length;
      continue;
    }
    if (page.length < pageSize) return rows;
    offset += page.length;
  }
}
