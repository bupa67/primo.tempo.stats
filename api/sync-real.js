import supabase from './db-client.js';
// sync-real.js — sincronizzazione da open data CSV
// Diagnostica distinta per lettura e inserimento.
function databaseError(res, phase, cause) {
  const message = safeMessage(cause);
  const code = safeCode(cause?.code);
  return res.status(503).json({
    phase,
    message,
    code,
    error: message, // Compatibilità con il client esistente
  });
}
const PHASE = {
  READ_LEAGUES: 'leagues.select',
  INSERT_LEAGUE: 'leagues.insert',
};
// Non serializzare l'errore completo, gli header o la configurazione.
function safeMessage(cause) {
  let text = String(cause?.message || 'Nessun dettaglio restituito dal database.');
  for (const [name, value] of Object.entries(process.env)) {
    if (value && value.length >= 8 && /key|token|password|secret|database_url/i.test(name)) {
      text = text.split(value).join('[omesso]');
    }
  }
  return text
    .replace(/(?:postgres(?:ql)?|https?):\/\/[^\s]+/gi, '[URL omesso]')
    .replace(/\b(?:Bearer|Basic)\s+[^\s,;]+/gi, '[autorizzazione omessa]')
    .replace(/\beyJ[\w-]+\.[\w-]+\.[\w-]+/g, '[token omesso]')
    .replace(/\bsb_(?:secret|publishable)_[\w-]+/g, '[chiave omessa]')
    .replace(/(api[_-]?key|password|access_token|refresh_token|secret|authorization)["']?\s*[:=]\s*["']?[^\s,;"']+/gi, '$1: [omesso]')
    .slice(0, 1500);
}
function safeCode(code) {
  if (code === null || code === undefined || code === '') return null;
  return safeMessage({ message: String(code) }).slice(0, 128);
}
// Fonte dati REALI senza chiave: gli open data CSV di football-data.co.uk
// (risultati ufficiali con parziale del 1° tempo: colonne HTHG/HTAG).
// Una sola richiesta HTTP per campionato+stagione, poi tutto in cache Supabase.
// Questa rotta NON sostituisce API-Football (api/sync.js resta per chi ha la
// propria chiave), ma permette all'app di lavorare con dati veri da subito.
const DIV_BY_API_LEAGUE = { 135: 'I1', 39: 'E0', 140: 'SP1', 78: 'D1', 61: 'F1', 88: 'N1' };
const ALIASES = {
  'Man City': 'Manchester City', 'Man United': 'Manchester United', "Nott'm Forest": 'Nottingham Forest',
  'Bayern Munich': 'Bayern Monaco', 'Dortmund': 'Borussia Dortmund', 'Frankfurt': 'Eintracht Francoforte',
  'RB Leipzig': 'RB Lipsia', 'Leipzig': 'RB Lipsia', 'Stuttgart': 'Stoccarda', 'Werder Bremen': 'Werder Brema',
  'Marseille': 'Marsiglia', 'Nice': 'Nizza', 'Lille': 'Lilla', 'Lyon': 'Lione',
  'Barcelona': 'Barcellona', 'Ath Madrid': 'Atlético Madrid', 'Athletico Madrid': 'Atlético Madrid',
  'Betis': 'Real Betis', 'Sociedad': 'Real Sociedad', 'Celta': 'Celta Vigo', 'Athletic Club': 'Athletic Club',
  'PSV Eindhoven': 'PSV Eindhoven',
};
function parseCsv(text) {
  const lines = text.split(/\r?\n/).filter(l => l.trim().length > 0);
  if (!lines.length) return [];
  const head = lines[0].split(',').map(h => h.trim());
  const idx = (name) => head.indexOf(name);
  const out = [];
  for (let i = 1; i < lines.length; i++) {
    const c = lines[i].split(',');
    const home = (c[idx('HomeTeam')] || '').trim();
    const away = (c[idx('AwayTeam')] || '').trim();
    if (!home || !away) continue;
    const num = (name) => { const v = parseInt(c[idx(name)], 10); return Number.isFinite(v) ? v : null; };
    out.push({
      date: (c[idx('Date')] || '').trim(), time: (c[idx('Time')] || '').trim(),
      home, away, htH: num('HTHG'), htA: num('HTAG'), ftH: num('FTHG'), ftA: num('FTAG'),
    });
  }
  return out;
}
function toIso(dateStr, timeStr) {
  // Date nei CSV: dd/mm/yyyy (stagioni recenti) o dd/mm/yy (vecchie)
  const m = /^([0-9]{2})\/([0-9]{2})\/([0-9]{2,4})$/.exec(dateStr || '');
  if (!m) return new Date().toISOString();
  let year = Number(m[3]); if (year < 100) year += 2000;
  const t = /^([0-9]{2}):([0-9]{2})/.exec(timeStr || '');
  const hh = t ? t[1] : '20:45'.slice(0, 2); const mm = t ? t[2] : '45';
  return new Date(Date.UTC(year, Number(m[2]) - 1, Number(m[1]), Number(hh), Number(mm))).toISOString();
}
const seasonCode = (y) => String(y).slice(2) + String(y + 1).slice(2); // 2024 -> "2425"
export default async function handler(req, res) {
  res.setHeader('Access-Control-Allow-Origin', '*');
  res.setHeader('Access-Control-Allow-Methods', 'POST, OPTIONS');
  res.setHeader('Access-Control-Allow-Headers', 'Content-Type, Authorization');
  if (req.method === 'OPTIONS') return res.status(204).end();
  if (req.method !== 'POST') return res.status(405).json({ error: 'Metodo non consentito' });
  let phase = null;
  try {
    const { api_league_id, season = 2024 } = req.body || {};
    const leagueApiId = Number(api_league_id); const seasonNum = Number(season);
    const div = DIV_BY_API_LEAGUE[leagueApiId];
    if (!div) return res.status(400).json({ code: 'LEAGUE_NOT_SUPPORTED', error: 'Campionato non coperto dagli open data CSV.', detail: 'Per questo campionato usa la sincronizzazione API-Football con la tua chiave (vedi Guida API).' });
    const LEAGUE_META = { 135: ['Serie A', 'Italia'], 39: ['Premier League', 'Inghilterra'], 140: ['La Liga', 'Spagna'], 78: ['Bundesliga', 'Germania'], 61: ['Ligue 1', 'Francia'], 88: ['Eredivisie', 'Paesi Bassi'] };
    phase = PHASE.READ_LEAGUES;
    const leagueSel = await supabase.from('leagues').select('*').eq('api_league_id', leagueApiId).eq('season', seasonNum).maybeSingle();
    if (leagueSel.error) return databaseError(res, phase, leagueSel.error);
    let leagueRow = leagueSel.data;
    if (!leagueRow) {
      // Tabella presente ma vuota (es. appena creata con schema.sql): crea la riga campionato da solo.
      const [lname, lcountry] = LEAGUE_META[leagueApiId] || ['Campionato ' + leagueApiId, ''];
      phase = PHASE.INSERT_LEAGUE;
      const ins = await supabase.from('leagues').insert({ api_league_id: leagueApiId, name: lname, country: lcountry, season: seasonNum, is_demo: false }).select().single();
      if (ins.error || !ins.data) return databaseError(res, phase, ins.error || { code: 'NO_ROW_RETURNED', message: 'Inserimento senza una riga restituita.' });
      leagueRow = ins.data;
    }
    phase = null;
    const url = `https://football-data.co.uk/mmz4281/${seasonCode(seasonNum)}/${div}.csv`;
    const csvRes = await fetch(url, { headers: { 'User-Agent': 'Mozilla/5.0 (compatible; PrimoTempoStats/1.0)' } });
    if (!csvRes.ok) {
      const msg = `File open data non disponibile per ${div} stagione ${seasonNum} (HTTP ${csvRes.status}). La stagione potrebbe non essere ancora pubblicata: dato segnalato come NON DISPONIBILE, nessun numero inventato.`;
      await supabase.from('sync_jobs').insert({ api_league_id: leagueApiId, season: seasonNum, status: 'empty_open_data', requests_used: 0, message: msg, created_at: new Date().toISOString() });
      return res.status(200).json({ cached: false, fixtures: 0, message: msg, sourceUrl: url });
    }
    const matches = parseCsv(await csvRes.text());
    const played = matches.filter(m => m.ftH !== null && m.ftA !== null);
    if (!played.length) return res.status(200).json({ cached: false, fixtures: 0, message: 'Il file scaricato non contiene partite concluse: dato non disponibile per questa stagione.', sourceUrl: url });
    // Squadre: riusa quelle esistenti (per nome/alias), crea le mancanti
    const { data: existingTeams } = await supabase.from('teams').select('*').eq('league_id', leagueRow.id);
    const byName = new Map((existingTeams || []).map(t => [t.name.toLowerCase(), t]));
    const teamMap = new Map();
    const ensureTeam = async (rawName) => {
      const name = ALIASES[rawName] || rawName;
      if (teamMap.has(name)) return teamMap.get(name);
      const found = byName.get(name.toLowerCase());
      if (found) { teamMap.set(name, found); return found; }
      const { data: nw, error } = await supabase.from('teams').insert({ league_id: leagueRow.id, name, short_name: name.slice(0, 3).toUpperCase(), country: leagueRow.country || '' }).select().single();
      if (error) throw error;
      teamMap.set(name, nw); return nw;
    };
    const agg = new Map();
    const blank = () => ({ played: 0, gf: 0, ga: 0, over05: 0, over15: 0, btts: 0, scored: 0, conceded: 0, cs: 0, fts: 0, w: 0, d: 0, l: 0 });
    const bump = (tid, scope, gf, ga) => {
      const k = tid + ':' + scope; if (!agg.has(k)) agg.set(k, { ...blank(), team_id: tid, scope });
      const s = agg.get(k); s.played++; s.gf += gf; s.ga += ga;
      if (gf + ga >= 1) s.over05++; if (gf + ga >= 2) s.over15++; if (gf > 0 && ga > 0) s.btts++;
      if (gf > 0) s.scored++; else s.fts++; if (ga > 0) s.conceded++; else s.cs++;
      if (gf > ga) s.w++; else if (gf === ga) s.d++; else s.l++;
    };
    const last5 = new Map();
    const fxRows = []; let skippedNoHt = 0;
    const sorted = [...played].sort((a, b) => toIso(a.date, a.time) < toIso(b.date, b.time) ? -1 : 1);
    for (const m of sorted) {
      const home = await ensureTeam(m.home); const away = await ensureTeam(m.away);
      fxRows.push({ league_id: leagueRow.id, home_team_id: home.id, away_team_id: away.id, home_name: home.name, away_name: away.name, fixture_date: toIso(m.date, m.time), status: 'FT', ht_home: m.htH, ht_away: m.htA, ft_home: m.ftH, ft_away: m.ftA, round: `${leagueRow.name} ${seasonNum}-${String(seasonNum + 1).slice(2)}`, venue: '', source: 'dati-reali-csv' });
      if (m.htH === null || m.htA === null) { skippedNoHt++; continue; }
      bump(home.id, 'all', m.htH, m.htA); bump(home.id, 'home', m.htH, m.htA);
      bump(away.id, 'all', m.htA, m.htH); bump(away.id, 'away', m.htA, m.htH);
      const push5 = (tid, txt) => { if (!last5.has(tid)) last5.set(tid, []); const a = last5.get(tid); a.push(txt); if (a.length > 5) a.shift(); };
      push5(home.id, `${m.htH}-${m.htA}`); push5(away.id, `${m.htA}-${m.htH}`);
    }
    // Sostituzione pulita: via le vecchie partite concluse e statistiche di questa lega/stagione
    // (le partite future "NS" restano, con la loro etichetta di fonte).
    await supabase.from('fixtures').delete().eq('league_id', leagueRow.id).eq('status', 'FT');
    for (let i = 0; i < fxRows.length; i += 200) {
      const { error } = await supabase.from('fixtures').insert(fxRows.slice(i, i + 200));
      if (error) throw error;
    }
    await supabase.from('team_ht_stats').delete().eq('league_id', leagueRow.id).eq('season', seasonNum);
    const now = new Date().toISOString();
    const statRows = [...agg.values()].map(s => ({ team_id: s.team_id, league_id: leagueRow.id, season: seasonNum, scope: s.scope, played: s.played, ht_goals_for: s.gf, ht_goals_against: s.ga, ht_over05: s.over05, ht_over15: s.over15, ht_btts: s.btts, ht_scored: s.scored, ht_conceded: s.conceded, ht_clean_sheet: s.cs, ht_failed_score: s.fts, ht_wins: s.w, ht_draws: s.d, ht_losses: s.l, avg_ht_total: s.played ? Math.round(((s.gf + s.ga) / s.played) * 100) / 100 : 0, pct_over05: s.played ? Math.round((s.over05 / s.played) * 1000) / 10 : 0, pct_scored: s.played ? Math.round((s.scored / s.played) * 1000) / 10 : 0, last5_ht: s.scope === 'all' ? (last5.get(s.team_id) || []).join(',') : '', source: 'dati-reali-csv', updated_at: now }));
    if (statRows.length) { const { error } = await supabase.from('team_ht_stats').insert(statRows); if (error) throw error; }
    await supabase.from('leagues').update({ is_demo: false }).eq('id', leagueRow.id);
    const message = `Dati REALI sincronizzati da open data: ${fxRows.length} partite concluse di ${leagueRow.name} ${seasonNum}-${String(seasonNum + 1).slice(2)}, ${statRows.length} righe di statistiche 1°T ricalcolate dai parziali ufficiali.${skippedNoHt ? ' ' + skippedNoHt + ' partite senza parziale 1°T escluse dai conteggi HT (non stimate).' : ''}`;
    await supabase.from('sync_jobs').insert({ api_league_id: leagueApiId, season: seasonNum, status: 'success_open_data', requests_used: 0, message, created_at: now });
    return res.status(200).json({ cached: false, fixtures: fxRows.length, statsRows: statRows.length, skippedNoHt, message, sourceUrl: url });
  } catch (err) {
    if (phase) return databaseError(res, phase, err);
    return res.status(500).json({ error: safeMessage(err) });
  }
}
