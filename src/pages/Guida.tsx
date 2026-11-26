import { useEffect, useState } from 'react';
import { Check, Copy, ShieldCheck, TriangleAlert } from 'lucide-react';
import type { ApiStatus } from '../lib/api';

function Code({ children }: { children: string }) { const [ok,setOk]=useState(false); return <div className="relative mt-3"><pre className="codeblock">{children}</pre><button onClick={async()=>{ await navigator.clipboard.writeText(children); setOk(true); setTimeout(()=>setOk(false),1500); }} className="absolute top-2 right-2 bg-white/10 hover:bg-white/20 text-white text-[11px] px-2 py-1 rounded-lg inline-flex items-center gap-1">{ok?<Check size={12}/>:<Copy size={12}/>} {ok?'Copiato':'Copia'}</button></div>; }
function Step({ n, title, children }: any) { return <section className="card p-5 sm:p-6"><div className="flex gap-4"><span className="w-9 h-9 rounded-full bg-[#07301f] text-[#c8f04a] font-display font-black grid place-items-center shrink-0">{n}</span><div className="min-w-0 flex-1"><h2 className="font-display font-black text-lg">{title}</h2><div className="text-[13.5px] leading-relaxed text-stone-700 mt-2 space-y-2">{children}</div></div></div></section>; }

export default function Guida({ status }: { status: ApiStatus|null }) {
  const [schemaSql, setSchemaSql] = useState('Caricamento dello schema SQL…');
  useEffect(() => { if (window.location.hash) document.querySelector(window.location.hash)?.scrollIntoView(); fetch('/schema.sql').then(r => r.text()).then(setSchemaSql).catch(() => setSchemaSql('-- Impossibile caricare schema.sql: aprilo dal repository del progetto (cartella public/)')); }, []);
  return <div className="space-y-4 max-w-4xl mx-auto">
    <section className="pitch-lines text-white rounded-[22px] p-6 sm:p-8"><p className="text-[#c8f04a] text-[11px] font-bold tracking-widest">GUIDA PASSO-PASSO · NESSUNA CHIAVE IN CHAT</p><h1 className="font-display font-black text-3xl mt-2">🔑 Collega la tua chiave API-Football in modo sicuro</h1><p className="text-emerald-50/90 mt-3 text-[14.5px] leading-relaxed">La chiave è come una password: va inserita <strong>solo</strong> nelle impostazioni segrete del tuo hosting (variabili d ambiente), mai in questa pagina, mai in chat, mai nel codice. L app la legge solo lato server con <code className="font-mono2">process.env.API_FOOTBALL_KEY</code> e al browser mostra soltanto se è presente oppure no.</p>
    <div className={`mt-4 inline-flex items-center gap-2 font-bold text-[13px] px-3 py-2 rounded-xl ${status?.hasApiKey?'bg-emerald-400 text-emerald-950':'bg-amber-300 text-amber-950'}`}>{status?.hasApiKey?<><ShieldCheck size={16}/> Stato attuale: chiave rilevata sul server ✔</>:<><TriangleAlert size={16}/> Stato attuale: nessuna chiave su questo server — modalità DEMO</>}</div></section>

    <div className="rounded-[18px] border border-sky-200 bg-sky-50 p-4 text-[13px] leading-relaxed"><strong>📌 Prima di iniziare — dove va messa la chiave?</strong><span className="block mt-1">Questa anteprima condivisa non ti permette (giustamente) di scrivere segreti sul suo server dal browser. Per usare i tuoi dati reali hai due strade sicure: <strong>(A)</strong> avvii il progetto sul tuo computer con un file <code className="font-mono2">.env</code> locale, oppure <strong>(B)</strong> pubblichi il progetto sul <em>tuo</em> account Vercel e aggiungi lì la variabile d ambiente. In entrambi i casi la chiave resta sotto il tuo controllo. I passaggi sotto coprono entrambe le strade.</span></div>

    <Step n={1} title="Crea l account gratuito su API-Football (api-sports.io)">
      <p>1) Vai su <strong>api-sports.io</strong> (il sito ufficiale di API-Football) e clicca <em>Register / Sign up</em>. 2) Registrati con la tua email e conferma l account. 3) Entra nella <strong>Dashboard</strong>: trovi subito la tua chiave personale nella sezione <em>Account / My Access</em> e il piano attivo.</p>
      <p>ℹ️ Il piano <strong>Free</strong> include in genere <strong>100 richieste al giorno</strong> (max ~10/minuto) e l accesso a un numero limitato di stagioni recenti: i dettagli esatti li vedi nella tua dashboard, perché possono cambiare. Per questa app 100/giorno bastano e avanzano se usi la cache (1 richiesta = un intero campionato).</p>
      <p className="bg-red-50 border border-red-200 rounded-xl px-3 py-2">🚫 <strong>Non incollare la chiave qui, in chat, in screenshot o su GitHub.</strong> Chi la possiede può consumare le tue richieste. Se la esponi per errore, rigenerala dalla dashboard.</p>
    </Step>

    <Step n={2} title="Copia la chiave dalla dashboard (e tienila nel tuo password manager)">
      <p>Nella dashboard api-sports.io copia il valore indicato come <strong>API Key</strong>. È la chiave che le nostre route server invieranno nell header <code className="font-mono2">x-apisports-key</code> verso <code className="font-mono2">https://v3.football.api-sports.io</code>. Non serve nessun altra credenziale (niente chiavi RapidAPI per questa configurazione diretta).</p>
    </Step>

    <Step n={3} title="Strada B (consigliata): pubblicala sul tuo Vercel e imposta la variabile">
      <ol className="list-decimal ml-5 space-y-1.5"><li>Esporta/scarica questo progetto e caricalo in un tuo repository GitHub (oppure importalo con Vercel CLI). Controlla che il file <code className="font-mono2">.env</code> <strong>non</strong> sia nel repository (è già escluso da <code className="font-mono2">.gitignore</code>).</li><li>Su <strong>vercel.com</strong> → <em>Add New… → Project</em> → importa il repository → <em>Deploy</em> (framework: Vite, rilevato in automatico).</li><li>Nel progetto Vercel vai su <strong>Settings → Environment Variables</strong> e aggiungi:</li></ol>
      <Code>{`Nome:   API_FOOTBALL_KEY\nValore: (incolla QUI la tua chiave, solo in questa schermata Vercel)\nAmbienti: Production (e Preview se vuoi testare)`}</Code>
      <p>Facoltativo: aggiungi anche <code className="font-mono2">API_FOOTBALL_DAILY_LIMIT</code> con il limite del tuo piano (es. <code className="font-mono2">100</code> per il Free, di più se hai un piano a pagamento): l app lo usa per il contatore e per bloccarsi prima di superarlo.</p>
      <p>⚠️ <strong>Nota sul database:</strong> questa app usa Supabase come cache. Nel tuo deployment devi mantenere le variabili Supabase già presenti nel progetto (<code className="font-mono2">NEXT_PUBLIC_SUPABASE_URL</code>, <code className="font-mono2">SUPABASE_SERVICE_ROLE_KEY</code> ecc.) oppure collegare un tuo progetto Supabase creando le tabelle con lo SQL nella sezione «Database» qui sotto. Senza database la cache (e il risparmio di richieste) non funziona.</p>
    </Step>

    <Step n={4} title="Strada A: avvio in locale sul tuo computer">
      <p>Crea nella radice del progetto un file chiamato <code className="font-mono2">.env</code> (accanto a <code className="font-mono2">package.json</code>) copiando <code className="font-mono2">.env.example</code> e compila <strong>solo sul tuo PC</strong>:</p>
      <Code>{`# .env  — file locale, MAI da committare su Git\nAPI_FOOTBALL_KEY=incolla-qui-la-tua-chiave-solo-in-questo-file\nAPI_FOOTBALL_DAILY_LIMIT=100`}</Code>
      <Code>{`npm install\n# avvio completo (frontend + route API locali con Vercel CLI):\nnpx vercel dev\n# poi apri l indirizzo mostrato (di solito http://localhost:3000)`}</Code>
      <p>Con il solo <code className="font-mono2">npm run dev</code> (Vite) le route <code className="font-mono2">/api/*</code> non vengono servite: usa <code className="font-mono2">vercel dev</code> per provare anche sincronizzazioni e stato API in locale.</p>
    </Step>

    <Step n={5} title="Fai un nuovo deploy (le variabili valgono solo dopo il redeploy)">
      <p>Su Vercel: <strong>Deployments → ⋯ sull ultimo deployment → Redeploy</strong>. In locale: fermi e riavvii <code className="font-mono2">vercel dev</code>. Le variabili d ambiente vengono lette all avvio delle funzioni server: senza riavvio l app continuerà (correttamente) a dire “nessuna chiave”.</p>
    </Step>

    <Step n={6} title="Verifica che tutto funzioni (senza sprecare richieste)">
      <ol className="list-decimal ml-5 space-y-1.5"><li>Apri la <strong>Panoramica</strong>: il banner deve dire <em>“Chiave API-Football configurata sul server”</em> e il contatore deve partire da 0/{status?.dailyLimit ?? 100}.</li><li>Nel riquadro <em>Sincronizza dati reali</em> scegli un campionato (es. Serie A, league=135) e una stagione coperta dal tuo piano, poi clicca <strong>Sincronizza ora</strong>: consuma <strong>1 richiesta</strong> e riempie cache, classifica e schede squadra.</li><li>Ricarica le pagine: il contatore <strong>non</strong> deve salire (leggi dalla cache). Una seconda sincronizzazione entro 12h viene bloccata con un avviso: è voluto.</li><li>Nella classifica la fonte passa da <em>DATI DEMO</em> a <em>API-Football (cache)</em> per il campionato sincronizzato.</li></ol>
    </Step>

    <section id="database" className="card p-5 sm:p-6 border-red-200">
      <h2 className="font-display font-black text-lg">🗄️ Database: crea le tabelle (errore «Could not find the table» / «Cannot read properties of null»)</h2>
      <div className="text-[13.5px] leading-relaxed text-stone-700 mt-2 space-y-2">
        <p>Se il menu <strong>CAMPIONATO</strong> è vuoto e la sincronizzazione mostra un errore tecnico, il database Supabase collegato al tuo deployment <strong>non ha ancora le tabelle dell’app</strong>: la chiave API può essere corretta, ma i dati non hanno dove essere salvati. Si risolve in 1 minuto, una sola volta:</p>
        <ol className="list-decimal ml-5 space-y-1.5">
          <li>Apri la dashboard del <strong>tuo progetto Supabase</strong> (quello indicato dalle tue variabili d’ambiente).</li>
          <li>Vai su <strong>SQL Editor → New query</strong>.</li>
          <li>Copia <strong>tutto</strong> lo SQL qui sotto (pulsante “Copia”), incollalo e premi <strong>Run ▶</strong>. Crea le 7 tabelle: <code className="font-mono2">leagues, teams, team_ht_stats, fixtures, favorites, api_requests_log, sync_jobs</code>. Puoi anche <a className="underline font-semibold" href="/schema.sql" download>⤓ scaricare il file schema.sql</a>.</li>
          <li>Torna in <strong>Panoramica</strong>, ricarica la pagina e clicca <strong>«Aggiorna DATI REALI (open data)»</strong> per riempire subito le tabelle con partite vere senza consumare richieste, oppure la sincronizzazione API-Football con la tua chiave. Il menu CAMPIONATO si riempirà da solo.</li>
        </ol>
        <p className="text-[12.5px] text-stone-500">Nota: le route server usano la <em>service role key</em>, quindi non servono policy RLS per far funzionare l’app; non esporre mai quella chiave nel browser.</p>
      </div>
      <Code>{schemaSql}</Code>
    </section>

    <Step n={7} title="Problemi frequenti e cosa significano gli avvisi">
      <div className="overflow-x-auto"><table className="w-full text-[12.5px] border rounded-xl overflow-hidden"><thead className="bg-stone-100 text-left"><tr><th className="px-3 py-2 border">Avviso</th><th className="px-3 py-2 border">Causa probabile</th><th className="px-3 py-2 border">Cosa fare</th></tr></thead><tbody>{[
        ['“Chiave non configurata” dopo averla inserita','Redeploy mancante o nome variabile errato','Controlla che si chiami esattamente API_FOOTBALL_KEY e fai Redeploy'],
        ['Errore “plan” / stagione non coperta','Il Free non include quella stagione/campionato','Prova un altra stagione; verifica la copertura su api-sports.io → Coverage'],
        ['Limite richieste raggiunto (429)','Hai finito le 100 richieste giornaliere','Aspetta il reset (00:00 UTC); intanto usi la cache'],
        ['“Dato non disponibile / n/d” su un parziale','API-Football non fornisce score.halftime per quella partita/copertura','Normale per leghe minori: l app lo segnala e non inventa il dato'],
        ['Classifica ancora “DEMO” per una lega','Quella lega non è mai stata sincronizzata','Sincronizzala dalla Panoramica (1 richiesta)'],
        ['401 / chiave non valida','Chiave copiata male o rigenerata','Ricopiala dalla dashboard e aggiorna la variabile + redeploy'],
      ].map(r=><tr key={r[0]} className="border-t">{r.map((c,i)=><td key={i} className="px-3 py-2 border align-top">{c}</td>)}</tr>)}</tbody></table></div>
      <p>Endpoint usati dall app (sempre e solo dal server): {status ? status.apiFootball.endpointsUsed.join(' · ') : 'GET /fixtures?league={id}&season={yyyy}&status=FT'}.</p>
    </Step>

    <section className="card p-5 sm:p-6"><h2 className="font-display font-black text-lg">🛡️ Regole di sicurezza riassunte</h2><ul className="list-disc ml-5 mt-2 space-y-1.5 text-[13.5px] text-stone-700 leading-relaxed"><li>La chiave vive <strong>solo</strong> in <code className="font-mono2">API_FOOTBALL_KEY</code> sul server (Vercel) o nel tuo <code className="font-mono2">.env</code> locale.</li><li>Mai prefissi <code className="font-mono2">VITE_</code>/<code className="font-mono2">NEXT_PUBLIC_</code> per i segreti: finirebbero nel JavaScript del browser, visibili a chiunque.</li><li>Il browser chiama solo le nostre route <code className="font-mono2">/api/*</code>; sono loro a parlare con api-sports.io aggiungendo l header segreto.</li><li>Se la chiave trapela: rigenerala subito dalla dashboard api-sports.io e aggiorna la variabile.</li><li>Rispetta termini e limiti del tuo piano API-Football: questa app non aggira limiti né copia dati da siti di pronostici.</li></ul></section>
  </div>;
}
