import supabase from './db-client.js';

export default async function handler(req, res) {
  res.setHeader('Access-Control-Allow-Origin', '*');
  res.setHeader('Access-Control-Allow-Methods', 'GET, OPTIONS');
  res.setHeader('Access-Control-Allow-Headers', 'Content-Type, Authorization');
  if (req.method === 'OPTIONS') return res.status(204).end();
  try {
    const id = req.query.id;
    if (id) {
      const { data: team, error } = await supabase.from('teams').select('*, leagues(*)').eq('id', Number(id)).single();
      if (error) throw error;
      const { data: stats } = await supabase.from('team_ht_stats').select('*, leagues(*)').eq('team_id', Number(id)).order('scope', { ascending: true });
      const { data: homeFx } = await supabase.from('fixtures').select('*').eq('home_team_id', Number(id)).order('fixture_date', { ascending: false }).limit(20);
      const { data: awayFx } = await supabase.from('fixtures').select('*').eq('away_team_id', Number(id)).order('fixture_date', { ascending: false }).limit(20);
      const fixtures = [...(homeFx || []), ...(awayFx || [])].sort((a,b)=> new Date(b.fixture_date)-new Date(a.fixture_date)).slice(0,20);
      return res.status(200).json({ team, league: team.leagues, stats: stats || [], fixtures });
    }
    let q = supabase.from('teams').select('*, leagues(*)').order('name', { ascending: true });
    if (req.query.league_id && req.query.league_id !== 'all') q = q.eq('league_id', Number(req.query.league_id));
    if (req.query.q) q = q.ilike('name', `%${req.query.q}%`);
    const { data, error } = await q;
    if (error) throw error;
    return res.status(200).json(data);
  } catch (err) { return res.status(500).json({ error: err.message }); }
}
