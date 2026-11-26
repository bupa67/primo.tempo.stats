import { Link } from 'react-router-dom';
import { ShieldCheck, TriangleAlert, Database, Gauge } from 'lucide-react';
import type { ApiStatus } from '../lib/api';

export default function StatusBanner({ status }: { status: ApiStatus | null }) {
  if (!status) return <div className="card p-4 text-sm text-stone-500">Verifica dello stato API in corso…</div>;
  if (status.dbOk === false) return (
    <section className="rounded-[18px] border border-red-300 bg-red-50 p-4 sm:p-5">
      <div className="flex gap-3">
        <span className="w-10 h-10 rounded-xl grid place-items-center shrink-0 bg-red-600 text-white"><Database size={20}/></span>
        <div>
          <h2 className="font-display font-bold text-[15px] text-red-900">Database non inizializzato: mancano le tabelle</h2>
          <p className="text-[13px] leading-relaxed mt-1 text-red-800">{status.dbError}</p>
          <p className="text-[13px] mt-2"><Link className="underline font-bold text-red-900" to="/guida#database">→ Apri la Guida API: sezione Database con SQL pronto da incollare</Link></p>
        </div>
      </div>
    </section>
  );
  return (
    <section className={`rounded-[18px] border p-4 sm:p-5 ${status.hasApiKey ? 'bg-emerald-50 border-emerald-200' : 'bg-amber-50 border-amber-300'}`}>
      <div className="flex flex-wrap items-start gap-4 justify-between">
        <div className="flex gap-3 max-w-3xl">
          <span className={`w-10 h-10 rounded-xl grid place-items-center shrink-0 ${status.hasApiKey ? 'bg-emerald-600 text-white' : 'bg-amber-400 text-amber-950'}`}>{status.hasApiKey ? <ShieldCheck size={20}/> : <TriangleAlert size={20}/>}</span>
          <div>
            <h2 className="font-display font-bold text-[15px]">{status.hasApiKey ? 'Chiave API-Football configurata sul server' : (status.cache.latestStatsSource && status.cache.latestStatsSource !== 'demo' ? '✅ Dati REALI in cache (open data) — nessuna chiave richiesta' : 'Modalità DEMO — dati dimostrativi, non reali')}</h2>
            <p className="text-[13px] leading-relaxed mt-1 text-stone-700">{status.message}</p>
            <p className="text-[12px] mt-2 text-stone-600">🔒 La chiave (<code className="font-mono2 bg-white px-1 rounded border">{status.envVarName}</code>) viene letta <strong>solo dalle route server</strong> e non è mai inviata al browser. {status.hasApiKey ? '' : <>Segui la <Link className="underline font-semibold" to="/guida">guida passo-passo</Link> per collegare la tua chiave sul <em>tuo</em> deployment.</>}</p>
          </div>
        </div>
        <div className="grid grid-cols-3 gap-2 text-center min-w-[270px]">
          <div className="bg-white rounded-xl border px-3 py-2"><Gauge className="mx-auto text-emerald-700" size={16}/><div className="font-display font-black">{status.usageToday}/{status.dailyLimit}</div><div className="text-[10px] text-stone-500">richieste API oggi</div><div className="h-1.5 bg-stone-200 rounded mt-1 overflow-hidden"><div className="h-full bg-emerald-600" style={{width: status.usagePct+'%'}}/></div></div>
          <div className="bg-white rounded-xl border px-3 py-2"><Database className="mx-auto text-emerald-700" size={16}/><div className="font-display font-black">{status.cache.teams}</div><div className="text-[10px] text-stone-500">squadre in cache</div></div>
          <div className="bg-white rounded-xl border px-3 py-2"><div className="text-base">⚽</div><div className="font-display font-black">{status.cache.fixtures}</div><div className="text-[10px] text-stone-500">partite in cache</div></div>
        </div>
      </div>
    </section>
  );
}
