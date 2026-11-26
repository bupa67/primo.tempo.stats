import { useEffect, useState } from 'react';
import { Link, useSearchParams } from 'react-router-dom';
import { getJSON, type Team } from '../lib/api';
import { ProbBar } from '../components/Charts';

export default function Confronta(){
  const [params,setParams]=useSearchParams(); const [teams,setTeams]=useState<Team[]>([]); const [a,setA]=useState(params.get('a')||''); const [b,setB]=useState(params.get('b')||''); const [data,setData]=useState<any>(null); const [loading,setLoading]=useState(false); const [error,setError]=useState('');
  useEffect(()=>{ getJSON<Team[]>('/api/teams').then(t=>{ setTeams(t); if(!a&&t[0]) setA(String(t[0].id)); if(!b&&t[1]) setB(String(t[1].id)); }).catch(e=>setError(e.message)); },[]);
  useEffect(()=>{ if(a&&b&&a!==b){ setLoading(true); setParams({a,b}); getJSON<any>(`/api/compare?a=${a}&b=${b}`).then(setData).catch(e=>setError(e.message)).finally(()=>setLoading(false)); } },[a,b]);
  const p=(s:any,n:string)=> s?.played? Math.round(s[n]/s.played*1000)/10:null;
  const rowsDef = data? [
    ['Partite analizzate', data.a.stats?.played, data.b.stats?.played],
    ['% partite con gol nel 1°T', p(data.a.stats,'ht_over05'), p(data.b.stats,'ht_over05'), '%'],
    ['% segna nel 1°T', p(data.a.stats,'ht_scored'), p(data.b.stats,'ht_scored'), '%'],
    ['% subisce gol nel 1°T', p(data.a.stats,'ht_conceded'), p(data.b.stats,'ht_conceded'), '%'],
    ['Gol fatti 1°T', data.a.stats?.ht_goals_for, data.b.stats?.ht_goals_for],
    ['Gol subiti 1°T', data.a.stats?.ht_goals_against, data.b.stats?.ht_goals_against],
    ['Media gol totali 1°T', data.a.stats?Number(data.a.stats.avg_ht_total).toFixed(2):null, data.b.stats?Number(data.b.stats.avg_ht_total).toFixed(2):null],
    ['% in vantaggio all intervallo', p(data.a.stats,'ht_wins'), p(data.b.stats,'ht_wins'), '%'],
    ['% senza subire gol nel 1°T', p(data.a.stats,'ht_clean_sheet'), p(data.b.stats,'ht_clean_sheet'), '%'],
  ]:[];
  const Sel=({v,set,label}:{v:string;set:any;label:string})=><label className="flex-1 text-[11px] font-semibold text-stone-500">{label}<select value={v} onChange={e=>set(e.target.value)} className="mt-1 w-full border rounded-xl px-3 py-3 bg-white text-[14px] text-stone-800">{teams.map(t=><option key={t.id} value={t.id}>{t.name} — {t.leagues?.name}</option>)}</select></label>;
  return <div className="space-y-5"><section className="card p-5 sm:p-6"><h1 className="font-display font-black text-2xl">⚔️ Confronta due squadre — solo primo tempo</h1><p className="text-sm text-stone-600 mt-2">Utile prima di una partita: se entrambe segnano/subiscono spesso entro il 45′, l indice combinato di “gol nel 1°T” sale. È una lettura statistica dei dati in cache, non una certezza.</p><div className="flex flex-col sm:flex-row gap-3 mt-4 items-end"><Sel v={a} set={setA} label="SQUADRA A"/><span className="font-display font-black text-stone-400 pb-3">VS</span><Sel v={b} set={setB} label="SQUADRA B"/></div>{a===b&&<p className="text-sm text-amber-700 mt-3">Scegli due squadre diverse.</p>}{error&&<p className="text-sm text-red-700 mt-3">{error}</p>}</section>
  {loading? <div className="card p-8 text-center text-sm">⏳ Calcolo confronto…</div> : data && a!==b && <section className="card overflow-hidden"><div className="grid grid-cols-3 bg-[#07301f] text-white text-center"><div className="p-4"><Link to={`/squadra/${a}`} className="font-display font-black text-lg hover:underline">{data.a.team?.name}</Link><span className="block text-[11px] text-emerald-100/80">{data.a.league?.name} · fonte {data.a.stats?.source||'n/d'}</span></div><div className="p-4 border-x border-white/15"><div className="text-[11px] text-[#c8f04a] font-bold">INDICE COMBINATO GOL 1°T</div><div className="font-display font-black text-3xl mt-1">{data.combined_ht_goal_probability??'n/d'}%</div><div className="flex justify-center mt-2"><ProbBar value={data.combined_ht_goal_probability}/></div></div><div className="p-4"><Link to={`/squadra/${b}`} className="font-display font-black text-lg hover:underline">{data.b.team?.name}</Link><span className="block text-[11px] text-emerald-100/80">{data.b.league?.name} · fonte {data.b.stats?.source||'n/d'}</span></div></div>
  <table className="w-full text-sm"><tbody>{rowsDef.map((r:any)=>{ const va=r[1], vb=r[2]; const na=Number(va), nb=Number(vb); const betterA=!isNaN(na)&&!isNaN(nb)&&na>nb; const betterB=!isNaN(na)&&!isNaN(nb)&&nb>na; return <tr key={r[0]} className="border-t"><td className={`px-4 py-3 text-center font-mono2 font-bold w-[28%] ${betterA?'text-emerald-700 bg-emerald-50':''}`}>{va??'n/d'}{r[3]||''} {betterA?'◀':''}</td><td className="px-4 py-3 text-center text-stone-600 text-[13px]">{r[0]}</td><td className={`px-4 py-3 text-center font-mono2 font-bold w-[28%] ${betterB?'text-emerald-700 bg-emerald-50':''}`}>{betterB?'▶ ':''}{vb??'n/d'}{r[3]||''}</td></tr>; })}</tbody></table><p className="px-4 py-3 bg-stone-50 border-t text-[11px] text-stone-500">Metodo indice: 65% media delle frequenze Over 0.5 HT + 35% media di “segna/subisce nel 1°T”. “n/d” = dato non disponibile in cache per quella squadra.</p></section>}</div>;
}
