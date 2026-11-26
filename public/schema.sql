-- ============================================================
-- PrimoTempo.stats — schema database Supabase (Postgres)
-- Come usarlo: Supabase Dashboard -> SQL Editor -> New query ->
-- incolla TUTTO questo file -> Run. Poi ricarica l'app e, con la
-- tua API_FOOTBALL_KEY configurata, sincronizza un campionato
-- dalla Panoramica per riempire le tabelle con dati reali.
-- ============================================================

create table if not exists leagues (
  id serial primary key,
  api_league_id integer,
  name text not null,
  country text,
  season integer,
  logo text,
  is_demo boolean
);

create table if not exists teams (
  id serial primary key,
  api_team_id integer,
  league_id integer references leagues(id) on delete set null,
  name text not null,
  short_name text,
  country text,
  logo text,
  founded integer
);

create table if not exists team_ht_stats (
  id serial primary key,
  team_id integer references teams(id) on delete set null,
  league_id integer references leagues(id) on delete set null,
  season integer,
  scope text,
  played integer,
  ht_goals_for integer,
  ht_goals_against integer,
  ht_over05 integer,
  ht_over15 integer,
  ht_btts integer,
  ht_scored integer,
  ht_conceded integer,
  ht_clean_sheet integer,
  ht_failed_score integer,
  ht_wins integer,
  ht_draws integer,
  ht_losses integer,
  avg_ht_total numeric,
  pct_over05 numeric,
  pct_scored numeric,
  last5_ht text,
  minute_0_15 integer,
  minute_16_30 integer,
  minute_31_45 integer,
  minute_46_60 integer,
  minute_61_75 integer,
  minute_76_90 integer,
  source text,
  updated_at timestamptz
);

create table if not exists fixtures (
  id serial primary key,
  api_fixture_id integer,
  league_id integer references leagues(id) on delete set null,
  home_team_id integer references teams(id) on delete set null,
  away_team_id integer references teams(id) on delete set null,
  home_name text,
  away_name text,
  fixture_date timestamptz,
  status text,
  ht_home integer,
  ht_away integer,
  ft_home integer,
  ft_away integer,
  round text,
  venue text,
  source text
);

create table if not exists favorites (
  id serial primary key,
  team_id integer references teams(id) on delete set null,
  note text,
  created_at timestamptz
);

create table if not exists api_requests_log (
  id serial primary key,
  usage_date text,
  endpoint text,
  status text,
  note text,
  created_at timestamptz
);

create table if not exists sync_jobs (
  id serial primary key,
  api_league_id integer,
  season integer,
  status text,
  requests_used integer,
  message text,
  created_at timestamptz
);

-- Righe base dei campionati supportati (stagione 2024 = 2024-25).
-- Esegui questo blocco una sola volta: se lo riesegui, rimuovi prima i duplicati.
insert into leagues (api_league_id, name, country, season, is_demo) values
  (135, 'Serie A', 'Italia', 2024, false),
  (39,  'Premier League', 'Inghilterra', 2024, false),
  (140, 'La Liga', 'Spagna', 2024, false),
  (78,  'Bundesliga', 'Germania', 2024, false),
  (61,  'Ligue 1', 'Francia', 2024, false),
  (88,  'Eredivisie', 'Paesi Bassi', 2024, false);

-- Aggiorna subito la cache dello schema di PostgREST,
-- cosi le API vedono le nuove tabelle senza attese.
notify pgrst, 'reload schema';
