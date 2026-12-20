-- apps/scanner-worker/migrations/0004_pro_monitor_mvp.sql
-- Pro Monitor MVP: Workspace authentication & user-managed monitored domains with AES-256-GCM encrypted alert webhooks.

CREATE TABLE IF NOT EXISTS monitor_users (
  id TEXT PRIMARY KEY,
  email TEXT NOT NULL UNIQUE,
  password_hash TEXT NOT NULL,
  plan_tier TEXT NOT NULL DEFAULT 'free_sandbox', -- free_sandbox | pro_monitor | agency | agency_scale
  paddle_customer_id TEXT,
  created_at TEXT NOT NULL DEFAULT (strftime('%Y-%m-%dT%H:%M:%fZ', 'now')),
  updated_at TEXT NOT NULL DEFAULT (strftime('%Y-%m-%dT%H:%M:%fZ', 'now'))
);

CREATE TABLE IF NOT EXISTS user_monitored_domains (
  id TEXT PRIMARY KEY,
  user_id TEXT NOT NULL,
  domain TEXT NOT NULL,
  cadence TEXT NOT NULL DEFAULT 'daily', -- daily | 6h
  alert_channel TEXT NOT NULL DEFAULT 'none', -- none | slack | webhook
  alert_webhook_encrypted TEXT,
  last_combined_score INTEGER,
  last_track_a_score INTEGER,
  last_track_b_score INTEGER,
  last_grade TEXT,
  last_waf_active INTEGER NOT NULL DEFAULT 0,
  last_apple_pay INTEGER NOT NULL DEFAULT 0,
  last_ucp INTEGER NOT NULL DEFAULT 0,
  last_diff_summary TEXT,
  last_checked_at TEXT,
  created_at TEXT NOT NULL DEFAULT (strftime('%Y-%m-%dT%H:%M:%fZ', 'now')),
  updated_at TEXT NOT NULL DEFAULT (strftime('%Y-%m-%dT%H:%M:%fZ', 'now')),
  UNIQUE(user_id, domain)
);

CREATE INDEX IF NOT EXISTS idx_user_monitored_domains_user ON user_monitored_domains(user_id, created_at DESC);
