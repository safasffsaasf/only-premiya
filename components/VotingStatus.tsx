'use client';
import { useEffect, useState } from 'react';
type Status = { closed: boolean; unavailable?: boolean; totalVotes?: number; eligibleParticipants?: number };
export default function VotingStatus() {
  const [status, setStatus] = useState<Status | null>(null);
  useEffect(() => {
    let active = true;
    const load = async () => {
      try { const response = await fetch('/api/public-status', { cache: 'no-store' }); const data = await response.json(); if (active) setStatus(data); }
      catch { if (active) setStatus({ closed: true, unavailable: true }); }
    };
    load(); const timer = setInterval(load, 30000);
    return () => { active = false; clearInterval(timer); };
  }, []);
  if (!status) return <span className="muted">ПРОВЕРЯЕМ СТАТУС…</span>;
  if (status.unavailable) return <span className="text-orange-300">СТАТУС ВРЕМЕННО НЕДОСТУПЕН</span>;
  return <span className={status.closed ? 'text-orange-300' : 'text-[#D4AF37]'}>{status.closed ? 'ГОЛОСОВАНИЕ ЗАВЕРШЕНО' : 'ГОЛОСОВАНИЕ ОТКРЫТО'}{typeof status.eligibleParticipants === 'number' && <span className="text-white/55"> · {status.eligibleParticipants} участников</span>}{typeof status.totalVotes === 'number' && <span className="text-white/55"> · {status.totalVotes} голосов</span>}</span>;
}
