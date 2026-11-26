export function MiniBars({ items, color = '#059669' }: { items: { label: string; value: number; display?: string }[]; color?: string }) {
  const max = Math.max(1, ...items.map(i => i.value));
  return <div className="space-y-2">{items.map(it => (
    <div key={it.label} className="flex items-center gap-3 text-[12px]">
      <span className="w-36 sm:w-44 truncate text-stone-600">{it.label}</span>
      <span className="flex-1 h-3 bg-stone-100 rounded-full overflow-hidden"><span className="block h-full rounded-full" style={{ width: Math.round((it.value/max)*100)+'%', background: color }} /></span>
      <span className="w-14 text-right font-mono2 font-bold">{it.display ?? it.value}</span>
    </div>))}</div>;
}

export function MinuteDistribution({ row }: { row: any }) {
  const segs = [{l:"0–15'",v:row?.minute_0_15||0},{l:"16–30'",v:row?.minute_16_30||0},{l:"31–45'",v:row?.minute_31_45||0},{l:"46–60'",v:row?.minute_46_60||0},{l:"61–75'",v:row?.minute_61_75||0},{l:"76–90'",v:row?.minute_76_90||0}];
  const total = segs.reduce((a,s)=>a+s.v,0) || 1; const max = Math.max(1,...segs.map(s=>s.v));
  return <div><div className="flex items-end gap-2 h-36">{segs.map((s,i)=>(
    <div key={s.l} className="flex-1 flex flex-col items-center gap-1">
      <span className="text-[11px] font-mono2 font-bold">{s.v}</span>
      <div className="w-full rounded-t-lg" style={{height: Math.max(6,(s.v/max)*100)+'%', background: i<3 ? '#059669' : '#d6d3cd'}} />
      <span className="text-[10px] text-stone-500">{s.l}</span>
      <span className="text-[10px] text-stone-400">{Math.round(s.v/total*100)}%</span>
    </div>))}</div><p className="text-[11px] text-stone-500 mt-2">In <strong className="text-emerald-700">verde</strong> i gol segnati nel 1° tempo. {total<=1 ? 'Distribuzione per minuti non disponibile per questa fonte (gli open data forniscono il parziale 1°T ma non il minuto dei gol; API-Football la fornisce da /teams/statistics solo per i campionati coperti dal piano). Tutte le altre statistiche di questa scheda sono calcolate sui parziali reali.' : ''}</p></div>;
}

export function ProbBar({ value }: { value: number | null | undefined }) {
  if (value === null || value === undefined) return <span className="text-stone-400 text-xs">n/d</span>;
  const c = value >= 80 ? '#059669' : value >= 68 ? '#d97706' : '#78716c';
  return <span className="inline-flex items-center gap-2"><span className="w-20 h-2.5 bg-stone-200 rounded-full overflow-hidden inline-block"><span className="block h-full" style={{width:value+'%', background:c}}/></span><strong className="font-mono2 text-[13px]">{value}%</strong></span>;
}
