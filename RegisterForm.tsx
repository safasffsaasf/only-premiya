'use client';

import { useState } from 'react';
import Link from 'next/link';
import { studentClasses } from '@/lib/students';

export default function RegisterForm() {
  const [lastName, setLastName] = useState('');
  const [firstName, setFirstName] = useState('');
  const [classLabel, setClassLabel] = useState('');
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState('');
  const [personalCode, setPersonalCode] = useState('');

  async function submit(event: React.FormEvent<HTMLFormElement>) {
    event.preventDefault();
    setError('');
    setLoading(true);
    try {
      const response = await fetch('/api/register', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ lastName, firstName, classLabel }),
      });
      const data = await response.json();
      if (!response.ok) throw new Error(data.message || 'Не удалось зарегистрироваться.');
      if (!data.code) throw new Error('Профиль создан, но код не получен. Обратись к организатору и не регистрируйся повторно.');
      setPersonalCode(data.code);
    } catch (caught) {
      setError(caught instanceof Error ? caught.message : 'Ошибка регистрации.');
    } finally {
      setLoading(false);
    }
  }

  if (personalCode) {
    return (
      <div className="panel glow rounded-2xl p-8 text-center">
        <div className="text-5xl mb-4">✦</div>
        <h2 className="gold-text serif text-3xl font-bold">РЕГИСТРАЦИЯ ПРОШЛА УСПЕШНО!</h2>
        <p className="muted mt-3">Сохрани этот код. Он понадобится для входа с другого браузера или после очистки cookies.</p>
        <div className="mt-6 rounded-xl border border-[#d4af37] p-4">
          <p className="text-xs muted mb-2">ТВОЙ ПЕРСОНАЛЬНЫЙ КОД</p>
          <p className="text-lg font-bold tracking-widest break-all select-all">{personalCode}</p>
          <button type="button" className="btn-gold rounded-xl px-5 py-3 mt-4"
            onClick={() => navigator.clipboard?.writeText(personalCode)}>
            СКОПИРОВАТЬ КОД
          </button>
        </div>
        <Link className="btn-gold inline-flex rounded-xl px-7 py-4 mt-6" href="/#nominations">ПЕРЕЙТИ К НОМИНАЦИЯМ</Link>
      </div>
    );
  }

  return (
    <form onSubmit={submit} className="panel rounded-2xl p-6 md:p-8 space-y-5">
      <div>
        <label className="block text-sm text-[#d4af37] mb-2" htmlFor="last-name">ФАМИЛИЯ</label>
        <input id="last-name" className="input w-full" value={lastName} onChange={event => setLastName(event.target.value)}
          placeholder="Введи фамилию" autoComplete="family-name" required minLength={2} maxLength={60} />
      </div>
      <div>
        <label className="block text-sm text-[#d4af37] mb-2" htmlFor="first-name">ИМЯ</label>
        <input id="first-name" className="input w-full" value={firstName} onChange={event => setFirstName(event.target.value)}
          placeholder="Введи имя" autoComplete="given-name" required minLength={2} maxLength={60} />
      </div>
      <div>
        <label className="block text-sm text-[#d4af37] mb-2" htmlFor="class-label">КЛАСС</label>
        <select id="class-label" className="input w-full" value={classLabel} onChange={event => setClassLabel(event.target.value)} required>
          <option value="">Выбери класс</option>
          {studentClasses.map(value => <option key={value} value={value}>{value}</option>)}
        </select>
      </div>
      <p className="text-xs muted">Введи данные точно по школьному списку. Зарегистрироваться можно только один раз.</p>
      {error && <p role="alert" className="text-sm text-orange-300">{error}</p>}
      <button type="submit" disabled={loading} className="btn-gold w-full rounded-xl py-4 disabled:opacity-50">
        {loading ? 'РЕГИСТРИРУЕМ…' : 'ЗАРЕГИСТРИРОВАТЬСЯ'}
      </button>
      <p className="text-center text-sm muted">Уже зарегистрирован? <Link href="/login" className="text-[#d4af37] underline">Войти по коду</Link></p>
    </form>
  );
}
