import { NextRequest, NextResponse } from 'next/server';
import { createHash, randomBytes } from 'crypto';
import { supabaseAdmin } from '@/lib/supabase-admin';
import { normalizeClassLabel, normalizeStudentValue, studentClasses } from '@/lib/students';

export const runtime = 'nodejs';
const hash = (value: string) => createHash('sha256').update(value).digest('hex');
const clean = (value: unknown) => String(value ?? '').normalize('NFKC').trim().replace(/\s+/g, ' ');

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
    const lastName = clean(body.lastName);
    const firstName = clean(body.firstName);
    const classLabel = normalizeClassLabel(clean(body.classLabel));
    if (lastName.length < 2 || lastName.length > 60 || firstName.length < 2 || firstName.length > 60 ||
        /[<>]/.test(lastName + firstName) || /https?:\/\//i.test(lastName + firstName)) {
      return NextResponse.json({ message: 'Проверь фамилию и имя.' }, { status: 400 });
    }

    if (!studentClasses.includes(classLabel as (typeof studentClasses)[number])) {
      return NextResponse.json({ message: 'Выбери класс из школьного списка.' }, { status: 400 });
    }
    const db = supabaseAdmin();
    const normalizedLast = normalizeStudentValue(lastName);
    const normalizedFirst = normalizeStudentValue(firstName);
    const { data: student, error: rosterError } = await db.from('student_roster')
      .select('last_name,first_name,class_label,grade')
      .eq('normalized_last_name', normalizedLast)
      .eq('normalized_first_name', normalizedFirst)
      .eq('class_label', classLabel)
      .maybeSingle();
    if (rosterError) throw rosterError;
    if (!student) return NextResponse.json({ message: 'Не нашли ученика с такими данными в школьном списке. Проверь фамилию, имя и класс.' }, { status: 404 });

    const personalCode = randomBytes(16).toString('hex').toUpperCase();
    const sessionToken = randomBytes(32).toString('base64url');
    const deviceToken = randomBytes(32).toString('base64url');
    const registrationKey = hash([student.last_name, student.first_name, student.class_label].map((v: string) => v.toLocaleLowerCase('ru-RU')).join('|'));

    const { data: participant, error } = await db.from('participants').insert({
      code_hash: hash(personalCode),
      first_name: student.first_name,
      last_name: student.last_name,
      grade: student.grade,
      class_label: student.class_label,
      registration_key: registrationKey,
      personal_code_issued_at: new Date().toISOString(),
      is_active: true,
    }).select('id').single();

    let participantId = participant?.id as string | undefined;
    if (error) {
      if (error.code !== '23505') throw error;
      // One-time code recovery for profiles created by the previous version,
      // which never showed the personal code to the student.
      const { data: legacy } = await db.from('participants').select('id')
        .eq('registration_key', registrationKey).is('personal_code_issued_at', null)
        .eq('is_active', true).maybeSingle();
      if (!legacy) return NextResponse.json({ message: 'Этот ученик уже зарегистрирован. Войди по персональному коду.' }, { status: 409 });
      const { data: updated, error: updateError } = await db.from('participants').update({
        code_hash: hash(personalCode), personal_code_issued_at: new Date().toISOString(),
      }).eq('id', legacy.id).is('personal_code_issued_at', null).select('id').maybeSingle();
      if (updateError) throw updateError;
      if (!updated) return NextResponse.json({ message: 'Код для этого профиля уже выдавался. Войди по нему.' }, { status: 409 });
      participantId = updated.id;
    }

    const { error: sessionError } = await db.from('participant_sessions').insert({
      participant_id: participantId,
      session_hash: hash(sessionToken),
      device_hash: hash(deviceToken),
      expires_at: new Date(Date.now() + 30 * 24 * 60 * 60 * 1000).toISOString(),
    });
    if (sessionError) {
      // Allow one-time legacy code recovery to be retried if session creation fails.
      await db.from('participants').update({ personal_code_issued_at: null }).eq('id', participantId);
      throw sessionError;
    }

    const response = NextResponse.json({ ok: true, code: personalCode });
    const secure = process.env.NODE_ENV === 'production';
    response.cookies.set('only_session', sessionToken, { httpOnly: true, secure, sameSite: 'lax', path: '/', maxAge: 60 * 60 * 24 * 30 });
    response.cookies.set('only_device', deviceToken, { httpOnly: true, secure, sameSite: 'lax', path: '/', maxAge: 60 * 60 * 24 * 365 });
    return response;
  } catch (error) {
    console.error('registration error', error);
    return NextResponse.json({ message: 'Не удалось завершить регистрацию. Попробуй позже.' }, { status: 500 });
  }
}
