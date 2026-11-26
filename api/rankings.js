import supabase from './db-client.js';

const SORT_FIELDS = ['pct_over05','pct_scored','pct_over15','avg_ht_total','ht_goals_for','ht_goals_against','pct_btts_ht','played','ht_over05','ht_over15','ht_btts','ht_scored','ht_conceded'];

export default async function handler(req, res) {
  res.setHeader('Access-Control-Allow-Origin', '*');
  res.setHeader('Access-Control-Allow-Methods', 'GET, OPTIONS');
  res.setHeader('Access-Control-Allow-Headers', 'Content-Type, Authorization');
  if (req.method === 'OPTIONS') return res.status(204).end();
  try {
    const leagueId = req.query.league_id;
    const scope = ['all','home','away'].includes(req.query.scope) ? req.query.scope : 'all';
    const season = req.query.season ? Number(req.query.season) : 2024;
    const minPlayed = req.query.min_played ? Number(req.query.min_played) : 5;
    const sort = SORT_FIELDS.includes(req.query.sort) ? req.query.sort : 'pct_over05';
    const dir = req.query.dir === 'asc' ? 1 : -1;

    let q = supabase.from('team_ht_stats').select('*, teams(*), leagues(*)').eq('scope', scope).eq('season', season).gte('played', minPlayed);
    if (leagueId && leagueId !== 'all') q = q.eq('league_id', Number(leagueId));
    const { data, error } = await q;
    if (error) throw error;

    const rows = (data || []).map((r) => {
      const played = r.played || 0;
      const pct = (n) => played ? Math.round((n / played) * 1000) / 10 : 0;
      return {
        ...r,
        team: r.teams, league: r.leagues,
        pct_over05: r.pct_over05 !== null && r.pct_over05 !== undefined ? Number(r.pct_over05) : pct(r.ht_over05),
        pct_scored: r.pct_scored !== null && r.pct_scored !== undefined ? Number(r.pct_scored) : pct(r.ht_scored),
        pct_over15: pct(r.ht_over15),
        pct_btts_ht: pct(r.ht_btts),
        pct_conceded: pct(r.ht_conceded),
        pct_ht_leading: pct(r.ht_wins),
        avg_ht_for: played ? Math.round((r.ht_goals_for / played) * 100) / 100 : 0,
        avg_ht_against: played ? Math.round((r.ht_goals_against / played) * 100) / 100 : 0,
        avg_ht_total: r.avg_ht_total !== null && r.avg_ht_total !== undefined ? Number(r.avg_ht_total) : (played ? Math.round(((r.ht_goals_for + r.ht_goals_against) / played) * 100) / 100 : 0),
      };
    });
    rows.sort((a, b) => dir * ((a[sort] ?? 0) - (b[sort] ?? 0)) || (b.played - a.played));
    rows.forEach((r, i) => { r.rank = i + 1; });
    return res.status(200).json({ rows, total: rows.length, scope, season, sort, source: rows[0]?.source || 'demo', generatedAt: new Date().toISOString() });
  } catch (err) { return res.status(500).json({ error: err.message }); }
}
