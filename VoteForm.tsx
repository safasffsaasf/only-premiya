'use client';
import { useState } from 'react';
import Link from 'next/link';

type Props = { slug: string; kind: string; options?: readonly string[] };
export default function VoteForm({ slug, kind, options }: Props) {
  const [candidate,setCandidate]=useState(''); const [state,setState]=useState<'idle'|'loading'|'success'|'error'>('idle'); const [error,setError]=useState('');
  const isSchoolRoyal=slug==='king'||slug==='queen';
  const placeholder=isSchoolRoyal?'Китаев Иван 11А':kind==='class'?'Выбери класс':kind==='event'?'Опиши событие или ситуацию':'Выбери кандидата';
  const royalPattern=/^[А-ЯЁ][А-ЯЁа-яё-]+\s+[А-ЯЁ][А-ЯЁа-яё-]+\s+(?:9[АБВГН]|10[АБ]|11[АБ])$/i;
  function validRoyalCandidate(value:string){return royalPattern.test(value.normalize('NFKC').trim().replace(/\s+/g,' '));}
  async function submit(event:React.FormEvent){event.preventDefault();setError('');if(isSchoolRoyal&&!validRoyalCandidate(candidate)){setState('error');setError('Укажи данные строго по шаблону: Фамилия Имя КлассБуква. Например: Китаев Иван 11А. Голос не засчитан.');return;}setState('loading');try{const response=await fetch('/api/vote',{method:'POST',headers:{'Content-Type':'application/json'},body:JSON.stringify({slug,candidate})});const data=await response.json();if(!response.ok)throw new Error(data.message||'Не удалось отправить голос.');setState('success');}catch(caught){setError(caught instanceof Error?caught.message:'Ошибка отправки.');setState('error');}}
  if(state==='success')return <div className="panel glow rounded-2xl p-8 text-center"><div className="text-5xl mb-4">✦</div><h2 className="gold-text serif text-3xl font-bold">ТВОЙ ГОЛОС ПРИНЯТ!</h2><p className="muted mt-3">Ты стал частью истории премии «Only».</p></div>;
  return <form onSubmit={submit} className="panel rounded-2xl p-6 md:p-8 space-y-5">
    <div><label className="block text-sm text-[#d4af37] mb-2" htmlFor="candidate-choice">{options?'ВЫБЕРИ ВАРИАНТ':'ТВОЙ НОМИНАНТ'}</label>{options?<select id="candidate-choice" className="input" value={candidate} onChange={e=>setCandidate(e.target.value)} required><option value="">{placeholder}</option>{options.map(option=><option key={option} value={option}>{option}</option>)}</select>:<><input id="candidate-choice" className="input" value={candidate} onChange={e=>setCandidate(e.target.value)} placeholder={placeholder} required maxLength={180} aria-describedby={isSchoolRoyal?'royal-format-help':undefined}/>{isSchoolRoyal&&<p id="royal-format-help" className="text-xs muted mt-2">Формат: <strong className="text-[#d4af37]">Фамилия Имя КлассБуква</strong><br/>Пример: <strong className="text-[#d4af37]">Китаев Иван 11А</strong>. Если формат неверный, голос не будет принят.</p>}</>}</div>
    <p className="text-xs muted">Один зарегистрированный участник может отправить только один голос в каждой номинации.</p>
    {error&&<p role="alert" aria-live="polite" className="text-sm text-orange-300">{error}</p>}
    <button disabled={state==='loading'} className="btn-gold w-full rounded-xl py-4 disabled:opacity-50">{state==='loading'?'ОТПРАВЛЯЕМ…':state==='error'?'ПОПРОБОВАТЬ ЕЩЁ РАЗ':'ОТПРАВИТЬ ГОЛОС'}</button>
    <p className="text-center text-xs muted">Нет профиля? <Link className="text-[#d4af37] underline" href="/register">Зарегистрируйся</Link> · <Link className="text-[#d4af37] underline" href="/login">Войти</Link></p>
  </form>;
}
