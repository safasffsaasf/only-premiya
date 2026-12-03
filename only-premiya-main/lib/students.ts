// Public-safe metadata only. Individual student names are stored in the private Supabase table.
export function normalizeStudentValue(value: string): string {
  return value.normalize('NFKC').toLocaleLowerCase('ru-RU').replace(/ё/g, 'е').replace(/[^а-яa-z0-9]/gi, '');
}

export function normalizeClassLabel(value: string): string {
  return value.normalize('NFKC').toLocaleUpperCase('ru-RU').replace(/\s+/g, '');
}

export const studentClasses = [
  "1А",
  "1Б",
  "1В",
  "1Н",
  "2А",
  "2Б",
  "2В",
  "2Н",
  "3А",
  "3Б",
  "3В",
  "3Н",
  "4А",
  "4Б",
  "4В",
  "4Г",
  "4Н",
  "5А",
  "5Б",
  "5В",
  "5Г",
  "5Н",
  "6А",
  "6Б",
  "6В",
  "6Н",
  "7А",
  "7Б",
  "7В",
  "7Г",
  "8А",
  "8Б",
  "8В",
  "8Г",
  "8Н",
  "9А",
  "9Б",
  "9В",
  "9Г",
  "9Н",
  "10А",
  "10Б",
  "11А",
  "11Б"
] as const;

export const royalClasses = studentClasses.filter(value => /^(9[АБВГН]|10[АБ]|11[АБ])$/.test(value));
