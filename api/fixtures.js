import supabase from './db-client.js';

export default async function handler(req, res) {
  res.setHeader('Access-Control-Allow-Origin', '*');
  res.setHeader('Access-Control-Allow-Methods', 'GET, OPTIONS');
  res.setHeader('Access-Control-Allow-Headers', 'Content-Type, Authorization');
  if (req.method === 'OPTIONS') return res.status(204).end();
  try {
    const type = req.query.type || 'all';
    let q = supabase.from('fixtures').select('*, leagues(*)').order('fixture_date', { ascending: type !== 'recent' });
    if (type === 'upcoming') q = q.eq('status', 'NS');
    if (type === 'recent') q = q.eq('status', 'FT');
    if (req.query.league_id && req.query.league_id !== 'all') q = q.eq('league_id', Number(req.query.league_id));
    q = q.limit(80);
    const { data, error } = await q;
    if (error) throw error;
    // Probabilità indicativa gol 1°T: media tra % Over 0.5 HT e propensione a segnare/subire nel 1°T delle due squadre.
    // È una stima statistica descrittiva, NON una previsione certa né un consiglio di scommessa.
    const { data: stats } = await supabase.from('team_ht_stats').select('*').eq('scope', 'all');
    const byTeam = new Map((stats || []).map(s => [s.team_id, s]));
    const enriched = (data || []).map(f => {
      const h = byTeam.get(f.home_team_id); const a = byTeam.get(f.away_team_id);
      let probability = null; let method = null;
      if (h && a) {
        const pct = (s, n) => s.played ? (s[n] / s.played) * 100 : 0;
        const base = (pct(h,'ht_over05') + pct(a,'ht_over05')) / 2;
        const attack = (pct(h,'ht_scored') + pct(a,'ht_scored') + pct(h,'ht_conceded') + pct(a,'ht_conceded')) / 4;
        probability = Math.round(Math.min(97, Math.max(8, base * 0.65 + attack * 0.35)));
        method = 'Media ponderata: 65% frequenza Over 0.5 nel 1°T + 35% propensione a segnare/subire nel 1°T (dati in cache).';
      }
      return { ...f, league: f.leagues, ht_goal_probability: probability, probability_method: method };
    });
    return res.status(200).json(enriched);
  } catch (err) { return res.status(500).json({ error: err.message }); }
}
