'use client';

import { useState } from 'react';
import Link from 'next/link';
import { useRouter } from 'next/navigation';

export default function LoginForm() {
  const [code, setCode] = useState('');
  const [error, setError] = useState('');
  const [loading, setLoading] = useState(false);
  const router = useRouter();

  async function submit(event: React.FormEvent<HTMLFormElement>) {
    event.preventDefault();
    setError('');
    setLoading(true);
    try {
      const response = await fetch('/api/login', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ code }),
      });
      const data = await response.json();
      if (!response.ok) throw new Error(data.message || 'Не удалось войти.');
      router.push('/#nominations');
      router.refresh();
    } catch (caught) {
      setError(caught instanceof Error ? caught.message : 'Ошибка входа.');
    } finally {
      setLoading(false);
    }
  }

  return (
    <form onSubmit={submit} className="panel rounded-2xl p-6 md:p-8 space-y-5">
      <div>
        <label htmlFor="personal-code" className="block text-sm text-[#d4af37] mb-2">ПЕРСОНАЛЬНЫЙ КОД</label>
        <input id="personal-code" className="input w-full" value={code}
          onChange={event => setCode(event.target.value.toUpperCase())}
          placeholder="32 символа из твоей карточки" autoComplete="one-time-code"
          minLength={32} maxLength={32} required />
      </div>
      {error && <p role="alert" className="text-sm text-orange-300">{error}</p>}
      <button disabled={loading} className="btn-gold w-full rounded-xl py-4 disabled:opacity-50">
        {loading ? 'ВХОДИМ…' : 'ВОЙТИ'}
      </button>
      <p className="text-center text-sm muted">Ещё нет профиля? <Link href="/register" className="text-[#d4af37] underline">Зарегистрироваться</Link></p>
    </form>
  );
}
