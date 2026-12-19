-- apps/scanner-worker/migrations/0001_init.sql
-- CheckoutLint Cloudflare D1 (SQLite) Production Schema — Rubric v2026.4

PRAGMA foreign_keys = ON;

-- ============================================================================
-- 1. DOMAINS: Master Registry, Curation Tier, Opt-Out Status & Latest Snapshot
-- ============================================================================
CREATE TABLE IF NOT EXISTS domains (
  domain                  TEXT PRIMARY KEY,
  etld_plus_one           TEXT NOT NULL,
  curated_tier            INTEGER NOT NULL DEFAULT 0
                          CHECK (curated_tier IN (0, 1, 2, 3)),
  tranco_rank             INTEGER,
  platform_tag            TEXT NOT NULL DEFAULT 'unknown'
                          CHECK (platform_tag IN (
                            'shopify', 'woocommerce', 'magento', 'bigcommerce',
                            'sfcc', 'stripe_custom', 'custom_headless', 'unknown'
                          )),
  category_slug           TEXT,
  region_code             TEXT,
  opt_out_status          TEXT NOT NULL DEFAULT 'active'
                          CHECK (opt_out_status IN ('active', 'opted_out', 'robots_disallowed')),
  opt_out_scope           TEXT NOT NULL DEFAULT 'exact'
                          CHECK (opt_out_scope IN ('exact', 'wildcard_subdomains')),
  is_sensitive_tld        INTEGER NOT NULL DEFAULT 0
                          CHECK (is_sensitive_tld IN (0, 1)),
  index_eligible          INTEGER NOT NULL DEFAULT 0
                          CHECK (index_eligible IN (0, 1)),

  latest_scan_id          TEXT,
  latest_rubric_version   TEXT,
  latest_http_status      INTEGER,
  latest_track_a_score    INTEGER,
  latest_track_b_score    INTEGER,
  latest_combined_score   INTEGER,
  latest_grade            TEXT
                          CHECK (latest_grade IS NULL OR latest_grade IN (
                            'A+', 'A', 'A-', 'B+', 'B', 'B-', 'C+', 'C', 'C-', 'D+', 'D', 'F', 'N/A'
                          )),
  latest_readiness_tier   TEXT,
  latest_waf_active       INTEGER NOT NULL DEFAULT 0 CHECK (latest_waf_active IN (0, 1)),
  latest_signal_count     INTEGER NOT NULL DEFAULT 0,

  has_apple_pay           INTEGER NOT NULL DEFAULT 0 CHECK (has_apple_pay IN (0, 1)),
  has_ucp                 INTEGER NOT NULL DEFAULT 0 CHECK (has_ucp IN (0, 1)),
  has_acp                 INTEGER NOT NULL DEFAULT 0 CHECK (has_acp IN (0, 1)),
  has_ap2                 INTEGER NOT NULL DEFAULT 0 CHECK (has_ap2 IN (0, 1)),
  has_a2a                 INTEGER NOT NULL DEFAULT 0 CHECK (has_a2a IN (0, 1)),
  has_mcp                 INTEGER NOT NULL DEFAULT 0 CHECK (has_mcp IN (0, 1)),
  has_llms_txt            INTEGER NOT NULL DEFAULT 0 CHECK (has_llms_txt IN (0, 1)),
  has_content_licensing   INTEGER NOT NULL DEFAULT 0 CHECK (has_content_licensing IN (0, 1)),
  allows_ai_search_bots   INTEGER NOT NULL DEFAULT 0 CHECK (allows_ai_search_bots IN (0, 1)),

  sitemap_lastmod         TEXT,
  last_scanned_at         TEXT,
  next_crawl_after        TEXT,
  created_at              TEXT NOT NULL DEFAULT (strftime('%Y-%m-%dT%H:%M:%SZ', 'now')),
  updated_at              TEXT NOT NULL DEFAULT (strftime('%Y-%m-%dT%H:%M:%SZ', 'now'))
);

CREATE INDEX IF NOT EXISTS idx_domains_etld ON domains(etld_plus_one);
CREATE INDEX IF NOT EXISTS idx_domains_optout ON domains(opt_out_status, etld_plus_one);
CREATE INDEX IF NOT EXISTS idx_domains_sitemap ON domains(index_eligible, curated_tier, domain);
CREATE INDEX IF NOT EXISTS idx_domains_leaderboard_global
  ON domains(curated_tier, opt_out_status, latest_waf_active, latest_combined_score DESC);
CREATE INDEX IF NOT EXISTS idx_domains_leaderboard_platform
  ON domains(platform_tag, curated_tier, opt_out_status, latest_combined_score DESC);
CREATE INDEX IF NOT EXISTS idx_domains_leaderboard_category
  ON domains(category_slug, curated_tier, opt_out_status, latest_combined_score DESC);
CREATE INDEX IF NOT EXISTS idx_domains_crawl_queue
  ON domains(curated_tier, opt_out_status, next_crawl_after ASC);

-- ============================================================================
-- 2. SCANS: Immutable Timestamped Telemetry & Longitudinal History
-- ============================================================================
CREATE TABLE IF NOT EXISTS scans (
  id                      TEXT PRIMARY KEY,
  domain                  TEXT NOT NULL REFERENCES domains(domain) ON DELETE CASCADE,
  scan_mode               TEXT NOT NULL
                          CHECK (scan_mode IN ('on_demand', 'rescan', 'batch_crawl', 'api', 'monitor')),
  rubric_version          TEXT NOT NULL,
  http_status             INTEGER,
  track_a_score           INTEGER CHECK (track_a_score IS NULL OR track_a_score BETWEEN 0 AND 100),
  track_b_score           INTEGER CHECK (track_b_score IS NULL OR track_b_score BETWEEN 0 AND 100),
  combined_score          INTEGER CHECK (combined_score IS NULL OR combined_score BETWEEN 0 AND 100),
  grade                   TEXT NOT NULL
                          CHECK (grade IN ('A+', 'A', 'A-', 'B+', 'B', 'B-', 'C+', 'C', 'C-', 'D+', 'D', 'F', 'N/A')),
  readiness_tier          TEXT NOT NULL,
  waf_active              INTEGER NOT NULL DEFAULT 0 CHECK (waf_active IN (0, 1)),
  signal_count            INTEGER NOT NULL DEFAULT 0,
  duration_ms             INTEGER NOT NULL,
  total_bytes_transferred INTEGER NOT NULL,
  result_json             TEXT NOT NULL,
  scanned_at              TEXT NOT NULL DEFAULT (strftime('%Y-%m-%dT%H:%M:%SZ', 'now')),
  expires_at              TEXT
);

CREATE INDEX IF NOT EXISTS idx_scans_domain_history ON scans(domain, scanned_at DESC);
CREATE INDEX IF NOT EXISTS idx_scans_expiry ON scans(expires_at) WHERE expires_at IS NOT NULL;
CREATE INDEX IF NOT EXISTS idx_scans_rubric_date ON scans(rubric_version, scanned_at DESC);

-- ============================================================================
-- 3. OPT_OUT_REQUESTS: Self-Service DNS TXT / .well-known & Legal Audit Trail
-- ============================================================================
CREATE TABLE IF NOT EXISTS opt_out_requests (
  id                      TEXT PRIMARY KEY,
  domain                  TEXT NOT NULL,
  scope                   TEXT NOT NULL DEFAULT 'exact'
                          CHECK (scope IN ('exact', 'wildcard_subdomains')),
  request_type            TEXT NOT NULL
                          CHECK (request_type IN ('opt_out', 'false_positive_dispute', 'subdomain_correction', 'reactivation')),
  verification_method     TEXT NOT NULL
                          CHECK (verification_method IN ('dns_txt', 'well_known_file', 'robots_txt', 'verified_role_email', 'legal_counsel')),
  verification_token      TEXT NOT NULL,
  status                  TEXT NOT NULL DEFAULT 'pending'
                          CHECK (status IN ('pending', 'verified_removed', 'rejected', 'resolved_dispute', 'revoked')),
  contact_role_email      TEXT,
  notes                   TEXT,
  verified_at             TEXT,
  token_expires_at        TEXT NOT NULL,
  created_at              TEXT NOT NULL DEFAULT (strftime('%Y-%m-%dT%H:%M:%SZ', 'now')),
  updated_at              TEXT NOT NULL DEFAULT (strftime('%Y-%m-%dT%H:%M:%SZ', 'now'))
);

CREATE INDEX IF NOT EXISTS idx_optout_domain_status ON opt_out_requests(domain, status);
CREATE INDEX IF NOT EXISTS idx_optout_pending_expiry ON opt_out_requests(status, token_expires_at);

-- ============================================================================
-- 4. MONITORING_SUBSCRIPTIONS: Paddle MoR & Regression Alerts (Zero Card PANs)
-- ============================================================================
CREATE TABLE IF NOT EXISTS monitoring_subscriptions (
  id                          TEXT PRIMARY KEY,
  paddle_customer_id          TEXT NOT NULL,
  paddle_subscription_id      TEXT UNIQUE,
  plan_tier                   TEXT NOT NULL
                              CHECK (plan_tier IN ('pro_monitor', 'agency', 'api_growth', 'enterprise')),
  subscription_status         TEXT NOT NULL
                              CHECK (subscription_status IN ('active', 'past_due', 'paused', 'canceled')),
  domain                      TEXT NOT NULL,
  check_cadence_hours         INTEGER NOT NULL DEFAULT 24 CHECK (check_cadence_hours IN (1, 6, 12, 24, 168)),
  alert_channel               TEXT NOT NULL CHECK (alert_channel IN ('webhook', 'slack', 'email')),
  alert_destination_encrypted TEXT NOT NULL,
  alert_on_grade_drop         INTEGER NOT NULL DEFAULT 1 CHECK (alert_on_grade_drop IN (0, 1)),
  alert_on_apple_pay_fail     INTEGER NOT NULL DEFAULT 1 CHECK (alert_on_apple_pay_fail IN (0, 1)),
  alert_on_protocol_regress   INTEGER NOT NULL DEFAULT 1 CHECK (alert_on_protocol_regress IN (0, 1)),
  last_score_snapshot         INTEGER,
  last_notified_at            TEXT,
  next_check_at               TEXT,
  created_at                  TEXT NOT NULL DEFAULT (strftime('%Y-%m-%dT%H:%M:%SZ', 'now')),
  updated_at                  TEXT NOT NULL DEFAULT (strftime('%Y-%m-%dT%H:%M:%SZ', 'now'))
);

CREATE INDEX IF NOT EXISTS idx_monitor_active_due
  ON monitoring_subscriptions(subscription_status, next_check_at ASC);
CREATE INDEX IF NOT EXISTS idx_monitor_paddle_customer
  ON monitoring_subscriptions(paddle_customer_id);

-- ============================================================================
-- 5. DAILY_AGGREGATES: Pre-Computed Rollups for Leaderboards & Benchmark Data
-- ============================================================================
CREATE TABLE IF NOT EXISTS daily_aggregates (
  snapshot_date           TEXT NOT NULL,
  segment_type            TEXT NOT NULL
                          CHECK (segment_type IN ('global', 'platform', 'category', 'region', 'curated_tier')),
  segment_key             TEXT NOT NULL,
  rubric_version          TEXT NOT NULL,
  domains_total           INTEGER NOT NULL,
  domains_evaluated       INTEGER NOT NULL,
  domains_waf_active      INTEGER NOT NULL,
  avg_combined_score      REAL NOT NULL,
  median_combined_score   REAL NOT NULL,
  avg_track_a_score       REAL NOT NULL,
  avg_track_b_score       REAL NOT NULL,
  pct_apple_pay_valid     REAL NOT NULL,
  pct_ucp_valid           REAL NOT NULL,
  pct_acp_valid           REAL NOT NULL,
  pct_ap2_valid           REAL NOT NULL,
  pct_a2a_valid           REAL NOT NULL,
  pct_mcp_valid           REAL NOT NULL,
  pct_llms_txt_valid      REAL NOT NULL,
  pct_content_licensing   REAL NOT NULL,
  pct_ai_search_allowed   REAL NOT NULL,
  grade_distribution_json TEXT NOT NULL,
  computed_at             TEXT NOT NULL DEFAULT (strftime('%Y-%m-%dT%H:%M:%SZ', 'now')),
  PRIMARY KEY (snapshot_date, segment_type, segment_key, rubric_version)
);

CREATE INDEX IF NOT EXISTS idx_aggregates_lookup
  ON daily_aggregates(segment_type, segment_key, snapshot_date DESC);
