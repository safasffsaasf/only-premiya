import { randomBytes, createHash } from 'node:crypto';
import { readFile, writeFile } from 'node:fs/promises';

const input = process.argv[2];
if (!input) {
  console.error('Использование: node scripts/generate-codes.mjs roster.csv');
  process.exit(1);
}
const content = await readFile(input, 'utf8');
const rows = content.replace(/^\uFEFF/, '').split(/\r?\n/).map(line => line.trim()).filter(Boolean);
if (rows.length < 2 || rows[0].toLowerCase() !== 'grade,class_label') {
  throw new Error('Первая строка должна быть grade,class_label; ниже — по одной строке на каждого ученика.');
}
const participants = rows.slice(1).map((line, index) => {
  const [gradeText, ...classParts] = line.split(',');
  const grade = Number(gradeText.trim());
  const classLabel = classParts.join(',').trim();
  if (![9, 10, 11].includes(grade) || !classLabel || classLabel.length > 20 || !new RegExp(`^${grade}\\s*[А-ЯЁA-Z]$`, 'i').test(classLabel)) {
    throw new Error(`Некорректная строка ${index + 2}: ${line}`);
  }
  const code = `ONLY-${randomBytes(16).toString('hex').toUpperCase()}`;
  const hash = createHash('sha256').update(code).digest('hex');
  return { code, grade, classLabel, hash };
});
const csv = ['code,grade,class_label', ...participants.map(p => `${p.code},${p.grade},"${p.classLabel.replaceAll('"', '""')}"`)].join('\n');
const sql = [
  '-- Сгенерировано локально. Запустите в Supabase SQL Editor один раз.',
  'insert into public.participants(code_hash, grade, class_label) values',
  participants.map(p => `('${p.hash}', ${p.grade}, '${p.classLabel.replaceAll("'", "''")}')`).join(',\n'),
  'on conflict (code_hash) do nothing;'
].join('\n');
await writeFile('only-participant-codes.csv', '\uFEFF' + csv, { mode: 0o600 });
await writeFile('only-participants.sql', sql, { mode: 0o600 });
console.log(`Создано кодов: ${participants.length}`);
console.log('Файлы only-participant-codes.csv и only-participants.sql сохранены в текущей папке.');
console.log('CSV содержит действующие секретные коды — храните его отдельно и не публикуйте.');
