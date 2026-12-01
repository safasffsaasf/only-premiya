'use client';
import { FormEvent, useEffect, useMemo, useState } from 'react';
import { supabaseBrowser } from '@/lib/supabase-browser';

type Candidate = { id: string; name: string; votes: number; approved: boolean; percent: number };
type Nomination = { id: string; slug: string; title: string; is_open: boolean; selection_mode: 'fixed' | 'free'; total: number; ranked: Candidate[] };
type Stats = { nominations: Nomination[]; totalVotes: number; participants: number; participantsVoted: number; uniqueCandidates: number; completionPercent: number; mostPopularNomination: string | null; mostCompetitiveNomination: string | null };

export default function Admin() {
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [stats, setStats] = useState<Stats | null>(null);
  const [error, setError] = useState('');
  const [busy, setBusy] = useState(false);
  const [deadline, setDeadline] = useState('');
  const [mergeTargets, setMergeTargets] = useState<Record<string, string>>({});
  const sb = useMemo(() => supabaseBrowser(), []);

  async function load() {
    const [statsResponse, settingsResponse] = await Promise.all([fetch('/api/admin/stats', { cache: 'no-store' }), fetch('/api/admin/settings', { cache: 'no-store' })]);
    if (!statsResponse.ok) { setStats(null); setError(statsResponse.status === 401 ? 'Войди под аккаунтом, которому организатор выдал права.' : 'Не удалось подключиться к панели. Проверь настройки базы.'); return; }
    setStats(await statsResponse.json()); setError('');
    if (settingsResponse.ok) {
      const settings = await settingsResponse.json();
      if (settings.voting_closes_at) {
        const date = new Date(settings.voting_closes_at);
        if (!Number.isNaN(date.getTime())) setDeadline(new Date(date.getTime() - date.getTimezoneOffset() * 60000).toISOString().slice(0, 16));
      } else setDeadline('');
    }
  }
  useEffect(() => {
    let alive = true;
    const refresh = async () => { if (alive) await load(); };
    refresh();
    const timer = setInterval(refresh, 7000);
    return () => { alive = false; clearInterval(timer); };
  }, []);

  async function login(event: FormEvent) {
    event.preventDefault(); setBusy(true); setError('');
    const { error: loginError } = await sb.auth.signInWithPassword({ email, password });
    setBusy(false);
    if (loginError) setError('Не удалось войти. Проверь почту и пароль.'); else await load();
  }
  async function act(body: Record<string, unknown>) {
    setBusy(true); setError('');
    const response = await fetch('/api/admin/moderate', { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify(body) });
    const data = await response.json().catch(() => ({}));
    setBusy(false);
    if (!response.ok) setError(data.message || 'Действие не выполнено.'); else await load();
  }
  async function saveDeadline() {
    if (!deadline) { setError('Укажи дату и время закрытия.'); return; }
    setBusy(true); setError('');
    const response = await fetch('/api/admin/settings', { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify({ action: 'deadline', value: new Date(deadline).toISOString() }) });
    const data = await response.json().catch(() => ({}));
    setBusy(false); if (!response.ok) setError(data.message || 'Не удалось сохранить дату.'); else await load();
  }

  if (!stats) return <main className="min-h-screen p-5 flex items-center justify-center"><form onSubmit={login} className="panel rounded-2xl p-8 w-full max-w-md space-y-4"><p className="gold-text text-xs tracking-[.3em]">ПРЕМИЯ «ONLY» / УПРАВЛЕНИЕ</p><h1 className="serif text-3xl">Вход организатора</h1><input className="input" type="email" placeholder="Электронная почта" value={email} onChange={event => setEmail(event.target.value)} required autoComplete="username"/><input className="input" type="password" placeholder="Пароль" value={password} onChange={event => setPassword(event.target.value)} required autoComplete="current-password"/>{error && <p role="alert" className="text-orange-300 text-sm">{error}</p>}<button className="btn-gold w-full rounded-xl py-3" disabled={busy}>{busy ? 'ПРОВЕРКА…' : 'ВОЙТИ'}</button><p className="muted text-xs">Доступ разрешён только аккаунтам, добавленным в список организаторов.</p></form></main>;

  return <main className="min-h-screen max-w-7xl mx-auto p-5 md:p-8">
    <div className="flex flex-wrap justify-between gap-4 items-center"><div><p className="gold-text text-xs tracking-[.3em]">ПРЕМИЯ «ONLY» / УПРАВЛЕНИЕ</p><h1 className="serif text-3xl md:text-5xl mt-2">Панель организатора</h1><p className="muted text-xs mt-2">Статистика обновляется каждые 7 секунд.</p></div><div className="flex gap-2"><a className="btn-ghost rounded-lg px-4 py-2 text-xs" href="/live">РЕЖИМ ЦЕРЕМОНИИ</a><button className="btn-ghost rounded-lg px-4 py-2 text-xs" onClick={async () => { await sb.auth.signOut(); setStats(null); }}>ВЫЙТИ</button></div></div>
    <div className="grid grid-cols-2 lg:grid-cols-5 gap-3 my-8">{[['ГОЛОСА', stats.totalVotes], ['УЧАСТНИКИ 9–11', stats.participants], ['УЖЕ ГОЛОСОВАЛИ', stats.participantsVoted], ['КАНДИДАТЫ', stats.uniqueCandidates], ['ЗАПОЛНЕНИЕ', `${stats.completionPercent}%`]].map(([label, value]) => <div className="panel rounded-xl p-5" key={String(label)}><p className="muted text-xs">{label}</p><p className="gold-text text-3xl font-extrabold mt-2">{value}</p></div>)}</div>
    <section className="panel rounded-xl p-5 mb-6"><h2 className="font-bold">Общая аналитика</h2><div className="grid sm:grid-cols-2 gap-3 mt-3 text-sm"><p className="muted">Самая активная номинация: <strong className="text-white">{stats.mostPopularNomination || 'Пока нет голосов'}</strong></p><p className="muted">Самая конкурентная: <strong className="text-white">{stats.mostCompetitiveNomination || 'Пока нет данных'}</strong></p></div></section>
    <section className="panel rounded-xl p-5 mb-6"><h2 className="font-bold">Управление голосованием</h2><div className="flex flex-wrap gap-3 mt-4"><a className="btn-ghost rounded-lg px-4 py-3 text-xs" href="/api/admin/export">СКАЧАТЬ РЕЗУЛЬТАТЫ CSV ↓</a><button disabled={busy} className="btn-ghost rounded-lg px-4 py-3 text-xs" onClick={() => { if (confirm('Полностью завершить голосование?')) act({ action: 'close-voting', closed: true }); }}>ЗАВЕРШИТЬ ГОЛОСОВАНИЕ</button><button disabled={busy} className="btn-ghost rounded-lg px-4 py-3 text-xs" onClick={() => act({ action: 'close-voting', closed: false })}>ОТКРЫТЬ ГОЛОСОВАНИЕ</button></div><div className="mt-5 flex flex-wrap items-end gap-3"><label className="text-xs muted">ДАТА И ВРЕМЯ АВТОМАТИЧЕСКОГО ЗАКРЫТИЯ (ВРЕМЯ БРАУЗЕРА)<input className="input mt-2" type="datetime-local" required value={deadline} onChange={event => setDeadline(event.target.value)}/></label><button disabled={busy} className="btn-gold rounded-lg px-5 py-3 text-xs" onClick={saveDeadline}>СОХРАНИТЬ ДАТУ</button></div></section>
    {error && <p role="alert" className="text-orange-300 mb-4">{error}</p>}
    <div className="space-y-4">{stats.nominations.map(nomination => <section key={nomination.id} className="panel rounded-xl p-5"><div className="flex flex-wrap justify-between gap-4 items-center"><div><h2 className="font-bold">{nomination.title}</h2><p className="muted text-xs mt-1">{nomination.total} голосов · {nomination.is_open ? 'Открыта' : 'Закрыта'} · {nomination.selection_mode === 'fixed' ? 'Утверждённый список' : 'Свободные предложения'}</p></div><button disabled={busy} className="btn-ghost rounded-lg px-3 py-2 text-xs" onClick={() => act({ action: 'toggle-nomination', id: nomination.id, open: !nomination.is_open })}>{nomination.is_open ? 'ЗАКРЫТЬ НОМИНАЦИЮ' : 'ОТКРЫТЬ НОМИНАЦИЮ'}</button></div>
      <div className="mt-5 space-y-5">{nomination.ranked.map((candidate, index) => <div key={candidate.id}><div className="flex justify-between gap-3 text-sm"><span>{index + 1}. {candidate.name} {!candidate.approved && <span className="text-orange-300 text-xs">· ожидает модерации</span>}</span><span className="text-[#d4af37] whitespace-nowrap">{candidate.votes} · {candidate.percent}%</span></div><div className="h-1.5 bg-white/10 rounded-full mt-2 overflow-hidden"><div className="h-full bg-gradient-to-r from-[#8c6a16] via-[#d4af37] to-[#ff7518]" style={{ width: `${candidate.percent}%` }}/></div>
        <div className="flex flex-wrap gap-3 mt-2">{!candidate.approved && <button disabled={busy} className="text-[10px] text-[#D4AF37]" onClick={() => act({ action: 'approve', id: candidate.id, approved: true })}>ОДОБРИТЬ</button>}{nomination.selection_mode === 'free' && <><button className="text-[10px] text-[#D4AF37]" onClick={() => { const name = prompt('Новое название варианта', candidate.name); if (name) act({ action: 'rename', id: candidate.id, name }); }}>ПЕРЕИМЕНОВАТЬ</button><button className="text-[10px] text-orange-300" onClick={() => { if (confirm('Удалить вариант и все связанные голоса?')) act({ action: 'delete', id: candidate.id }); }}>УДАЛИТЬ</button>{nomination.ranked.length > 1 && <><select className="bg-black border border-white/20 rounded px-2 py-1 text-[10px]" value={mergeTargets[candidate.id] || ''} onChange={event => setMergeTargets(old => ({ ...old, [candidate.id]: event.target.value }))}><option value="">Объединить с…</option>{nomination.ranked.filter(other => other.id !== candidate.id).map(other => <option key={other.id} value={other.id}>{other.name}</option>)}</select><button className="text-[10px] text-orange-300" onClick={() => { const target = mergeTargets[candidate.id]; if (target && confirm('Перенести голоса в выбранный вариант? При совпадающем голосе дубль будет удалён.')) act({ action: 'merge', from: candidate.id, to: target }); }}>ОБЪЕДИНИТЬ</button></>}</>}</div>
      </div>)}</div>
    </section>)}</div>
  </main>;
}
