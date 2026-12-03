import { NextRequest, NextResponse } from 'next/server';
import { createHash } from 'crypto';
import { supabaseAdmin } from '@/lib/supabase-admin';
import { cleanCandidate, normalizeCandidate } from '@/lib/normalize';
import { bySlug } from '@/lib/nominations';

export const runtime = 'nodejs';
const hash = (value: string) => createHash('sha256').update(value).digest('hex');

export async function POST(req: NextRequest) {
  try {
    const session = req.cookies.get('only_session')?.value;
    const device = req.cookies.get('only_device')?.value;
    if (!session || session.length < 32 || !device || device.length < 32) {
      return NextResponse.json({ message: 'Войди по персональному коду, чтобы голосовать.' }, { status: 401 });
    }

    const origin = req.headers.get('origin');
    const host = req.headers.get('x-forwarded-host') || req.headers.get('host');
    if (origin && host) {
      let originHost = '';
      try { originHost = new URL(origin).host; } catch { return NextResponse.json({ message: 'Запрос отклонён.' }, { status: 403 }); }
      if (originHost !== host) return NextResponse.json({ message: 'Запрос отклонён.' }, { status: 403 });
    }
    const length = Number(req.headers.get('content-length') || 0);
    if (length > 4096) return NextResponse.json({ message: 'Слишком большой запрос.' }, { status: 413 });

    const body = await req.json();
    const slug = String(body.slug || '');
    const candidate = cleanCandidate(String(body.candidate || ''));
    const nomination = bySlug(slug);
    if (!nomination || candidate.length < 2) return NextResponse.json({ message: 'Проверь выбранный вариант.' }, { status: 400 });
    if (/https?:\/\//i.test(candidate) || /[<>]/.test(candidate)) return NextResponse.json({ message: 'Ссылки и разметка не принимаются.' }, { status: 400 });
    if ((slug === 'king' || slug === 'queen') && !/^[А-ЯЁ][А-ЯЁа-яё-]+ [А-ЯЁ][А-ЯЁа-яё-]+ (?:9[АБВГН]|10[АБ]|11[АБ])$/i.test(candidate)) {
      return NextResponse.json({ message: 'Кандидаты в «Короля» и «Королеву» должны быть из 9–11 классов. Формат: Фамилия Имя КлассБуква.' }, { status: 400 });
    }
    if ('options' in nomination && nomination.options && !nomination.options.some(option => normalizeCandidate(option) === normalizeCandidate(candidate))) {
      return NextResponse.json({ message: 'Выбери один из предложенных вариантов.' }, { status: 400 });
    }

    const rateSecret = process.env.RATE_LIMIT_SECRET;
    if (!rateSecret || rateSecret.length < 32) throw new Error('RATE_LIMIT_SECRET must be configured with at least 32 characters');
    const forwarded = req.headers.get('x-vercel-forwarded-for') || req.headers.get('x-real-ip') || req.headers.get('x-forwarded-for') || 'unknown';
    const ip = forwarded.split(',')[0].trim();
    const ipHash = hash(`${rateSecret}:${ip}`);

    const db = supabaseAdmin();
    const { data, error } = await db.rpc('submit_award_vote', {
      p_code_hash: hash(session),
      p_slug: slug,
      p_candidate: candidate,
      p_normalized: normalizeCandidate(candidate),
      p_device_hash: hash(device),
      p_ip_hash: ipHash,
    });
    if (error) throw error;
    if (!data?.ok) {
      const messages: Record<string, string> = {
        INVALID_CODE: 'Сессия не найдена или истекла. Войди по персональному коду ещё раз.',
        NOT_ELIGIBLE: 'Голосовать могут зарегистрированные ученики 1–11 классов.',
        ALREADY_VOTED: 'Ты уже отдал голос в этой номинации.',
        DEVICE_ALREADY_VOTED: 'С этого браузера голос в этой номинации уже отправлен.',
        NOMINATION_CLOSED: 'Эта номинация закрыта.',
        VOTING_CLOSED: 'Голосование завершено.',
        UNKNOWN_NOMINATION: 'Номинация не найдена.',
        INVALID_CANDIDATE: 'Выбери один из предложенных вариантов.',
        INVALID_ROYAL_FORMAT: 'Кандидаты в «Короля» и «Королеву» должны быть из 9–11 классов.',
        RATE_LIMITED: 'Слишком много попыток. Подожди минуту и попробуй снова.',
        INVALID_REQUEST: 'Некорректный запрос.',
      };
      return NextResponse.json({ message: messages[data.error] || 'Голос не принят.' }, { status: data.error === 'RATE_LIMITED' ? 429 : 409 });
    }
    return NextResponse.json({ ok: true });
  } catch (error) {
    console.error('vote route error', error);
    return NextResponse.json({ message: 'Временная ошибка сервера. Попробуй позже.' }, { status: 500 });
  }
}
