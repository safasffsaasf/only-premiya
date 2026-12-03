
export const studentClasses = [
  '1А', '1Б', '1В', '1Г',
  '2А', '2Б', '2В', '2Г',
  '3А', '3Б', '3В', '3Г',
  '4А', '4Б', '4В', '4Г',
  '5А', '5Б', '5В', '5Г',
  '6А', '6Б', '6В', '6Г',
  '7А', '7Б', '7В', '7Г',
  '8А', '8Б', '8В', '8Г',
  '9А', '9Б', '9В', '9Г',
  '10А', '10Б',
  '11А', '11Б',
];

export function normalizeClassLabel(value: unknown): string {
  return String(value ?? '')
    .normalize('NFKC')
    .trim()
    .toLocaleUpperCase('ru-RU')
    .replace(/\s+/g, '');
}

export function normalizeStudentValue(value: unknown): string {
  return String(value ?? '')
    .normalize('NFKC')
    .trim()
    .replace(/\s+/g, ' ')
    .toLocaleLowerCase('ru-RU');
}
