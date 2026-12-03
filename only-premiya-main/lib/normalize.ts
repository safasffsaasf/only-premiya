// Deliberately conservative: only case and whitespace variants are merged automatically.
export function normalizeCandidate(input:string){ return input.normalize('NFKC').trim().replace(/\s+/g,' ').toLocaleLowerCase('ru-RU'); }
export function cleanCandidate(input:string){ return input.normalize('NFKC').trim().replace(/\s+/g,' ').slice(0,180); }
