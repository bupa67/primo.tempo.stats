import supabase from './db-client.js';

export default async function handler(req, res) {
  res.setHeader('Access-Control-Allow-Origin', '*');
  res.setHeader('Access-Control-Allow-Methods', 'GET, POST, DELETE, OPTIONS');
  res.setHeader('Access-Control-Allow-Headers', 'Content-Type, Authorization');
  if (req.method === 'OPTIONS') return res.status(204).end();
  try {
    if (req.method === 'GET') {
      const { data, error } = await supabase.from('favorites').select('*, teams(*, leagues(*))').order('created_at', { ascending: false });
      if (error) throw error;
      return res.status(200).json(data);
    }
    if (req.method === 'POST') {
      const { team_id, note } = req.body || {};
      if (!team_id) return res.status(400).json({ error: 'team_id obbligatorio' });
      const { data: existing } = await supabase.from('favorites').select('*').eq('team_id', Number(team_id)).maybeSingle();
      if (existing) return res.status(200).json(existing);
      const { data, error } = await supabase.from('favorites').insert({ team_id: Number(team_id), note: note || '', created_at: new Date().toISOString() }).select().single();
      if (error) throw error;
      return res.status(201).json(data);
    }
    if (req.method === 'DELETE') {
      const id = req.body?.id || req.query.id; const team_id = req.body?.team_id || req.query.team_id;
      let q = supabase.from('favorites').delete();
      if (id) q = q.eq('id', Number(id)); else if (team_id) q = q.eq('team_id', Number(team_id)); else return res.status(400).json({ error: 'id o team_id obbligatorio' });
      const { error } = await q; if (error) throw error;
      return res.status(200).json({ ok: true });
    }
    return res.status(405).json({ error: 'Metodo non consentito' });
  } catch (err) { return res.status(500).json({ error: err.message }); }
}
