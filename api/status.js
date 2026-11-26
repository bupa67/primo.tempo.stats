import supabase from './db-client.js';

export default async function handler(req, res) {
  res.setHeader('Access-Control-Allow-Origin', '*');
  res.setHeader('Access-Control-Allow-Methods', 'GET, OPTIONS');
  res.setHeader('Access-Control-Allow-Headers', 'Content-Type, Authorization');
  if (req.method === 'OPTIONS') return res.status(204).end();
  try {
    // SICUREZZA: leggiamo la chiave SOLO lato server. Al browser restituiamo
    // esclusivamente un booleano: la chiave non viene mai inviata al client.
    const key = process.env.API_FOOTBALL_KEY || '';
    const hasApiKey = Boolean(key.trim().length >= 10);
    const today = new Date().toISOString().slice(0, 10);
    const dailyLimit = Number(process.env.API_FOOTBALL_DAILY_LIMIT || 100);

    const [usageRes, leaguesRes, teamsRes, fixturesRes, statsRes, jobsRes] = await Promise.all([
      supabase.from('api_requests_log').select('id', { count: 'exact', head: true }).eq('usage_date', today),
      supabase.from('leagues').select('id', { count: 'exact', head: true }),
      supabase.from('teams').select('id', { count: 'exact', head: true }),
      supabase.from('fixtures').select('id', { count: 'exact', head: true }),
      supabase.from('team_ht_stats').select('id, source, updated_at').order('updated_at', { ascending: false }).limit(1),
      supabase.from('sync_jobs').select('*').order('created_at', { ascending: false }).limit(5),
    ]);
    const usageToday = usageRes.count || 0;
    const latestStats = statsRes.data?.[0] || null;
    // Non maschiamo gli errori DB come "0 righe": se le tabelle mancano (es. database
    // appena creato nel proprio deployment), lo segnaliamo esplicitamente al frontend.
    const firstDbError = [usageRes, leaguesRes, teamsRes, fixturesRes, statsRes, jobsRes].find(r => r.error)?.error || null;
    return res.status(200).json({
      dbOk: !firstDbError,
      dbError: firstDbError
        ? 'Database non inizializzato o non raggiungibile (' + firstDbError.message + '). Se è un tuo deployment, crea le tabelle con lo SQL nella Guida API (sezione Database) nel SQL Editor di Supabase, poi ricarica la pagina.'
        : null,
      hasApiKey,
      mode: hasApiKey ? 'live' : 'demo',
      envVarName: 'API_FOOTBALL_KEY',
      keyExposedToBrowser: false,
      dailyLimit,
      usageToday,
      remainingEstimate: Math.max(0, dailyLimit - usageToday),
      usagePct: Math.min(100, Math.round((usageToday / Math.max(1, dailyLimit)) * 100)),
      cache: {
        leagues: leaguesRes.count || 0,
        teams: teamsRes.count || 0,
        fixtures: fixturesRes.count || 0,
        latestStatsSource: latestStats?.source || null,
        latestStatsUpdatedAt: latestStats?.updated_at || null,
      },
      recentSyncJobs: jobsRes.data || [],
      apiFootball: {
        baseUrl: 'https://v3.football.api-sports.io',
        headerName: 'x-apisports-key',
        endpointsUsed: ['GET /fixtures?league={id}&season={yyyy}&status=FT', 'GET /leagues', 'GET /status (verifica account, solo da pulsante dedicato)'],
        note: 'Il piano gratuito API-Football prevede in genere 100 richieste/giorno e 10/minuto e accesso limitato ad alcune stagioni. I limiti effettivi dipendono dal tuo piano: verificali nella dashboard api-sports.io.',
      },
      checkedAt: new Date().toISOString(),
      message: hasApiKey
        ? 'Chiave API rilevata sul server. Puoi sincronizzare i dati reali: verranno salvati in cache per non sprecare richieste.'
        : (latestStats && latestStats.source !== 'demo')
          ? 'Nessuna chiave API-Football sul server, ma la cache contiene DATI REALI da open data (risultati ufficiali con parziali 1°T): classifica e schede sono calcolate su partite vere. Puoi aggiornarli dal riquadro sincronizzazione (pulsante giallo, nessuna chiave richiesta). Per i dati live via API-Football segui la Guida API.'
          : 'Nessuna chiave API configurata sul server. Stai vedendo dati DIMOSTRATIVI (etichettati DEMO), utili per esplorare l interfaccia. Segui la Guida API per collegare la tua chiave in modo sicuro.',
    });
  } catch (err) {
    console.error('status error', err);
    return res.status(500).json({ error: err.message });
  }
}
