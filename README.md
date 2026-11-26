# PrimoTempo.stats — Gol nel primo tempo con API-Football

Web app in italiano per analizzare i **gol nel 1° tempo**: classifica “Top Primo Tempo” per % di partite con gol entro il 45′, schede squadra, confronto testa-a-testa e indice statistico per le prossime partite. I dati reali arrivano da **API-Football (api-sports.io)** tramite route server sicure e vengono **salvati in cache su Supabase** per rispettare i limiti del piano.

> 🔑 **Non incollare mai la tua chiave API in chat, nel browser o nel codice.** Va configurata solo come variabile d'ambiente `API_FOOTBALL_KEY` sul server (vedi sotto). Senza chiave l'app funziona in **modalità DEMO** con dati illustrativi chiaramente etichettati.

## Avvio rapido

### Opzione A — in locale (consigliata per provare la tua chiave)
1. Registrati gratis su https://api-sports.io e copia la tua **API Key** dalla dashboard.
2. Crea un file `.env` nella radice del progetto (copia da `.env.example`) e compila **solo sul tuo PC**:
   ```
   API_FOOTBALL_KEY=la-tua-chiave-qui-solo-in-questo-file
   API_FOOTBALL_DAILY_LIMIT=100
   ```
3. Installa e avvia con le route API incluse:
   ```bash
   npm install
   npx vercel dev
   ```
4. Apri l'indirizzo mostrato (di solito http://localhost:3000), vai in **Panoramica → Sincronizza dati reali** e sincronizza un campionato (costa **1 richiesta API**).

### Opzione B — sul tuo account Vercel
1. Importa il repository su vercel.com e fai il primo deploy.
2. **Settings → Environment Variables**: aggiungi `API_FOOTBALL_KEY` (Production). Facoltativo: `API_FOOTBALL_DAILY_LIMIT`.
3. **Deployments → Redeploy** (le variabili si attivano solo dopo un nuovo deploy).
4. Verifica in Panoramica che il banner dica “Chiave configurata sul server”, poi sincronizza.

> ⚠️ Nel tuo deployment mantieni anche le variabili Supabase già presenti nel progetto (servono per la cache), oppure collega un tuo progetto Supabase ricreando le tabelle: `leagues`, `teams`, `team_ht_stats`, `fixtures`, `favorites`, `api_requests_log`, `sync_jobs`.

## Come vengono gestiti i limiti API
- Piano Free (tipico): **100 richieste/giorno**, ~10/minuto, stagioni limitate — verifica i tuoi valori nella dashboard.
- **1 richiesta per campionato+stagione** (`GET /fixtures?league=…&season=…&status=FT`): dai parziali `score.halftime` vengono calcolate tutte le statistiche 1°T.
- Cache persistente: navigazione e classifiche leggono dal database → **0 richieste**.
- Anti-spreco: blocchi se la stessa lega è già stata sincronizzata nelle ultime 12h (forzabile) e quando il conteggio giornaliero si avvicina al limite.
- Dati non coperti (stagione fuori piano, `score.halftime` assente, lega senza copertura) sono segnalati come **“non disponibili”**, mai inventati.

## Sicurezza della chiave
- Letta solo in `api/*.js` con `process.env.API_FOOTBALL_KEY`; al browser arriva solo `hasApiKey: true/false`.
- Mai variabili `VITE_*`/`NEXT_PUBLIC_*` per i segreti.
- Se la chiave viene esposta, rigenerala dalla dashboard api-sports.io.

## Struttura
- `api/` — route serverless Vercel (proxy sicuro verso `https://v3.football.api-sports.io`, header `x-apisports-key`).
- `src/` — frontend React + Vite + Tailwind (Panoramica, Classifica, Squadra, Confronta, Partite, Preferiti, Guida).
- Database Supabase — cache di campionati, squadre, partite, statistiche HT, log richieste e job di sincronizzazione.
