-- Run this once against the server-side DATABASE_URL before using accounts.
-- The old browser-authored tables are intentionally not treated as trusted accounts.
CREATE EXTENSION IF NOT EXISTS pgcrypto;

CREATE TABLE IF NOT EXISTS furai_users (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  email text NOT NULL UNIQUE,
  name text NOT NULL,
  major text NOT NULL DEFAULT '',
  archetype text NOT NULL DEFAULT 'coder',
  archetype_jp text NOT NULL DEFAULT '自習',
  password_hash text NOT NULL,
  created_at timestamptz NOT NULL DEFAULT now(),
  updated_at timestamptz NOT NULL DEFAULT now()
);

CREATE TABLE IF NOT EXISTS furai_auth_sessions (
  token_hash text PRIMARY KEY,
  user_id uuid NOT NULL REFERENCES furai_users(id) ON DELETE CASCADE,
  expires_at timestamptz NOT NULL,
  created_at timestamptz NOT NULL DEFAULT now()
);
CREATE INDEX IF NOT EXISTS furai_auth_sessions_user_idx ON furai_auth_sessions(user_id);

CREATE TABLE IF NOT EXISTS furai_preferences (
  user_id uuid PRIMARY KEY REFERENCES furai_users(id) ON DELETE CASCADE,
  sound_enabled boolean NOT NULL DEFAULT true,
  sensitivity text NOT NULL DEFAULT 'medium',
  potato_mode boolean NOT NULL DEFAULT false,
  updated_at timestamptz NOT NULL DEFAULT now()
);

CREATE TABLE IF NOT EXISTS furai_calibrations (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  user_id uuid NOT NULL REFERENCES furai_users(id) ON DELETE CASCADE,
  head_shoulder_ratio double precision NOT NULL,
  shoulder_width_rel double precision NOT NULL,
  shoulder_tilt double precision NOT NULL DEFAULT 0,
  created_at timestamptz NOT NULL DEFAULT now()
);
CREATE INDEX IF NOT EXISTS furai_calibrations_user_idx ON furai_calibrations(user_id, created_at DESC);

CREATE TABLE IF NOT EXISTS furai_study_sessions (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  user_id uuid NOT NULL REFERENCES furai_users(id) ON DELETE CASCADE,
  mode text NOT NULL CHECK (mode IN ('focus', 'break')),
  status text NOT NULL CHECK (status IN ('completed', 'skipped')),
  sprint_number integer NOT NULL,
  planned_duration_sec integer NOT NULL,
  actual_duration_sec integer NOT NULL,
  upright_seconds integer NOT NULL DEFAULT 0,
  slouch_seconds integer NOT NULL DEFAULT 0,
  upright_score integer CHECK (upright_score BETWEEN 0 AND 100),
  slouch_alert_count integer NOT NULL DEFAULT 0,
  created_at timestamptz NOT NULL DEFAULT now()
);
CREATE INDEX IF NOT EXISTS furai_study_sessions_user_idx ON furai_study_sessions(user_id, created_at DESC);
