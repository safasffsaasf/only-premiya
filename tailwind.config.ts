import type { Config } from 'tailwindcss';
export default { content: ['./app/**/*.{ts,tsx}', './components/**/*.{ts,tsx}'], theme: { extend: { colors: { ink:'#080808', gold:'#D4AF37', orange:'#FF7518', deepgold:'#8C6A16' }, boxShadow: { gold:'0 0 32px #D4AF3733' } } }, plugins: [] } satisfies Config;
