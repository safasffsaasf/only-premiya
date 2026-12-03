import { NextRequest, NextResponse } from 'next/server';
import { createHash, randomBytes } from 'crypto';
import { supabaseAdmin } from '@/lib/supabase-admin';

export const runtime = 'nodejs';
const hash = (value: string) => createHash('sha256').update(value).digest('hex');

export async function POST(req: NextRequest) {
  try {
    const origin = req.headers.get('origin');
    const host = req.headers.get('x-forwarded-host') || req.headers.get('host');
    if (origin && host) {
      let originHost = '';
      try { originHost = new URL(origin).host; } catch { return NextResponse.json({ message: 'Запрос отклонён.' }, { status: 403 }); }
      if (originHost !== host) return NextResponse.json({ message: 'Запрос отклонён.' }, { status: 403 });
    }

    const body = await req.json();
    const code = String(body.code ?? '').replace(/\s+/g, '').toUpperCase();
    if (!/^[A-F0-9]{32}$/.test(code)) return NextResponse.json({ message: 'Введи персональный код из 32 символов.' }, { status: 400 });

    const db = supabaseAdmin();
    const { data: participant, error } = await db.from('participants')
      .select('id').eq('code_hash', hash(code)).eq('is_active', true).maybeSingle();
    if (error) throw error;
    if (!participant) return NextResponse.json({ message: 'Профиль по этому коду не найден или отключён.' }, { status: 401 });

    const sessionToken = randomBytes(32).toString('base64url');
    const existingDevice = req.cookies.get('only_device')?.value;
    const deviceToken = existingDevice && existingDevice.length >= 32 ? existingDevice : randomBytes(32).toString('base64url');
    const { error: sessionError } = await db.from('participant_sessions').insert({
      participant_id: participant.id,
      session_hash: hash(sessionToken),
      device_hash: hash(deviceToken),
      expires_at: new Date(Date.now() + 30 * 24 * 60 * 60 * 1000).toISOString(),
    });
    if (sessionError) throw sessionError;

    const response = NextResponse.json({ ok: true });
    const secure = process.env.NODE_ENV === 'production';
    response.cookies.set('only_session', sessionToken, { httpOnly: true, secure, sameSite: 'lax', path: '/', maxAge: 60 * 60 * 24 * 30 });
    response.cookies.set('only_device', deviceToken, { httpOnly: true, secure, sameSite: 'lax', path: '/', maxAge: 60 * 60 * 24 * 365 });
    return response;
  } catch (error) {
    console.error('login error', error);
    return NextResponse.json({ message: 'Не удалось выполнить вход. Попробуй позже.' }, { status: 500 });
  }
}
