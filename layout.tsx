import './globals.css';import type {Metadata} from 'next';
export const metadata:Metadata={title:'Премия «Only» — 2026',description:'Школьная премия «Only». Твоя школа. Твои легенды. Твой выбор.'};
export default function RootLayout({children}:{children:React.ReactNode}){return <html lang="ru"><body>{children}</body></html>}
