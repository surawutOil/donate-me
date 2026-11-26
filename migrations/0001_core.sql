PRAGMA foreign_keys = ON;

CREATE TABLE IF NOT EXISTS creators (
  id TEXT PRIMARY KEY,
  slug TEXT NOT NULL UNIQUE,
  name TEXT NOT NULL,
  handle TEXT NOT NULL,
  password_salt TEXT NOT NULL,
  password_hash TEXT NOT NULL,
  promptpay TEXT NOT NULL DEFAULT '',
  goal_title TEXT NOT NULL DEFAULT 'เป้าหมายของเรา',
  goal_target INTEGER NOT NULL DEFAULT 0,
  theme TEXT NOT NULL DEFAULT 'sakura',
  blocked_words TEXT NOT NULL DEFAULT '',
  tts_enabled INTEGER NOT NULL DEFAULT 1,
  clip_prices TEXT NOT NULL DEFAULT '{"5":10,"10":30,"15":80,"30":120}',
  created_at TEXT NOT NULL DEFAULT CURRENT_TIMESTAMP
);

CREATE TABLE IF NOT EXISTS sessions (
  token_hash TEXT PRIMARY KEY,
  creator_id TEXT NOT NULL REFERENCES creators(id) ON DELETE CASCADE,
  expires_at INTEGER NOT NULL,
  created_at TEXT NOT NULL DEFAULT CURRENT_TIMESTAMP
);

CREATE TABLE IF NOT EXISTS rate_limits (
  bucket_key TEXT PRIMARY KEY,
  window_start INTEGER NOT NULL,
  attempts INTEGER NOT NULL
);

CREATE TABLE IF NOT EXISTS donations (
  id TEXT PRIMARY KEY,
  creator_id TEXT NOT NULL REFERENCES creators(id) ON DELETE CASCADE,
  donor_name TEXT NOT NULL,
  donor_anonymous INTEGER NOT NULL DEFAULT 0,
  message TEXT NOT NULL DEFAULT '',
  amount INTEGER NOT NULL CHECK(amount >= 10 AND amount <= 50000),
  slip_blob BLOB,
  slip_content_type TEXT,
  slip_hash TEXT,
  clip_url TEXT,
  clip_start_sec INTEGER,
  clip_seconds INTEGER,
  clip_audio_only INTEGER NOT NULL DEFAULT 0,
  status TEXT NOT NULL DEFAULT 'pending' CHECK(status IN ('pending','approved','rejected')),
  created_at TEXT NOT NULL DEFAULT CURRENT_TIMESTAMP,
  reviewed_at TEXT
);

CREATE INDEX IF NOT EXISTS idx_sessions_creator_expiry ON sessions(creator_id, expires_at);
CREATE INDEX IF NOT EXISTS idx_donations_creator_status_time ON donations(creator_id, status, created_at DESC);
CREATE UNIQUE INDEX IF NOT EXISTS idx_donations_unique_slip ON donations(creator_id, slip_hash) WHERE slip_hash IS NOT NULL;
