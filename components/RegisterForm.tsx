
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
  const [done, setDone] = useState(false);
  const [personalCode, setPersonalCode] = useState('');

  async function submit(e: React.FormEvent<HTMLFormElement>) {
    e.preventDefault();
    setError('');
    setLoading(true);

    try {
      const response = await fetch('/api/register', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ lastName, firstName, classLabel })
      });

      const data = await response.json();

      if (!response.ok) {
        throw new Error(data.message || 'Не удалось зарегистрироваться.');
      }

      setPersonalCode(data.code || '');
      setDone(true);
    } catch (err) {
      setError(
        err instanceof Error ? err.message : 'Ошибка регистрации.'
      );
    } finally {
      setLoading(false);
    }
  }

  if (done) {
    return (
      <div className="panel glow rounded-2xl p-8 text-center">
        <div className="text-5xl mb-4">✦</div>

        <h2 className="gold-text serif text-3xl font-bold">
          РЕГИСТРАЦИЯ ПРОШЛА УСПЕШНО!
        </h2>

        <p className="muted mt-3">
          Сохрани персональный код. Он понадобится для повторного входа.
        </p>

        {personalCode && (
          <div className="mt-6 rounded-xl border border-[#d4af37] p-4">
            <p className="text-xs muted mb-2">
              ТВОЙ ПЕРСОНАЛЬНЫЙ КОД
            </p>

            <p className="text-lg font-bold tracking-widest break-all">
              {personalCode}
            </p>

            <button
              type="button"
              className="btn-gold rounded-xl px-5 py-3 mt-4"
              onClick={() => navigator.clipboard.writeText(personalCode)}
            >
              СКОПИРОВАТЬ КОД
            </button>
          </div>
        )}

        <Link
          className="btn-gold inline-flex rounded-xl px-7 py-4 mt-6"
          href="/#nominations"
        >
          ПЕРЕЙТИ К НОМИНАЦИЯМ
        </Link>
      </div>
    );
  }

  return (
    <form
      onSubmit={submit}
      className="panel rounded-2xl p-6 md:p-8 space-y-5"
    >
      <div>
        <label
          className="block text-sm text-[#d4af37] mb-2"
          htmlFor="last-name"
        >
          ФАМИЛИЯ
        </label>

        <input
          id="last-name"
          className="input"
          value={lastName}
          onChange={e => setLastName(e.target.value)}
          placeholder="Введи фамилию"
          autoComplete="family-name"
          required
          minLength={2}
          maxLength={60}
        />
      </div>

      <div>
        <label
          className="block text-sm text-[#d4af37] mb-2"
          htmlFor="first-name"
        >
          ИМЯ
        </label>

        <input
          id="first-name"
          className="input"
          value={firstName}
          onChange={e => setFirstName(e.target.value)}
          placeholder="Введи имя"
          autoComplete="given-name"
          required
          minLength={2}
          maxLength={60}
        />
      </div>

      <div>
        <label
          className="block text-sm text-[#d4af37] mb-2"
          htmlFor="class-label"
        >
          КЛАСС
        </label>

        <select
          id="class-label"
          className="input"
          value={classLabel}
          onChange={e => setClassLabel(e.target.value)}
          required
        >
          <option value="">Выбери класс</option>

          {studentClasses.map(className => (
            <option key={className} value={className}>
              {className}
            </option>
          ))}
        </select>
      </div>

      <p className="text-xs muted">
        Введи фамилию и имя точно так, как они указаны в школьном списке.
        Зарегистрироваться можно только один раз.
      </p>

      {error && (
        <p role="alert" className="text-sm text-orange-300">
          {error}
        </p>
      )}

      <button
        type="submit"
        disabled={loading}
        className="btn-gold w-full rounded-xl py-4 disabled:opacity-50"
      >
        {loading ? 'РЕГИСТРИРУЕМ…' : 'ЗАРЕГИСТРИРОВАТЬСЯ'}
      </button>

      <p className="text-center text-sm muted">
        Уже зарегистрирован?{' '}
        <Link href="/login" className="text-[#d4af37] underline">
          Войти по коду
        </Link>
      </p>
    </form>
  );
}
