import { useEffect, useRef, useState } from 'react';
import { Link } from 'react-router-dom';
import { RefreshCw, ShieldAlert, KeyRound, DatabaseBackup, ChevronUp, Check } from 'lucide-react';
import StatusBanner from '../components/StatusBanner';
import Classifica from './Classifica';
import { MiniBars, ProbBar } from '../components/Charts';
import { getJSON, fmtDateTime, type ApiStatus, type League, type Fixture, type HtRow } from '../lib/api';

// Menu a tendina personalizzato che si apre SEMPRE verso l'alto (drop-up):
// il riquadro sincronizzazione è in fondo alla pagina e il menu nativo verso
// il basso veniva coperto/tagliato dai contenuti sottostanti in alcuni browser.
function DropUp({ label, value, options, onPick }: { label: string; value: string; options: { value: string; label: string; sub?: string }[]; onPick: (v: string) => void }) {
  const [open, setOpen] = useState(false);
  const ref = useRef<HTMLDivElement>(null);
  useEffect(() => {
    if (!open) return;
    const onDoc = (e: MouseEvent) => { if (ref.current && !ref.current.contains(e.target as Node)) setOpen(false); };
    const onKey = (e: KeyboardEvent) => { if (e.key === 'Escape') setOpen(false); };
    document.addEventListener('mousedown', onDoc);
    document.addEventListener('keydown', onKey);
    return () => { document.removeEventListener('mousedown', onDoc); document.removeEventListener('keydown', onKey); };
  }, [open]);
  const current = options.find(o => o.value === value) || options[0];
  return (
    <div ref={ref} className="relative">
      <span className="text-[11px] font-semibold text-stone-500 block">{label}</span>
      <button type="button" aria-haspopup="listbox" aria-expanded={open} onClick={() => setOpen(o => !o)} className="mt-1 w-full sm:w-[320px] flex items-center justify-between gap-3 border border-emerald-800/30 rounded-xl px-3.5 py-3 bg-white text-left shadow-sm hover:border-emerald-600">
        <span><span className="block font-bold text-[14px] leading-tight">{current?.label}</span>{current?.sub && <span className="block text-[11px] text-stone-500 mt-0.5">{current.sub}</span>}</span>
        <ChevronUp size={18} className={`shrink-0 text-emerald-800 transition-transform ${open ? '' : 'rotate-180'}`} />
      </button>
      {open && (
        <ul role="listbox" className="absolute bottom-full left-0 mb-2 z-50 w-full sm:w-[320px] max-h-72 overflow-auto bg-white border border-emerald-900/20 rounded-xl shadow-2xl py-1.5">
          {options.map(o => { const active = o.value === value; return (
            <li key={o.value}><button type="button" role="option" aria-selected={active} onClick={() => { onPick(o.value); setOpen(false); }} className={`w-full flex items-center justify-between gap-2 px-3.5 py-2.5 text-left ${active ? 'bg-[#07301f] text-white' : 'hover:bg-emerald-50'}`}>
              <span><span className="block font-bold text-[13px] leading-tight">{o.label}</span>{o.sub && <span className={`block text-[10px] mt-0.5 ${active ? 'text-emerald-200' : 'text-stone-500'}`}>{o.sub}</span>}</span>
              {active && <Check size={16} className="shrink-0" />}
            </button></li> ); })}
        </ul>
      )}
    </div>
  );
}

export default function Home({ status, refreshStatus }: { status: ApiStatus|null; refreshStatus: ()=>void }) {
  const [rank, setRank] = useState<HtRow[]>([]); const [fixtures, setFixtures] = useState<Fixture[]>([]); const [leagues, setLeagues] = useState<League[]>([]);
  const [syncLeague, setSyncLeague] = useState('135'); const [syncSeason, setSyncSeason] = useState(2024); const [force, setForce] = useState(false);
  const [syncMsg, setSyncMsg] = useState<any>(null); const [syncing, setSyncing] = useState(false);
  useEffect(()=>{ getJSON<any>('/api/rankings?league_id=all&scope=all&sort=pct_over05&min_played=8').then(d=>setRank(d.rows)).catch(()=>{}); getJSON<Fixture[]>('/api/fixtures?type=upcoming').then(setFixtures).catch(()=>{}); getJSON<League[]>('/api/leagues').then(setLeagues).catch(()=>{}); }, []);
  const avg = rank.length ? Math.round(rank.reduce((a,r)=>a+r.pct_over05,0)/rank.length*10)/10 : 0;
  const sync = async () => { setSyncing(true); setSyncMsg(null);
    try { const r = await fetch('/api/sync', {method:'POST', headers:{'Content-Type':'application/json'}, body: JSON.stringify({api_league_id:Number(syncLeague), season:syncSeason, force})}); const d = await r.json(); setSyncMsg({ok:r.ok, ...d}); refreshStatus(); }
    catch(e:any){ setSyncMsg({ok:false, error:e.message}); } finally { setSyncing(false); } };
  const syncReal = async () => { setSyncing(true); setSyncMsg(null);
    try { const r = await fetch('/api/sync-real', {method:'POST', headers:{'Content-Type':'application/json'}, body: JSON.stringify({api_league_id:Number(syncLeague), season:syncSeason})}); const d = await r.json(); setSyncMsg({ok:r.ok, ...d}); refreshStatus(); if(r.ok && d.fixtures) getJSON<any>('/api/rankings?league_id=all&scope=all&sort=pct_over05&min_played=8').then(x=>setRank(x.rows)).catch(()=>{}); }
    catch(e:any){ setSyncMsg({ok:false, error:e.message}); } finally { setSyncing(false); } };
  const leagueAvg = leagues.map(l=>{ const rows=rank.filter(r=>r.league_id===l.id); return { label:`${l.country} · ${l.name}`, value: rows.length? Math.round(rows.reduce((a,r)=>a+r.pct_over05,0)/rows.length):0, display: rows.length? Math.round(rows.reduce((a,r)=>a+r.pct_over05,0)/rows.length)+'%':'n/d' }; }).filter(x=>x.value>0).sort((a,b)=>b.value-a.value);
  return (<div className="space-y-5">
    <section className="pitch-lines rounded-[22px] text-white p-6 sm:p-8 overflow-hidden">
      <p className="text-[#c8f04a] font-bold text-[12px] tracking-widest">STATISTICHE CALCIO · PRIMI 45 MINUTI</p>
      <h1 className="font-display font-black text-3xl sm:text-5xl leading-[1.02] mt-2 max-w-3xl">Chi segna (quasi) sempre <span className="text-[#c8f04a]">nel primo tempo?</span></h1>
      <p className="text-emerald-50/90 mt-3 max-w-3xl text-[15px] leading-relaxed">Analisi dei gol nel 1° tempo calcolata dai parziali ufficiali (<code className="font-mono2 text-[13px]">score.halftime</code>) di <strong>API-Football</strong>: frequenza Over 0.5 HT, gol fatti/subiti entro l intervallo, tendenza casa/trasferta e partite in arrivo. Qui sotto trovi subito la classifica — in modalità demo è chiaramente etichettata.</p>
      <div className="flex flex-wrap gap-2 mt-5"><Link to="/classifica" className="bg-[#c8f04a] text-[#07301f] font-bold px-4 py-2.5 rounded-xl text-sm">🏆 Apri la classifica Top 1° Tempo</Link><Link to="/guida" className="bg-white/10 hover:bg-white/20 border border-white/25 font-semibold px-4 py-2.5 rounded-xl text-sm inline-flex items-center gap-2"><KeyRound size={15}/> Collega la tua chiave API (guida)</Link></div>
      <div className="grid grid-cols-2 lg:grid-cols-4 gap-3 mt-7">
        {[{v:avg+'%',l:'media % partite con gol nel 1°T (squadre in cache)'},{v:rank[0]? rank[0].team?.name:'—',l:rank[0]?`n°1 per gol 1°T: ${rank[0].pct_over05}% delle partite`:'n°1 classifica'},{v:status? status.cache.fixtures:'—',l:'partite salvate in cache (0 richieste per rivederle)'},{v:status? `${status.remainingEstimate}`:'—',l:'richieste API stimate rimanenti oggi'}].map((k,i)=><div key={i} className="bg-white/[.08] border border-white/15 rounded-2xl p-4"><div className="font-display font-black text-xl sm:text-2xl truncate">{k.v}</div><div className="text-[11px] text-emerald-100/80 mt-1 leading-snug">{k.l}</div></div>)}
      </div>
    </section>
    <StatusBanner status={status} />
    <Classifica compact />
    <div className="grid lg:grid-cols-5 gap-5">
      <section className="card p-5 lg:col-span-2"><h3 className="font-display font-black text-lg">📊 Campionati più “caldi” nel 1°T</h3><p className="text-[12px] text-stone-500 mt-1 mb-4">Media della % di partite con almeno un gol nei primi 45′, per campionato.</p><MiniBars items={leagueAvg} />{leagueAvg.length===0 && <p className="text-sm text-stone-500">Dati non ancora disponibili in cache.</p>}<p className="text-[11px] text-stone-400 mt-4">Lettura: valori alti = campionati dove l intervallo raramente arriva sullo 0-0.</p></section>
      <section className="card p-5 lg:col-span-3"><div className="flex items-center justify-between gap-2"><h3 className="font-display font-black text-lg">📅 Prossime partite: indice gol 1°T</h3><Link to="/partite" className="text-[12px] font-semibold text-emerald-700 underline">Tutte le partite →</Link></div>
      <div className="divide-y mt-2">{fixtures.slice(0,6).map(f=><div key={f.id} className="py-3 flex flex-wrap items-center gap-3 justify-between"><div><Link to={`/squadra/${f.home_team_id}`} className="font-bold hover:underline">{f.home_name}</Link> <span className="text-stone-400">vs</span> <Link to={`/squadra/${f.away_team_id}`} className="font-bold hover:underline">{f.away_name}</Link><span className="block text-[11px] text-stone-500">{f.league?.country} · {f.league?.name} — {fmtDateTime(f.fixture_date)}{f.venue?` · ${f.venue}`:''} · fonte: {f.source}</span></div><ProbBar value={f.ht_goal_probability}/></div>)}</div>
      <p className="text-[11px] text-stone-500 mt-2">ℹ️ L indice è una <strong>stima descrittiva</strong> dai dati storici delle due squadre (metodo mostrato nella pagina Partite). Non è una previsione certa né un invito a scommettere.</p></section>
    </div>
    <section className="card p-5 sm:p-6">
      <h3 className="font-display font-black text-lg flex items-center gap-2"><DatabaseBackup className="text-emerald-700"/> Dati reali: open data subito, API-Football con la tua chiave</h3>
      <p className="text-[13px] text-emerald-900 bg-emerald-50 border border-emerald-200 rounded-xl px-3 py-2 mt-3 leading-relaxed">✅ <strong>La cache contiene già i risultati REALI 2024-25</strong> di Serie A, Premier League, La Liga, Bundesliga, Ligue 1 ed Eredivisie (2.058 partite, fonte open data con parziali ufficiali del 1° tempo, etichetta <em>dati-reali-csv</em>). Con il pulsante giallo puoi ri-aggiornare un campionato quando vuoi, <strong>senza chiave</strong>; il pulsante verde usa invece la tua chiave API-Football.</p>
      <p className="text-[13px] text-stone-600 mt-2 leading-relaxed">Ogni sincronizzazione usa <strong>1 sola richiesta API</strong> (<code className="font-mono2">GET /fixtures?league=…&amp;season=…&amp;status=FT</code>) e salva tutto in cache: le visite successive non consumano richieste. Se lo stesso campionato è già stato aggiornato nelle ultime 12 ore, la richiesta viene <strong>bloccata</strong> (salvo forzatura). Con il piano gratuito (in genere 100 req/giorno) puoi aggiornare molti campionati, ma non sprecarle in aggiornamenti ripetuti.</p>
      <div className="flex flex-wrap gap-3 mt-4 items-end">
        <DropUp label="1️⃣ CAMPIONATO (ID API-FOOTBALL) — il menu si apre verso l'alto ⬆" value={syncLeague} onPick={setSyncLeague} options={[
          { value:'135', label:'🇮🇹 Serie A', sub:'Italia · league=135' },
          { value:'39', label:'🇬🇧 Premier League', sub:'Inghilterra · league=39' },
          { value:'140', label:'🇪🇸 La Liga', sub:'Spagna · league=140' },
          { value:'78', label:'🇩🇪 Bundesliga', sub:'Germania · league=78' },
          { value:'61', label:'🇫🇷 Ligue 1', sub:'Francia · league=61' },
          { value:'88', label:'🇳🇱 Eredivisie', sub:'Paesi Bassi · league=88' },
          ...leagues.filter(l=>![135,39,140,78,61,88].includes(l.api_league_id)).map(l=>({ value:String(l.api_league_id), label:l.name, sub:`${l.country} · league=${l.api_league_id}` })),
        ]} />
        <DropUp label="2️⃣ STAGIONE ⬆" value={String(syncSeason)} onPick={v=>setSyncSeason(Number(v))} options={[2022,2023,2024,2025].map(y=>({ value:String(y), label:`Stagione ${y}–${String(y+1).slice(2)}` }))} />
      </div>
      {leagues.length===0 && <p className="mt-2 text-[11px] text-amber-800 bg-amber-50 border border-amber-200 rounded-lg px-2.5 py-1.5 font-semibold">ℹ️ Puoi scegliere il campionato dal menu qui sopra anche adesso. Se poi la sincronizzazione dà errore «database non inizializzato», crea prima le tabelle (Guida API → Database) e riprova.</p>}
      <div className="flex flex-wrap gap-2 mt-4 items-end">
        <label className="flex items-center gap-2 text-[12px] border rounded-xl px-3 py-2.5 bg-stone-50"><input type="checkbox" checked={force} onChange={e=>setForce(e.target.checked)}/> Forza (ignora cache 12h)</label>
        <button onClick={syncReal} disabled={syncing} className="inline-flex items-center gap-2 bg-[#c8f04a] disabled:opacity-50 text-[#07301f] font-black px-4 py-2.5 rounded-xl text-sm border border-emerald-800/20"><RefreshCw size={15} className={syncing?'animate-spin':''}/> {syncing?'Sincronizzazione…':'⚽ Aggiorna DATI REALI (open data, nessuna chiave)'}</button>
        <button onClick={sync} disabled={syncing} className="inline-flex items-center gap-2 bg-emerald-700 disabled:opacity-50 text-white font-bold px-4 py-2.5 rounded-xl text-sm"><RefreshCw size={15} className={syncing?'animate-spin':''}/> {syncing?'Sincronizzazione…':'Sincronizza via API-Football (1 richiesta, serve chiave)'}</button>
      </div>
      {syncMsg && <div className={`mt-4 rounded-xl border p-4 text-[13px] leading-relaxed ${syncMsg.ok?'bg-emerald-50 border-emerald-200':'bg-red-50 border-red-200'}`}><strong>{syncMsg.ok?'✅ ':'⚠️ '}{syncMsg.message||syncMsg.error}</strong>{syncMsg.detail && <span className="block mt-1">{syncMsg.detail}</span>}{syncMsg.code==='NO_API_KEY' && <Link to="/guida" className="block mt-2 underline font-semibold">→ Apri la guida “Inserisci la tua chiave API”</Link>}{syncMsg.code==='DB_NOT_READY' && <Link to="/guida#database" className="block mt-2 underline font-bold">→ Apri la Guida API: sezione “Database: crea le tabelle” (SQL pronto da incollare in Supabase)</Link>}</div>}
      {status && status.recentSyncJobs.length>0 && <div className="mt-4"><h4 className="text-[12px] font-bold text-stone-500">ULTIME SINCRONIZZAZIONI</h4><ul className="mt-2 space-y-1.5">{status.recentSyncJobs.map((j:any)=><li key={j.id} className="text-[12px] flex flex-wrap gap-x-3 bg-stone-50 border rounded-lg px-3 py-2"><span className="font-mono2">{fmtDateTime(j.created_at)}</span><span className="font-bold">league={j.api_league_id} · {j.season}</span><span className={`px-2 rounded-full font-bold ${j.status==='success'?'bg-emerald-100 text-emerald-800':'bg-amber-100 text-amber-800'}`}>{j.status}</span><span className="text-stone-600">{j.message}</span></li>)}</ul></div>}
      <p className="text-[11px] text-stone-500 mt-4 flex gap-1.5"><ShieldAlert size={14} className="shrink-0 mt-[1px]"/> Se API-Football risponde che stagione/campionato non sono coperti dal tuo piano, l app lo segnala come “dato non disponibile” e non mostra numeri inventati: restano visibili solo i dati demo, etichettati come tali.</p>
    </section>
  </div>);
}
