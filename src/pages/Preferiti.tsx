import { useEffect, useState } from 'react';
import { Link } from 'react-router-dom';
import { Trash2 } from 'lucide-react';
import { getJSON } from '../lib/api';

export default function Preferiti(){
  const [rows,setRows]=useState<any[]>([]); const [loading,setLoading]=useState(true);
  const load=()=>{ setLoading(true); getJSON<any[]>('/api/favorites').then(setRows).catch(()=>setRows([])).finally(()=>setLoading(false)); };
  useEffect(load,[]);
  const del=async(id:number)=>{ await fetch('/api/favorites',{method:'DELETE',headers:{'Content-Type':'application/json'},body:JSON.stringify({id})}); load(); };
  return <div className="space-y-5"><section className="card p-5 sm:p-6"><h1 className="font-display font-black text-2xl">⭐ Le tue squadre osservate</h1><p className="text-sm text-stone-600 mt-2">Aggiungi squadre dalla classifica o dalla scheda squadra (icona ★) per ritrovarle qui al volo. I preferiti sono salvati nel database dell app.</p></section>
  {loading? <div className="card p-8 text-center text-sm">⏳ Caricamento…</div> : rows.length===0? <div className="card p-8 text-sm text-stone-600">Nessun preferito. Vai alla <Link className="underline font-semibold text-emerald-700" to="/classifica">classifica Top 1° Tempo</Link> e tocca la ★ accanto a una squadra.</div> : <div className="grid sm:grid-cols-2 lg:grid-cols-3 gap-4">{rows.map(f=><div key={f.id} className="card p-5 flex items-start justify-between gap-3"><div><Link to={`/squadra/${f.team_id}`} className="font-display font-black text-lg hover:text-emerald-700 hover:underline">{f.teams?.name}</Link><span className="block text-[12px] text-stone-500 mt-1">{f.teams?.leagues?.country} · {f.teams?.leagues?.name}</span><Link to={`/confronta?a=${f.team_id}`} className="inline-block text-[12px] text-emerald-700 underline mt-3">Confronta questa squadra →</Link></div><button onClick={()=>del(f.id)} title="Rimuovi" className="text-stone-400 hover:text-red-600"><Trash2 size={18}/></button></div>)}</div>}</div>;
}
