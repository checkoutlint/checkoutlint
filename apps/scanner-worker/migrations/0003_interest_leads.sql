-- apps/scanner-worker/migrations/0003_interest_leads.sql
-- Strictly opt-in B2B Pro Monitor / Agency / Enterprise Telemetry inquiries (Zero passive PII).

CREATE TABLE IF NOT EXISTS interest_leads (
  id              TEXT PRIMARY KEY,
  plan_tier       TEXT NOT NULL CHECK (plan_tier IN ('pro_monitor', 'agency', 'enterprise')),
  work_email      TEXT NOT NULL,
  primary_domain  TEXT,
  notes           TEXT,
  created_at      TEXT NOT NULL DEFAULT (strftime('%Y-%m-%dT%H:%M:%SZ', 'now'))
);

CREATE INDEX IF NOT EXISTS idx_interest_leads_created ON interest_leads(created_at DESC);
