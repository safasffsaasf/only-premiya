'use client';
import { useState } from 'react';
import Link from 'next/link';

const classes = ['9А','9Б','9В','9Г','10А','10Б','11А','11Б'];
export default function RegisterForm() {
  const [lastName,setLastName]=useState(''); const [firstName,setFirstName]=useState(''); const [classLabel,setClassLabel]=useState('');
  const [loading,setLoading]=useState(false); const [error,setError]=useState(''); const [done,setDone]=useState(false);
  async function submit(e:React.FormEvent){e.preventDefault();setError('');setLoading(true);
    try { const res=await fetch('/api/register',{method:'POST',headers:{'Content-Type':'application/json'},body:JSON.stringify({lastName,firstName,classLabel})}); const data=await res.json(); if(!res.ok) throw new Error(data.message||'Не удалось зарегистрироваться.'); setDone(true); }
    catch(err){setError(err instanceof Error?err.message:'Ошибка регистрации.');} finally{setLoading(false);}
  }
  if(done) return <div className="panel glow rounded-2xl p-8 text-center"><div className="text-5xl mb-4">✦</div><h2 className="gold-text serif text-3xl font-bold">РЕГИСТРАЦИЯ ПРОШЛА УСПЕШНО!</h2><p className="muted mt-3">Теперь ты можешь участвовать во всех номинациях премии ONLY.</p><Link className="btn-gold inline-flex rounded-xl px-7 py-4 mt-6" href="/#nominations">ПЕРЕЙТИ К НОМИНАЦИЯМ</Link></div>;
  return <form onSubmit={submit} className="panel rounded-2xl p-6 md:p-8 space-y-5">
    <div><label className="block text-sm text-[#d4af37] mb-2" htmlFor="last-name">ФАМИЛИЯ</label><input id="last-name" className="input" value={lastName} onChange={e=>setLastName(e.target.value)} placeholder="Введи фамилию" autoComplete="family-name" required minLength={2} maxLength={60}/></div>
    <div><label className="block text-sm text-[#d4af37] mb-2" htmlFor="first-name">ИМЯ</label><input id="first-name" className="input" value={firstName} onChange={e=>setFirstName(e.target.value)} placeholder="Введи имя" autoComplete="given-name" required minLength={2} maxLength={60}/></div>
    <div><label className="block text-sm text-[#d4af37] mb-2" htmlFor="class-label">КЛАСС</label><select id="class-label" className="input" value={classLabel} onChange={e=>setClassLabel(e.target.value)} required><option value="">Выбери класс</option>{classes.map(c=><option key={c} value={c}>{c}</option>)}</select></div>
    <p className="text-xs muted">Один профиль на сочетание фамилии, имени и класса. Повторная регистрация с теми же данными будет отклонена.</p>
    {error&&<p role="alert" className="text-sm text-orange-300">{error}</p>}
    <button disabled={loading} className="btn-gold w-full rounded-xl py-4 disabled:opacity-50">{loading?'РЕГИСТРИРУЕМ…':'ЗАРЕГИСТРИРОВАТЬСЯ'}</button>
  </form>;
}
