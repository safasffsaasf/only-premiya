'use client';
import Link from 'next/link';
import { useEffect, useMemo, useState } from 'react';

type Winner = { name: string; votes: number; approved: boolean };
type Row = { id: string; title: string; ranked: Winner[]; total: number };

export default function Live() {
  const [rows, setRows] = useState<Row[]>([]);
  const [index, setIndex] = useState(-1);
  const [show, setShow] = useState(false);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState('');
  const current = rows[index];
  const winners = useMemo(() => {
    const ranked = (current?.ranked || []).filter(item => item.approved);
    if (!ranked.length) return [];
    const max = ranked[0].votes;
    return max > 0 ? ranked.filter(item => item.votes === max) : [];
  }, [current]);

  async function load() {
    const [statsResponse, settingsResponse] = await Promise.all([
      fetch('/api/admin/stats', { cache: 'no-store' }),
      fetch('/api/admin/settings', { cache: 'no-store' }),
    ]);
    if (!statsResponse.ok || !settingsResponse.ok) {
      setError('Для управления церемонией сначала войди в панель организатора на этом устройстве.');
      return;
    }
    const stats = await statsResponse.json();
    const settings = await settingsResponse.json();
    setRows(stats.nominations || []);
    const savedIndex = Number(settings.live_reveal_index ?? -1);
    setIndex(savedIndex >= 0 && savedIndex < (stats.nominations || []).length ? savedIndex : -1);
    setError('');
  }

  useEffect(() => { load(); }, []);

  async function setIndexAndPersist(nextIndex: number) {
    if (!rows.length) return;
    const safeIndex = Math.max(-1, Math.min(rows.length - 1, nextIndex));
    setBusy(true); setError('');
    const response = await fetch('/api/admin/settings', {
      method: 'POST', headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ action: 'reveal', index: safeIndex }),
    });
    const data = await response.json().catch(() => ({}));
    setBusy(false);
    if (!response.ok) { setError(data.message || 'Не удалось сохранить выбор номинации.'); return; }
    setIndex(safeIndex); setShow(false);
  }

  function confetti() {
    return Array.from({ length: 55 }, (_, i) => <i key={i} className="absolute top-0 w-1.5 h-3 bg-[#d4af37] animate-bounce" style={{ left: `${(i * 37) % 100}%`, animationDelay: `${(i % 9) * .12}s`, transform: `rotate(${i * 19}deg)` }} />);
  }

  if (error && !rows.length) return <main className="min-h-screen flex items-center justify-center p-6 text-center"><div className="panel rounded-2xl p-8 max-w-lg"><h1 className="serif text-3xl gold-text">ПРЕМИЯ «ONLY»</h1><p className="muted mt-5">{error}</p><Link href="/admin" className="btn-gold inline-block rounded-lg px-6 py-3 mt-6">ОТКРЫТЬ ВХОД ОРГАНИЗАТОРА</Link></div></main>;

  return <main className="min-h-screen relative overflow-hidden bg-[#050505] flex flex-col items-center justify-center text-center p-5"><div className="absolute inset-0 dust"/><div className="relative z-10 w-full max-w-5xl">
    <p className="tracking-[.4em] text-xs text-[#d4af37]">ЦЕРЕМОНИЯ НАГРАЖДЕНИЯ · 2026</p><h1 className="serif text-5xl md:text-8xl gold-text font-bold mt-5">ПРЕМИЯ<br/>«ONLY»</h1>
    {index < 0 || !current ? <><p className="text-white/70 tracking-[.3em] mt-8">ЦЕРЕМОНИЯ НАЧИНАЕТСЯ</p><button disabled={busy || !rows.length} onClick={() => setIndexAndPersist(0)} className="btn-gold rounded-full px-9 py-4 mt-10">НАЧАТЬ ЦЕРЕМОНИЮ</button></> : <>
      <p className="text-[#d4af37] tracking-[.35em] text-xs mt-14">СЛЕДУЮЩАЯ НОМИНАЦИЯ</p><h2 className="serif text-3xl md:text-6xl mt-5">{current.title}</h2>
      {!show ? <><p className="text-2xl md:text-4xl serif mt-20 text-white/80">И ПОБЕДИТЕЛЕМ СТАНОВИТСЯ...</p><div className="text-6xl my-8 animate-pulse">♛</div><button className="btn-gold rounded-full px-10 py-4" onClick={() => setShow(true)}>ОТКРЫТЬ ПОБЕДИТЕЛЯ</button></> : <div className="relative mt-12 p-10 panel rounded-3xl glow overflow-hidden">{confetti()}<div className="text-6xl">🏆</div><p className="text-[#d4af37] tracking-[.3em] text-xs mt-5">{winners.length > 1 ? 'ПОБЕДИТЕЛИ ПРЕМИИ «ONLY»' : 'ПОБЕДИТЕЛЬ ПРЕМИИ «ONLY»'}</p>{winners.length ? winners.map(winner => <div key={winner.name}><h3 className="serif gold-text text-4xl md:text-7xl font-bold mt-5">{winner.name}</h3><p className="text-white/70 mt-2">{winner.votes} голосов</p></div>) : <h3 className="serif text-3xl mt-5">НЕТ ПОДТВЕРЖДЁННЫХ ГОЛОСОВ</h3>}<button className="btn-ghost rounded-full px-6 py-3 mt-8" onClick={() => setShow(false)}>ПОВТОРИТЬ ОБЪЯВЛЕНИЕ</button></div>}
      <div className="flex justify-center gap-3 mt-10"><button disabled={index === 0 || busy} className="btn-ghost rounded-full px-5 py-3 text-xs" onClick={() => setIndexAndPersist(index - 1)}>← НАЗАД</button><button disabled={index >= rows.length - 1 || busy} className="btn-gold rounded-full px-6 py-3 text-xs" onClick={() => setIndexAndPersist(index + 1)}>СЛЕДУЮЩАЯ НОМИНАЦИЯ →</button></div>
      <div className="flex justify-center gap-2 flex-wrap mt-8">{rows.map((row, i) => <button key={row.id} title={row.title} aria-label={`Перейти к номинации ${row.title}`} onClick={() => setIndexAndPersist(i)} className={`w-2.5 h-2.5 rounded-full ${i === index ? 'bg-[#ff7518]' : 'bg-[#8c6a16]'}`}/>)}</div>
    </>}
    {error && <p role="alert" className="text-orange-300 mt-5">{error}</p>}
  </div><div className="absolute bottom-5 right-5 flex gap-2"><Link href="/admin" className="btn-ghost rounded-lg px-3 py-2 text-xs">УПРАВЛЕНИЕ</Link><button className="btn-ghost rounded-lg px-3 py-2 text-xs" onClick={() => document.documentElement.requestFullscreen?.()}>⛶ НА ВЕСЬ ЭКРАН</button></div></main>;
}
