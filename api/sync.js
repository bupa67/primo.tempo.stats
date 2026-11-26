import supabase from './db-client.js';

const BASE = 'https://v3.football.api-sports.io';

async function logRequest(endpoint, status, note = '') {
  const today = new Date().toISOString().slice(0,10);
  await supabase.from('api_requests_log').insert({ usage_date: today, endpoint, status, note, created_at: new Date().toISOString() });
}
// Le colonne created_at non hanno default nel DB: le compiliamo sempre noi,
// così ordinamento "ultime sincronizzazioni" e date mostrate sono corretti.
function logJob(fields) {
  return supabase.from('sync_jobs').insert({ created_at: new Date().toISOString(), ...fields });
}
async function usageToday() {
  const today = new Date().toISOString().slice(0,10);
  const { count } = await supabase.from('api_requests_log').select('id', { count: 'exact', head: true }).eq('usage_date', today);
  return count || 0;
}
function explainApiErrors(errors) {
  const txt = JSON.stringify(errors || {}).toLowerCase();
  if (txt.includes('plan') || txt.includes('subscription')) return 'Il tuo piano API-Football non copre questa stagione/campionato (errore "plan"). Prova una stagione inclusa nel piano gratuito oppure verifica la copertura nella dashboard api-sports.io. Nessun dato è stato inventato.';
  if (txt.includes('request') || txt.includes('limit') || txt.includes('too many')) return 'Limite di richieste del piano raggiunto. Attendi il reset giornaliero (00:00 UTC) o riduci le sincronizzazioni: i dati già in cache restano consultabili.';
  if (txt.includes('season')) return 'Stagione non disponibile per questo campionato/piano. Controlla le stagioni coperte dall endpoint /leagues.';
  if (txt.includes('key') || txt.includes('token') || txt.includes('unauthorized')) return 'Chiave API non valida o non attiva. Ricopiala dalla dashboard api-sports.io nella variabile d ambiente API_FOOTBALL_KEY e fai un nuovo deploy.';
  return 'API-Football ha restituito un errore: ' + JSON.stringify(errors);
}

export default async function handler(req, res) {
  res.setHeader('Access-Control-Allow-Origin', '*');
  res.setHeader('Access-Control-Allow-Methods', 'POST, OPTIONS');
  res.setHeader('Access-Control-Allow-Headers', 'Content-Type, Authorization');
  if (req.method === 'OPTIONS') return res.status(204).end();
  if (req.method !== 'POST') return res.status(405).json({ error: 'Metodo non consentito' });
  try {
    const { api_league_id, season = 2024, force = false } = req.body || {};
    const leagueApiId = Number(api_league_id);
    const seasonNum = Number(season);
    if (!leagueApiId) return res.status(400).json({ error: 'Seleziona un campionato (api_league_id) da sincronizzare.' });

    // 1) Chiave solo lato server — mai dal browser, mai in chat.
    const key = (process.env.API_FOOTBALL_KEY || '').trim();
    if (!key) {
      await logJob({ api_league_id: leagueApiId, season: seasonNum, status: 'blocked_no_key', requests_used: 0, message: 'Sincronizzazione non avviata: API_FOOTBALL_KEY non configurata sul server. Modalità DEMO attiva.' });
      return res.status(400).json({ code: 'NO_API_KEY', error: 'Chiave API non configurata sul server.', detail: 'Imposta la variabile d ambiente API_FOOTBALL_KEY sul tuo hosting (es. Vercel → Settings → Environment Variables) e fai un nuovo deploy. Non incollare mai la chiave nel browser o in chat. Vedi la pagina Guida API.', guide: '/guida' });
    }

    // 2) Controllo cache: se già sincronizzato nelle ultime 12h, non sprecare richieste.
    if (!force) {
      const since = new Date(Date.now() - 12 * 3600 * 1000).toISOString();
      const { data: recent } = await supabase.from('sync_jobs').select('*').eq('api_league_id', leagueApiId).eq('season', seasonNum).eq('status','success').gte('created_at', since).order('created_at',{ascending:false}).limit(1).maybeSingle();
      if (recent) return res.status(200).json({ cached: true, message: 'Dati già sincronizzati nelle ultime 12 ore: nessuna richiesta API consumata. Usa "Forza aggiornamento" solo se necessario.', job: recent });
    }

    // 3) Controllo limite giornaliero (margine di sicurezza: ci fermiamo a -5 dal limite).
    const limit = Number(process.env.API_FOOTBALL_DAILY_LIMIT || 100);
    const used = await usageToday();
    if (used >= limit - 5) {
      await logJob({ api_league_id: leagueApiId, season: seasonNum, status: 'blocked_limit', requests_used: 0, message: `Limite giornaliero quasi raggiunto (${used}/${limit}). Sincronizzazione rimandata.` });
      return res.status(429).json({ code: 'DAILY_LIMIT', error: `Limite giornaliero quasi raggiunto (${used}/${limit} richieste).`, detail: 'Per proteggere il tuo piano la sincronizzazione è bloccata. I dati in cache restano disponibili; riprova dopo il reset giornaliero (00:00 UTC).' });
    }

    // 4) UNA sola richiesta per campionato+stagione: da /fixtures ricaviamo i parziali 1°T (score.halftime).
    const endpoint = `/fixtures?league=${leagueApiId}&season=${seasonNum}&status=FT`;
    const apiRes = await fetch(BASE + endpoint, { headers: { 'x-apisports-key': key } });
    await logRequest(endpoint, String(apiRes.status));
    const json = await apiRes.json().catch(() => ({}));
    const errors = json?.errors;
    const hasErrors = errors && ((Array.isArray(errors) && errors.length) || (typeof errors === 'object' && Object.keys(errors).length));
    if (!apiRes.ok || hasErrors) {
      const msg = explainApiErrors(errors);
      await logJob({ api_league_id: leagueApiId, season: seasonNum, status: 'failed', requests_used: 1, message: msg });
      return res.status(502).json({ code: 'API_FOOTBALL_ERROR', error: msg, rawStatus: apiRes.status });
    }
    const fixtures = json?.response || [];
    if (!fixtures.length) {
      const msg = 'Nessuna partita conclusa restituita per questo campionato/stagione. Possibili cause: stagione non coperta dal piano, campionato senza copertura "fixtures" o nessun match con stato FT. Dato segnalato come NON DISPONIBILE.';
      await logJob({ api_league_id: leagueApiId, season: seasonNum, status: 'empty', requests_used: 1, message: msg });
      return res.status(200).json({ cached: false, fixtures: 0, message: msg });
    }

    // 5) Lega e squadre
    const lg = fixtures[0].league;
    const dbNotReady = (cause) => res.status(503).json({ code: 'DB_NOT_READY', error: 'Database non inizializzato: mancano le tabelle dell’app nel database collegato.', detail: 'La chiave API funziona e le partite sono state ricevute, ma non è stato possibile salvarle (' + (cause?.message || cause || 'tabella assente') + '). Soluzione: nel tuo progetto Supabase apri SQL Editor, incolla ed esegui lo SQL della Guida API (sezione «Database: crea le tabelle»), poi riprova la sincronizzazione. Nessun’altra richiesta API serve ripeterla subito: attendi di aver creato le tabelle.', guide: '/guida#database' });
    const leagueSel = await supabase.from('leagues').select('*').eq('api_league_id', leagueApiId).eq('season', seasonNum).maybeSingle();
    if (leagueSel.error) return dbNotReady(leagueSel.error);
    let leagueRow = leagueSel.data;
    if (!leagueRow) {
      const ins = await supabase.from('leagues').insert({ api_league_id: leagueApiId, name: lg.name, country: lg.country || '', season: seasonNum, logo: lg.logo || '', is_demo: false }).select().single();
      if (ins.error || !ins.data) return dbNotReady(ins.error);
      leagueRow = ins.data;
    } else if (leagueRow.is_demo) {
      await supabase.from('leagues').update({ is_demo: false }).eq('id', leagueRow.id);
    }
    // Squadre in blocco (1 query + eventuali inserimenti) per stare nei timeout serverless
    const apiTeams = new Map();
    fixtures.forEach(f => { apiTeams.set(f.teams.home.id, f.teams.home); apiTeams.set(f.teams.away.id, f.teams.away); });
    const teamMap = new Map();
    const { data: existingTeams } = await supabase.from('teams').select('*').in('api_team_id', [...apiTeams.keys()]);
    (existingTeams || []).forEach(t => teamMap.set(t.api_team_id, t));
    for (const t of apiTeams.values()) {
      if (teamMap.has(t.id)) continue;
      const { data: nw } = await supabase.from('teams').insert({ api_team_id: t.id, league_id: leagueRow.id, name: t.name, short_name: t.name.slice(0,3).toUpperCase(), country: lg.country || '', logo: t.logo || '' }).select().single();
      if (nw) teamMap.set(t.id, nw);
    }
    const { data: existingFx } = await supabase.from('fixtures').select('id, api_fixture_id').in('api_fixture_id', fixtures.map(f => f.fixture.id));
    const fxMap = new Map((existingFx || []).map(x => [x.api_fixture_id, x.id]));

    const agg = new Map();
    const blank = () => ({ played:0, gf:0, ga:0, over05:0, over15:0, btts:0, scored:0, conceded:0, cs:0, fts:0, w:0, d:0, l:0 });
    const bump = (teamDbId, scope, gf, ga) => {
      const k = teamDbId + ':' + scope; if (!agg.has(k)) agg.set(k, { ...blank(), team_id: teamDbId, scope });
      const s = agg.get(k); s.played++; s.gf += gf; s.ga += ga;
      if (gf + ga >= 1) s.over05++; if (gf + ga >= 2) s.over15++; if (gf > 0 && ga > 0) s.btts++;
      if (gf > 0) s.scored++; else s.fts++; if (ga > 0) s.conceded++; else s.cs++;
      if (gf > ga) s.w++; else if (gf === ga) s.d++; else s.l++;
    };
    let savedFx = 0; let skippedNoHt = 0;
    const fxToInsert = []; const last5 = new Map();
    const sortedFx = [...fixtures].sort((a,b) => new Date(a.fixture.date) - new Date(b.fixture.date));
    for (const f of sortedFx) {
      const htH = f.score?.halftime?.home; const htA = f.score?.halftime?.away;
      const home = teamMap.get(f.teams.home.id); const away = teamMap.get(f.teams.away.id);
      if (!home || !away) continue;
      const row = { api_fixture_id: f.fixture.id, league_id: leagueRow.id, home_team_id: home.id, away_team_id: away.id, home_name: f.teams.home.name, away_name: f.teams.away.name, fixture_date: f.fixture.date, status: 'FT', ht_home: htH, ht_away: htA, ft_home: f.goals.home, ft_away: f.goals.away, round: f.league.round || '', venue: f.fixture.venue?.name || '', source: 'api-football' };
      const exId = fxMap.get(f.fixture.id);
      if (exId) await supabase.from('fixtures').update(row).eq('id', exId); else fxToInsert.push(row);
      savedFx++;
      if (htH === null || htH === undefined || htA === null || htA === undefined) { skippedNoHt++; continue; }
      bump(home.id, 'all', htH, htA); bump(home.id, 'home', htH, htA);
      bump(away.id, 'all', htA, htH); bump(away.id, 'away', htA, htH);
      const push5 = (tid, txt) => { if (!last5.has(tid)) last5.set(tid, []); const a = last5.get(tid); a.push(txt); if (a.length > 5) a.shift(); };
      push5(home.id, `${htH}-${htA}`); push5(away.id, `${htA}-${htH}`);
    }
    if (fxToInsert.length) await supabase.from('fixtures').insert(fxToInsert);
    // I dati reali sostituiscono (non si sommano a) eventuali righe demo/live precedenti di questa lega/stagione
    await supabase.from('team_ht_stats').delete().eq('league_id', leagueRow.id).eq('season', seasonNum);
    await supabase.from('fixtures').delete().eq('league_id', leagueRow.id).eq('source', 'demo');
    const now = new Date().toISOString();
    const statRows = [...agg.values()].map(s => ({ team_id: s.team_id, league_id: leagueRow.id, season: seasonNum, scope: s.scope, played: s.played, ht_goals_for: s.gf, ht_goals_against: s.ga, ht_over05: s.over05, ht_over15: s.over15, ht_btts: s.btts, ht_scored: s.scored, ht_conceded: s.conceded, ht_clean_sheet: s.cs, ht_failed_score: s.fts, ht_wins: s.w, ht_draws: s.d, ht_losses: s.l, avg_ht_total: s.played ? Math.round(((s.gf+s.ga)/s.played)*100)/100 : 0, pct_over05: s.played ? Math.round((s.over05/s.played)*1000)/10 : 0, pct_scored: s.played ? Math.round((s.scored/s.played)*1000)/10 : 0, last5_ht: s.scope === 'all' ? (last5.get(s.team_id) || []).join(',') : '', source: 'api-football', updated_at: now }));
    if (statRows.length) await supabase.from('team_ht_stats').insert(statRows);
    const message = `Sincronizzazione completata: ${savedFx} partite salvate, ${statRows.length} righe di statistiche 1°T calcolate. Richieste API usate: 1.${skippedNoHt ? ' Attenzione: ' + skippedNoHt + ' partite senza parziale 1°T (score.halftime assente) sono state escluse dai conteggi HT e segnalate, non stimate.' : ''}`;
    const { data: job } = await logJob({ api_league_id: leagueApiId, season: seasonNum, status: 'success', requests_used: 1, message }).select().single();
    return res.status(200).json({ cached: false, fixtures: savedFx, statsRows: statRows.length, skippedNoHt, message, job });
  } catch (err) {
    console.error('sync error', err);
    return res.status(500).json({ error: err.message });
  }
}
