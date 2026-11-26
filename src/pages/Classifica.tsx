import { useEffect, useMemo, useState } from 'react';
import { Link } from 'react-router-dom';
import { Download, Star, Info, ArrowUpDown } from 'lucide-react';
import { getJSON, pctColor, type HtRow, type League } from '../lib/api';

const COLS: { key: string; label: string; hint: string; get: (r:HtRow)=>string|number; pct?: boolean }[] = [
  { key:'pct_over05', label:'% Gol 1°T', hint:'Partite con almeno 1 gol nel primo tempo (Over 0.5 HT)', get:r=>r.pct_over05, pct:true },
  { key:'played', label:'G', hint:'Partite giocate', get:r=>r.played },
  { key:'ht_over05', label:'Over 0.5 HT', hint:'N° partite con gol nel 1°T', get:r=>`${r.ht_over05}/${r.played}` },
  { key:'pct_over15', label:'% Over 1.5 HT', hint:'Partite con almeno 2 gol nel 1°T', get:r=>r.pct_over15, pct:true },
  { key:'pct_scored', label:'% Segna 1°T', hint:'Partite in cui la squadra segna nel 1°T', get:r=>r.pct_scored, pct:true },
  { key:'ht_goals_for', label:'GF 1°T', hint:'Gol fatti nel 1° tempo', get:r=>r.ht_goals_for },
  { key:'ht_goals_against', label:'GS 1°T', hint:'Gol subiti nel 1° tempo', get:r=>r.ht_goals_against },
  { key:'avg_ht_total', label:'Media gol 1°T', hint:'Media gol totali (fatti+subiti) nel 1°T', get:r=>Number(r.avg_ht_total).toFixed(2) },
  { key:'pct_btts_ht', label:'% GG 1°T', hint:'Entrambe segnano già nel 1°T', get:r=>r.pct_btts_ht, pct:true },
];

type Props = { compact?: boolean };
export default function Classifica({ compact=false }: Props) {
  const [rows, setRows] = useState<HtRow[]>([]); const [leagues, setLeagues] = useState<League[]>([]);
  const [league, setLeague] = useState('all'); const [scope, setScope] = useState('all'); const [sort, setSort] = useState('pct_over05');
  const [minPlayed, setMinPlayed] = useState(8); const [search, setSearch] = useState(''); const [loading, setLoading] = useState(true); const [error, setError] = useState('');
  const [favs, setFavs] = useState<number[]>([]); const [source, setSource] = useState('demo');

  const load = async () => { setLoading(true); setError('');
    try { const d = await getJSON<any>(`/api/rankings?league_id=${league}&scope=${scope}&sort=${sort}&min_played=${minPlayed}&season=2024`); setRows(d.rows); setSource(d.source); }
    catch(e:any){ setError(e.message); } finally { setLoading(false); } };
  useEffect(()=>{ load(); }, [league, scope, sort, minPlayed]);
  useEffect(()=>{ getJSON<League[]>('/api/leagues').then(setLeagues).catch(()=>{}); getJSON<any[]>('/api/favorites').then(f=>setFavs(f.map((x:any)=>x.team_id))).catch(()=>{}); }, []);
  const shown = useMemo(()=> rows.filter(r=> !search || r.team?.name.toLowerCase().includes(search.toLowerCase())), [rows, search]);
  const display = compact ? shown.slice(0,12) : shown;

  const toggleFav = async (teamId:number) => {
    if (favs.includes(teamId)) { await fetch('/api/favorites', {method:'DELETE', headers:{'Content-Type':'application/json'}, body: JSON.stringify({team_id:teamId})}); setFavs(favs.filter(f=>f!==teamId)); }
    else { await fetch('/api/favorites', {method:'POST', headers:{'Content-Type':'application/json'}, body: JSON.stringify({team_id:teamId})}); setFavs([...favs, teamId]); }
  };
  const exportCSV = () => {
    const head = ['Pos','Squadra','Campionato','Paese','G','% Gol 1T','Over 0.5 HT','% Segna 1T','GF 1T','GS 1T','Media gol 1T','% GG 1T','Fonte'];
    const lines = shown.map(r=>[r.rank, r.team?.name, r.league?.name, r.league?.country, r.played, r.pct_over05, `${r.ht_over05}/${r.played}`, r.pct_scored, r.ht_goals_for, r.ht_goals_against, r.avg_ht_total, r.pct_btts_ht, r.source].join(';'));
    const blob = new Blob([[head.join(';'), ...lines].join('\n')], {type:'text/csv;charset=utf-8'}); const a=document.createElement('a'); a.href=URL.createObjectURL(blob); a.download='classifica-gol-primo-tempo.csv'; a.click();
  };
  return (
    <section className="card overflow-hidden">
      <div className="p-4 sm:p-5 border-b bg-[#f8faf5]">
        <div className="flex flex-wrap items-start justify-between gap-3">
          <div><h2 className="font-display font-black text-xl sm:text-2xl">🏆 Top Primo Tempo — Gol</h2>
          <p className="text-[13px] text-stone-600 mt-1 max-w-3xl">Classifica delle squadre per frequenza di gol nei primi 45 minuti, nello spirito delle classifiche “Top Primo Tempo”, ricalcolata dai parziali ufficiali del 1° tempo in cache (nessun dato copiato da altri siti di pronostici). Fonte attuale: <strong className={source==='demo'?'text-amber-700':'text-emerald-700'}>{source==='demo'?'DATI DEMO':source==='dati-reali-csv'?'DATI REALI — open data (risultati ufficiali 2024-25)':'API-Football (cache)'}</strong>.</p></div>
          {!compact && <button onClick={exportCSV} className="inline-flex items-center gap-2 bg-[#07301f] text-white px-3 py-2 rounded-xl text-[13px] font-semibold"><Download size={15}/> Esporta CSV</button>}
        </div>
        {!compact && <div className="mt-4"><span className="text-[11px] font-semibold text-stone-500">CAMPIONATO — tocca un pulsante per scegliere (niente menu a tendina)</span><div className="flex flex-wrap gap-1.5 mt-1.5" role="group" aria-label="Filtra per campionato"><button type="button" aria-pressed={league==='all'} onClick={()=>setLeague('all')} className={`px-3 py-2 rounded-xl border text-[12.5px] font-bold ${league==='all'?'bg-[#07301f] text-white ring-2 ring-[#c8f04a]':'bg-white hover:border-emerald-600'}`}>🌍 Tutti i campionati{league==='all'?' ✓':''}</button>{leagues.map(l=>{ const active=league===String(l.id); return <button key={l.id} type="button" aria-pressed={active} onClick={()=>setLeague(String(l.id))} className={`px-3 py-2 rounded-xl border text-[12.5px] font-bold ${active?'bg-[#07301f] text-white ring-2 ring-[#c8f04a]':'bg-white hover:border-emerald-600'}`}>{l.country} · {l.name} <span className="font-mono2 font-normal text-[10px] opacity-70">league={l.api_league_id}</span>{active?' ✓':''}</button>; })}</div>{leagues.length===0 && <p className="mt-1.5 text-[11px] text-amber-800 font-semibold">⏳ Caricamento campionati… se resta vuoto, ricarica la pagina.</p>}</div>}
        {!compact && <div className="grid sm:grid-cols-2 lg:grid-cols-4 gap-2 mt-3">
          <label className="text-[11px] font-semibold text-stone-500">AMBITO<select value={scope} onChange={e=>setScope(e.target.value)} className="mt-1 w-full border rounded-xl px-3 py-2.5 bg-white text-[13px] text-stone-800"><option value="all">Tutte le partite</option><option value="home">🏠 Solo in casa</option><option value="away">✈️ Solo in trasferta</option></select></label>
          <label className="text-[11px] font-semibold text-stone-500">MIN. PARTITE<select value={minPlayed} onChange={e=>setMinPlayed(Number(e.target.value))} className="mt-1 w-full border rounded-xl px-3 py-2.5 bg-white text-[13px] text-stone-800">{[0,5,8,10,15,20].map(n=><option key={n} value={n}>Almeno {n} partite</option>)}</select></label>
          <label className="text-[11px] font-semibold text-stone-500">ORDINA PER<select value={sort} onChange={e=>setSort(e.target.value)} className="mt-1 w-full border rounded-xl px-3 py-2.5 bg-white text-[13px] text-stone-800">{COLS.map(c=><option key={c.key} value={c.key}>{c.label}</option>)}</select></label>
          <label className="text-[11px] font-semibold text-stone-500">CERCA SQUADRA<input value={search} onChange={e=>setSearch(e.target.value)} placeholder="es. Inter, Bayern…" className="mt-1 w-full border rounded-xl px-3 py-2.5 bg-white text-[13px]"/></label>
        </div>}
      </div>
      {loading ? <div className="p-10 text-center text-sm text-stone-500">⏳ Caricamento classifica dalla cache…</div> : error ? <div className="p-6 text-sm text-red-700 bg-red-50">Errore: {error} <button className="underline" onClick={load}>Riprova</button></div> : display.length===0 ? <div className="p-8 text-sm text-stone-600"><Info className="inline mr-1" size={16}/> <strong>Dato non disponibile:</strong> nessuna squadra soddisfa i filtri o la stagione/campionato non è presente in cache. Se hai collegato la tua chiave, sincronizza il campionato dalla Panoramica; alcuni campionati/stagioni non sono coperti dal piano gratuito.</div> : (
      <div className="overflow-x-auto"><table className="w-full text-[13px] min-w-[980px]">
        <thead className="bg-[#07301f] text-white text-left"><tr><th className="px-3 py-3 w-10">#</th><th className="px-3 py-3">Squadra</th>{COLS.map(c=><th key={c.key} title={c.hint} onClick={()=>setSort(c.key)} className="px-3 py-3 th-sort">{c.label} <ArrowUpDown className="inline" size={11}/></th>)}<th className="px-3 py-3">Ultimi parziali 1°T</th><th className="px-3 py-3 w-10">★</th></tr></thead>
        <tbody>{display.map((r,i)=>(
          <tr key={r.id} className={`border-t hover:bg-emerald-50/60 ${i<3?'bg-amber-50/70':''}`}>
            <td className="px-3 py-2.5 font-display font-black">{i===0?'🥇':i===1?'🥈':i===2?'🥉':r.rank}</td>
            <td className="px-3 py-2.5"><Link to={`/squadra/${r.team_id}`} className="font-bold hover:text-emerald-700 hover:underline">{r.team?.name}</Link><span className="block text-[11px] text-stone-500">{r.league?.country} · {r.league?.name} {r.source==='demo' && <span className="bg-amber-100 text-amber-800 font-bold px-1 rounded">DEMO</span>}</span></td>
            {COLS.map(c=>{ const v=c.get(r); return <td key={c.key} className="px-3 py-2.5">{c.pct ? <span className={`inline-block min-w-[58px] text-center px-2 py-1 rounded-lg font-mono2 font-bold text-[12px] ${pctColor(Number(v))}`}>{v}%</span> : <span className="font-mono2">{v}</span>}</td>; })}
            <td className="px-3 py-2.5"><span className="flex gap-1">{(r.last5_ht||'').split(',').filter(Boolean).map((s,j)=>{ const [a,b]=s.split('-').map(Number); const gol=(a+b)>0; return <span key={j} title={`Parziale 1°T: ${s}`} className={`text-[10px] font-mono2 font-bold px-1.5 py-1 rounded ${gol?'bg-emerald-600 text-white':'bg-stone-200 text-stone-500'}`}>{s}</span>; })}</span>{!r.last5_ht && <span className="text-stone-400 text-[11px]">n/d in questa fonte</span>}</td>
            <td className="px-3 py-2.5"><button title={favs.includes(r.team_id)?'Rimuovi dai preferiti':'Aggiungi ai preferiti'} onClick={()=>toggleFav(r.team_id)} className={favs.includes(r.team_id)?'text-amber-500':'text-stone-300 hover:text-amber-400'}><Star size={18} fill={favs.includes(r.team_id)?'currentColor':'none'}/></button></td>
          </tr>))}</tbody></table></div>)}
      <div className="px-4 py-3 border-t bg-stone-50 text-[11px] text-stone-500 flex flex-wrap gap-x-4 gap-y-1"><span><strong>G</strong>=giocate</span><span><strong>GF/GS 1°T</strong>=gol fatti/subiti nei primi 45′</span><span><strong>GG 1°T</strong>=entrambe a segno già nel 1°T</span><span>Clicca un intestazione per ordinare · clicca una squadra per il dettaglio</span>{compact && <Link to="/classifica" className="ml-auto font-semibold text-emerald-700 underline">Classifica completa con filtri →</Link>}</div>
    </section>
  );
}
