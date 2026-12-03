'use client';

import { useState } from 'react';

export default function LoginForm() {
  const [code, setCode] = useState('');
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState('');

  async function handleSubmit(e: React.FormEvent<HTMLFormElement>) {
    e.preventDefault();
    setError('');
    setLoading(true);

    try {
      const response = await fetch('/api/login', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ code: code.trim() }),
      });

      const data = await response.json();

      if (!response.ok) {
        throw new Error(data.message || 'Не удалось войти.');
      }

      window.location.href = '/vote';
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Ошибка входа.');
    } finally {
      setLoading(false);
    }
  }

  return (
    <form onSubmit={handleSubmit} className="space-y-5">
      <div>
        <label className="mb-2 block text-sm">ЛИЧНЫЙ КОД</label>
        <input
          value={code}
          onChange={(e) => setCode(e.target.value)}
          required
          autoComplete="off"
          className="w-full rounded-lg border border-white/20 bg-black/30 px-4 py-3 text-white"
          placeholder="Введи личный код"
        />
      </div>

      {error && <p className="text-sm text-red-400">{error}</p>}

      <button
        type="submit"
        disabled={loading}
        className="w-full rounded-lg bg-[#d4af37] px-5 py-3 font-semibold text-black disabled:opacity-50"
      >
        {loading ? 'ВХОД...' : 'ВОЙТИ'}
      </button>
    </form>
  );
}
