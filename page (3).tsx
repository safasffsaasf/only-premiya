import Link from 'next/link';
import LoginForm from '@/components/LoginForm';

export default function LoginPage() {
  return (
    <main className="min-h-screen px-5 py-10">
      <div className="max-w-xl mx-auto">
        <Link href="/" className="text-xs tracking-widest text-[#d4af37]">← НА ГЛАВНУЮ</Link>
        <div className="text-center mt-14 mb-9">
          <div className="text-5xl">✦</div>
          <p className="text-[#d4af37] tracking-[.2em] text-xs mt-6">ПРЕМИЯ «ONLY» · 2026</p>
          <h1 className="serif gold-text text-3xl md:text-5xl font-bold mt-4">ВХОД УЧАСТНИКА</h1>
          <p className="muted mt-4 leading-7">Введи персональный код, который получил при регистрации.</p>
        </div>
        <LoginForm />
      </div>
    </main>
  );
}
