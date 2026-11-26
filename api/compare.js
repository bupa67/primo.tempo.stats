import supabase from './db-client.js';

export default async function handler(req, res) {
  res.setHeader('Access-Control-Allow-Origin', '*');
  res.setHeader('Access-Control-Allow-Methods', 'GET, OPTIONS');
  res.setHeader('Access-Control-Allow-Headers', 'Content-Type, Authorization');
  if (req.method === 'OPTIONS') return res.status(204).end();
  try {
    const a = Number(req.query.a); const b = Number(req.query.b);
    if (!a || !b) return res.status(400).json({ error: 'Parametri a e b (id squadra) obbligatori' });
    const load = async (id) => {
      const { data: team } = await supabase.from('teams').select('*, leagues(*)').eq('id', id).single();
      const { data: stats } = await supabase.from('team_ht_stats').select('*').eq('team_id', id).eq('scope','all').maybeSingle();
      return { team, league: team?.leagues, stats };
    };
    const [ta, tb] = await Promise.all([load(a), load(b)]);
    const pct = (s, n) => s?.played ? Math.round((s[n]/s.played)*1000)/10 : null;
    const combined = (ta.stats && tb.stats) ? Math.round(((pct(ta.stats,'ht_over05')+pct(tb.stats,'ht_over05'))/2)*0.65 + ((pct(ta.stats,'ht_scored')+pct(tb.stats,'ht_scored')+pct(ta.stats,'ht_conceded')+pct(tb.stats,'ht_conceded'))/4)*0.35) : null;
    return res.status(200).json({ a: ta, b: tb, combined_ht_goal_probability: combined });
  } catch (err) { return res.status(500).json({ error: err.message }); }
}
