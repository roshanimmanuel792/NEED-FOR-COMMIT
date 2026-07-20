-- Migration 001: Core schema from docs/DATABASE.md
-- Extends buildings with kind + position so starter plots persist
-- (docs/WORLD_GENERATION.md: persist building positions; never relocate)

CREATE EXTENSION IF NOT EXISTS "pgcrypto";

CREATE TABLE IF NOT EXISTS schema_migrations (
  version TEXT PRIMARY KEY,
  applied_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE TABLE IF NOT EXISTS players (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  username TEXT NOT NULL UNIQUE,
  display_name TEXT NOT NULL,
  avatar_url TEXT,
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE TABLE IF NOT EXISTS github_accounts (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  player_id UUID NOT NULL UNIQUE REFERENCES players (id),
  github_user_id BIGINT NOT NULL UNIQUE,
  username TEXT NOT NULL,
  oauth_reference TEXT,
  connected_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE TABLE IF NOT EXISTS developer_progress (
  player_id UUID PRIMARY KEY REFERENCES players (id),
  developer_level INTEGER NOT NULL DEFAULT 1,
  developer_xp INTEGER NOT NULL DEFAULT 0,
  build_points INTEGER NOT NULL DEFAULT 0,
  lifetime_sessions INTEGER NOT NULL DEFAULT 0,
  total_projects INTEGER NOT NULL DEFAULT 0,
  updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE TABLE IF NOT EXISTS worlds (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  player_id UUID NOT NULL UNIQUE REFERENCES players (id),
  world_seed BIGINT NOT NULL,
  current_version INTEGER NOT NULL DEFAULT 1,
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  CONSTRAINT worlds_seed_immutable CHECK (world_seed IS NOT NULL)
);

CREATE TABLE IF NOT EXISTS districts (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  world_id UUID NOT NULL REFERENCES worlds (id),
  district_type TEXT NOT NULL,
  unlocked BOOLEAN NOT NULL DEFAULT FALSE,
  unlock_time TIMESTAMPTZ,
  UNIQUE (world_id, district_type)
);

CREATE TABLE IF NOT EXISTS repositories (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  player_id UUID NOT NULL REFERENCES players (id),
  github_repository_id BIGINT NOT NULL,
  name TEXT NOT NULL,
  visibility TEXT NOT NULL CHECK (visibility IN ('public', 'private')),
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  UNIQUE (player_id, github_repository_id)
);

CREATE TABLE IF NOT EXISTS buildings (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  world_id UUID NOT NULL REFERENCES worlds (id),
  repository_id UUID REFERENCES repositories (id),
  plot_id TEXT NOT NULL,
  building_kind TEXT NOT NULL,
  building_level INTEGER NOT NULL DEFAULT 1,
  construction_state TEXT NOT NULL DEFAULT 'completed'
    CHECK (construction_state IN ('queued', 'in_progress', 'completed')),
  position_x DOUBLE PRECISION NOT NULL,
  position_y DOUBLE PRECISION NOT NULL DEFAULT 0,
  position_z DOUBLE PRECISION NOT NULL,
  UNIQUE (world_id, plot_id)
);

CREATE TABLE IF NOT EXISTS roads (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  world_id UUID NOT NULL REFERENCES worlds (id),
  road_type TEXT NOT NULL,
  upgrade_level INTEGER NOT NULL DEFAULT 1,
  UNIQUE (world_id, road_type)
);

CREATE TABLE IF NOT EXISTS construction_queue (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  world_id UUID NOT NULL REFERENCES worlds (id),
  project_type TEXT NOT NULL,
  target_entity TEXT NOT NULL,
  required_points INTEGER NOT NULL,
  current_points INTEGER NOT NULL DEFAULT 0,
  status TEXT NOT NULL DEFAULT 'queued'
    CHECK (status IN ('queued', 'in_progress', 'completed'))
);

CREATE TABLE IF NOT EXISTS sessions (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  player_id UUID NOT NULL REFERENCES players (id),
  start_time TIMESTAMPTZ NOT NULL,
  end_time TIMESTAMPTZ NOT NULL,
  quality_score DOUBLE PRECISION NOT NULL,
  processed_at TIMESTAMPTZ
);

CREATE INDEX IF NOT EXISTS idx_github_accounts_player_id ON github_accounts (player_id);
CREATE INDEX IF NOT EXISTS idx_worlds_player_id ON worlds (player_id);
CREATE INDEX IF NOT EXISTS idx_districts_world_id ON districts (world_id);
CREATE INDEX IF NOT EXISTS idx_buildings_world_id ON buildings (world_id);
CREATE INDEX IF NOT EXISTS idx_buildings_repository_id ON buildings (repository_id);
CREATE INDEX IF NOT EXISTS idx_repositories_player_id ON repositories (player_id);
CREATE INDEX IF NOT EXISTS idx_repositories_github_id ON repositories (github_repository_id);
CREATE INDEX IF NOT EXISTS idx_roads_world_id ON roads (world_id);
CREATE INDEX IF NOT EXISTS idx_construction_queue_world_id ON construction_queue (world_id);
CREATE INDEX IF NOT EXISTS idx_construction_queue_status ON construction_queue (status);
CREATE INDEX IF NOT EXISTS idx_sessions_player_id ON sessions (player_id);
CREATE INDEX IF NOT EXISTS idx_sessions_start_time ON sessions (start_time);
