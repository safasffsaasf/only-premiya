import Link from 'next/link';
import { nominations } from '@/lib/nominations';
import VotingStatus from '@/components/VotingStatus';

export default function Home() {
  return (
    <main className="min-h-screen relative overflow-hidden">
      <div className="absolute inset-0 pointer-events-none bg-[radial-gradient(ellipse_at_top,rgba(212,175,55,.10),transparent_55%)]" />
      <header className="relative z-10 max-w-7xl mx-auto px-5 py-7 flex justify-between items-center border-b border-white/10">
        <Link href="/" className="font-extrabold tracking-[.18em] text-sm gold-text">ПРЕМИЯ «ONLY»</Link>
        <div className="flex items-center gap-4"><Link href="/register" className="text-xs tracking-wide text-[#D4AF37] hover:text-white transition">РЕГИСТРАЦИЯ</Link><Link href="/admin" className="text-xs tracking-wide text-white/55 hover:text-[#D4AF37] transition">ОРГАНИЗАТОРАМ ↗</Link></div>
      </header>

      <section className="relative z-10 max-w-6xl mx-auto px-5 pt-20 md:pt-28 pb-20 text-center">
        <div className="inline-flex items-center gap-3 text-[#D4AF37] text-xs tracking-[.28em] font-bold mb-8"><span className="h-px w-9 bg-[#D4AF37]/60"/>ШКОЛЬНАЯ ПРЕМИЯ 2026<span className="h-px w-9 bg-[#D4AF37]/60"/></div>
        <div className="text-5xl md:text-6xl mb-7 text-[#D4AF37]">✦</div>
        <h1 className="serif font-bold leading-[.92] text-6xl sm:text-7xl md:text-9xl"><span className="text-white">ПРЕМИЯ</span><br/><span className="gold-text">«ONLY»</span></h1>
        <div className="mt-6 text-lg md:text-2xl font-semibold tracking-[.35em] text-white/75">2026</div>
        <p className="mt-8 text-sm md:text-base tracking-[.12em] text-white/75">ТВОЯ ШКОЛА. ТВОИ ЛЕГЕНДЫ. ТВОЙ ВЫБОР.</p>
        <p className="mt-5 text-xs md:text-sm tracking-[.12em] text-[#D4AF37]">РЕГИСТРАЦИЯ ДЛЯ КЛАССОВ 9–11</p>
        <p className="max-w-2xl mx-auto mt-7 text-sm md:text-base leading-7 text-white/55">Один год. Двенадцать номинаций. Сотни историй. И только один победитель.</p>
        <Link href="/register" className="btn-gold inline-flex items-center rounded-lg px-8 py-4 mt-10 text-xs md:text-sm tracking-[.12em]">ЗАРЕГИСТРИРОВАТЬСЯ И ГОЛОСОВАТЬ <span className="ml-4 text-lg">→</span></Link>

        <div className="grid grid-cols-3 gap-3 max-w-2xl mx-auto mt-16">
          <div className="panel rounded-xl p-4"><div className="gold-text text-2xl md:text-3xl font-extrabold">12</div><div className="text-[10px] md:text-xs muted mt-1 tracking-wider">НОМИНАЦИЙ</div></div>
          <div className="panel rounded-xl p-4"><div className="gold-text text-2xl md:text-3xl font-extrabold">1–21</div><div className="text-[10px] md:text-xs muted mt-1 tracking-wider">ДЕКАБРЯ</div></div>
          <div className="panel rounded-xl p-4"><div className="gold-text text-2xl md:text-3xl font-extrabold">2026</div><div className="text-[10px] md:text-xs muted mt-1 tracking-wider">ГОД ПРЕМИИ</div></div>
        </div>
        <div className="gold-line my-16"/>
        <div className="max-w-3xl mx-auto">
          <p className="text-[#D4AF37] text-xs tracking-[.22em] mb-4">ТВОЙ ГОЛОС РЕШАЕТ</p>
          <h2 className="serif text-3xl md:text-4xl mb-5">Время выбрать тех, кто стал легендой.</h2>
          <p className="muted leading-7 text-sm md:text-base">Каждый год в нашей школе происходят события, появляются новые герои и устанавливаются свои рекорды. Кто действительно достоин звания лучшего? Решать тебе. Выбирай фаворитов и стань частью премии «Only».</p>
        </div>
      </section>

      <section id="nominations" className="relative z-10 max-w-7xl mx-auto px-5 pb-24 scroll-mt-8">
        <div className="flex items-end justify-between mb-8"><div><p className="text-[#D4AF37] text-xs tracking-[.22em]">ВЫБОР УЧАСТНИКОВ</p><h2 className="serif text-3xl md:text-5xl mt-2">12 номинаций</h2></div><span className="muted text-xs">2026</span></div>
        <div className="grid sm:grid-cols-2 lg:grid-cols-3 gap-4">{nominations.map((n,i)=><Link key={n.slug} href={`/vote/${n.slug}`} className="panel rounded-xl p-6 group hover:glow hover:border-[#D4AF37]/70 transition-all duration-300"><div className="flex justify-between items-start"><span className="text-2xl">{n.icon}</span><span className="text-xs text-[#8C6A16] tracking-widest">{String(i+1).padStart(2,'0')}</span></div><h3 className="font-extrabold text-base md:text-lg mt-6 group-hover:gold-text transition-colors">{n.name}</h3><p className="muted text-sm leading-6 mt-2 min-h-12">{n.description}</p><div className="mt-6 pt-4 border-t border-white/10 flex justify-between items-center text-xs tracking-widest text-[#D4AF37]"><span>ОТДАТЬ ГОЛОС</span><span className="text-lg group-hover:translate-x-1 transition-transform">→</span></div></Link>)}</div>
      </section>
      <footer className="relative z-10 border-t border-white/10 py-8 text-center text-xs tracking-widest muted">ПРЕМИЯ «ONLY» · 2026</footer>
    </main>
  );
}
