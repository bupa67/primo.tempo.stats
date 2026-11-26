import { Link, NavLink } from 'react-router-dom';
import { Timer, Trophy, GitCompareArrows, CalendarDays, BookOpenCheck, LayoutDashboard, Star } from 'lucide-react';

export default function Header({ status }: { status: any }) {
  const link = ({ isActive }: any) => `flex items-center gap-1.5 px-3 py-2 rounded-full text-[13px] font-semibold transition ${isActive ? 'bg-[#c8f04a] text-[#07301f]' : 'text-emerald-50/90 hover:bg-white/10'}`;
  return (
    <header className="pitch-lines text-white sticky top-0 z-40 shadow-lg shadow-emerald-950/20">
      <div className="max-w-7xl mx-auto px-4">
        <div className="flex items-center justify-between gap-3 py-3">
          <Link to="/" className="flex items-center gap-3 min-w-0">
            <span className="w-10 h-10 rounded-2xl bg-[#c8f04a] text-[#07301f] grid place-items-center font-display font-black text-lg shrink-0">45′</span>
            <span className="min-w-0">
              <span className="block font-display font-black tracking-tight text-lg leading-none truncate">PrimoTempo<span className="text-[#c8f04a]">.stats</span></span>
              <span className="block text-[11px] text-emerald-100/80 mt-1">Gol nel 1° tempo · dati API-Football</span>
            </span>
          </Link>
          <span className={`hidden sm:inline-flex items-center gap-2 text-[11px] font-bold px-3 py-1.5 rounded-full ${status?.hasApiKey ? 'bg-emerald-400 text-emerald-950' : 'bg-amber-300 text-amber-950'}`}>
            <span className="w-2 h-2 rounded-full bg-current" />
            {status ? (status.hasApiKey ? 'API LIVE · chiave sul server' : 'MODALITÀ DEMO · nessuna chiave') : 'Verifica stato…'}
          </span>
        </div>
        <nav className="flex gap-1.5 overflow-x-auto pb-3 -mx-1 px-1">
          <NavLink to="/" end className={link}><LayoutDashboard size={15}/> Panoramica</NavLink>
          <NavLink to="/classifica" className={link}><Trophy size={15}/> Top 1° Tempo</NavLink>
          <NavLink to="/partite" className={link}><CalendarDays size={15}/> Partite</NavLink>
          <NavLink to="/confronta" className={link}><GitCompareArrows size={15}/> Confronta</NavLink>
          <NavLink to="/preferiti" className={link}><Star size={15}/> Preferiti</NavLink>
          <NavLink to="/guida" className={link}><BookOpenCheck size={15}/> Guida API 🔑</NavLink>
          <span className="hidden md:flex items-center gap-1.5 ml-auto text-[11px] text-emerald-100/70 px-2"><Timer size={13}/> Focus: minuti 0–45</span>
        </nav>
      </div>
    </header>
  );
}
