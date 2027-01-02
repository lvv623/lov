-- STICKMAN: AFTERVERSE – Grundschema.
-- Geschrieben wird ausschließlich vom Spielserver (Rolle mit BYPASSRLS bzw. Tabellenbesitzer).
-- Clients mit dem öffentlichen anon-Key dürfen nur lesen, was die Policies am Ende erlauben.

create table public.profiles (
  id uuid primary key references auth.users (id) on delete cascade,
  name text not null check (char_length(name) between 3 and 16),
  name_key text generated always as (lower(name)) stored unique,
  friend_code text not null unique,
  fresh boolean not null default true,
  xp integer not null default 0 check (xp >= 0),
  shards integer not null default 0 check (shards >= 0),
  badge text,
  equipped_char text not null default 'ash',
  skins jsonb not null default '{}'::jsonb,
  daily_streak integer not null default 0,
  daily_on date,
  created_at timestamptz not null default now(),
  last_seen timestamptz not null default now()
);

create table public.inventory (
  user_id uuid not null references public.profiles (id) on delete cascade,
  item_id text not null,
  source text not null check (source in ('shop', 'level')),
  acquired_at timestamptz not null default now(),
  primary key (user_id, item_id)
);

-- Jede Bewegung der Währung, zur Nachvollziehbarkeit.
create table public.ledger (
  id bigint generated always as identity primary key,
  user_id uuid not null references public.profiles (id) on delete cascade,
  delta integer not null,
  reason text not null,
  ref text,
  at timestamptz not null default now()
);
create index ledger_user on public.ledger (user_id, at desc);

create table public.player_stats (
  user_id uuid primary key references public.profiles (id) on delete cascade,
  matches integer not null default 0,
  wins integer not null default 0,
  losses integer not null default 0,
  online integer not null default 0,
  seconds integer not null default 0,
  royale_wins integer not null default 0,
  tournament_wins integer not null default 0,
  dealt double precision not null default 0,
  recv double precision not null default 0,
  hits integer not null default 0,
  attacks integer not null default 0,
  kills integer not null default 0,
  deaths integer not null default 0,
  parries integer not null default 0,
  blocks integer not null default 0,
  throws integer not null default 0,
  specials integer not null default 0,
  ults integer not null default 0,
  max_combo integer not null default 0
);

create table public.friendships (
  requester uuid not null references public.profiles (id) on delete cascade,
  addressee uuid not null references public.profiles (id) on delete cascade,
  status text not null check (status in ('pending', 'accepted', 'blocked')),
  created_at timestamptz not null default now(),
  primary key (requester, addressee),
  check (requester <> addressee)
);
create index friendships_addressee on public.friendships (addressee);

create table public.messages (
  id bigint generated always as identity primary key,
  sender uuid not null references public.profiles (id) on delete cascade,
  recipient uuid not null references public.profiles (id) on delete cascade,
  body text not null check (char_length(body) between 1 and 300),
  read boolean not null default false,
  created_at timestamptz not null default now()
);
create index messages_pair on public.messages (least(sender, recipient), greatest(sender, recipient), id desc);
create index messages_unread on public.messages (recipient) where not read;

create table public.seasons (
  id integer primary key,
  name text not null,
  starts_at timestamptz not null,
  ends_at timestamptz not null
);
create table public.season_ratings (
  season_id integer not null references public.seasons (id) on delete cascade,
  user_id uuid not null references public.profiles (id) on delete cascade,
  rating integer not null,
  peak integer not null,
  wins integer not null default 0,
  losses integer not null default 0,
  primary key (season_id, user_id)
);
create index season_ladder on public.season_ratings (season_id, rating desc);

create table public.matches (
  id uuid primary key,
  mode text not null,
  map_name text not null,
  ranked boolean not null,
  winner integer not null,
  seconds integer not null,
  played_at timestamptz not null default now()
);
create table public.match_players (
  match_id uuid not null references public.matches (id) on delete cascade,
  slot integer not null,
  user_id uuid references public.profiles (id) on delete set null,
  name text not null,
  bot integer not null default 0,
  ch integer not null,
  skin integer not null,
  team integer not null,
  place integer not null,
  won boolean not null,
  quit boolean not null default false,
  xp integer not null default 0,
  shards integer not null default 0,
  rating_delta integer not null default 0,
  stats jsonb not null,
  primary key (match_id, slot)
);
create index match_players_user on public.match_players (user_id, match_id);

-- Replays: Startzustand plus Eingaben, gzip + base64.
create table public.replays (
  match_id uuid primary key references public.matches (id) on delete cascade,
  sim_version integer not null,
  data text not null
);

create table public.missions (
  user_id uuid not null references public.profiles (id) on delete cascade,
  day date not null,
  mission_id text not null,
  progress double precision not null default 0,
  claimed boolean not null default false,
  primary key (user_id, day, mission_id)
);
create table public.achievements (
  user_id uuid not null references public.profiles (id) on delete cascade,
  achievement_id text not null,
  unlocked_at timestamptz not null default now(),
  primary key (user_id, achievement_id)
);

create table public.maps (
  id uuid primary key default gen_random_uuid(),
  owner uuid not null references public.profiles (id) on delete cascade,
  code text not null unique,
  name text not null,
  data jsonb not null,
  is_public boolean not null default false,
  plays integer not null default 0,
  updated_at timestamptz not null default now()
);
create index maps_owner on public.maps (owner);
create index maps_public on public.maps (plays desc) where is_public;

create table public.tournaments (
  id uuid primary key,
  name text not null,
  size integer not null check (size in (4, 8, 16)),
  status text not null check (status in ('open', 'running', 'done', 'cancelled')),
  host uuid not null references public.profiles (id) on delete cascade,
  players jsonb not null default '[]'::jsonb,
  bracket jsonb not null default '[]'::jsonb,
  winner uuid references public.profiles (id) on delete set null,
  created_at timestamptz not null default now()
);

-- ---------- Zugriffsrechte ----------
do $$
declare t text;
begin
  for t in select tablename from pg_tables where schemaname = 'public' and tablename <> 'schema_migrations' loop
    execute format('alter table public.%I enable row level security', t);
  end loop;
end $$;

create policy "Saisons sind öffentlich" on public.seasons for select using (true);
create policy "Ranglisten sind öffentlich" on public.season_ratings for select using (true);
create policy "Matches sind öffentlich" on public.matches for select using (true);
create policy "Turniere sind öffentlich" on public.tournaments for select using (true);
create policy "Eigene oder öffentliche Maps" on public.maps for select using (is_public or owner = auth.uid());
create policy "Eigenes Profil" on public.profiles for select using (id = auth.uid());
create policy "Eigenes Inventar" on public.inventory for select using (user_id = auth.uid());
create policy "Eigenes Konto" on public.ledger for select using (user_id = auth.uid());
create policy "Eigene Statistik" on public.player_stats for select using (user_id = auth.uid());
create policy "Eigene Missionen" on public.missions for select using (user_id = auth.uid());
create policy "Eigene Erfolge" on public.achievements for select using (user_id = auth.uid());
create policy "Eigene Freundschaften" on public.friendships for select using (auth.uid() in (requester, addressee));
create policy "Eigene Nachrichten" on public.messages for select using (auth.uid() in (sender, recipient));

-- Meldungen über Spieler, nur über das Dashboard bzw. SQL einsehbar.
create table public.reports (
  id bigint generated always as identity primary key,
  reporter uuid references public.profiles (id) on delete set null,
  target uuid not null references public.profiles (id) on delete cascade,
  reason text not null,
  details text not null default '',
  created_at timestamptz not null default now()
);
alter table public.reports enable row level security;
