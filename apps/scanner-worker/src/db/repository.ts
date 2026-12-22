import type { ScanResult } from "@checkoutlint/shared";

/**
 * Parameterized Cloudflare D1 Repository (Zero SQL interpolation).
 * Persists scans, maintains Tier-1/Tier-2 SEO index eligibility, serves leaderboards,
 * and manages self-service opt-out verification & daily rollups.
 */

export interface DomainRow {
  domain: string;
  etld_plus_one: string;
  curated_tier: number;
  platform_tag: string;
  category_slug: string | null;
  region_code: string | null;
  opt_out_status: string;
  index_eligible: number;
  latest_scan_id: string | null;
  latest_track_a_score: number | null;
  latest_track_b_score: number | null;
  latest_combined_score: number | null;
  latest_grade: string | null;
  latest_readiness_tier: string | null;
  latest_waf_active: number;
  has_apple_pay: number;
  has_ucp: number;
  has_acp: number;
  has_ap2: number;
  has_a2a: number;
  has_mcp: number;
  has_llms_txt: number;
  has_content_licensing: number;
  allows_ai_search_bots: number;
  last_scanned_at: string | null;
}

export interface OptOutRequestRow {
  id: string;
  domain: string;
  scope: "exact" | "wildcard_subdomains";
  request_type: string;
  verification_method: string;
  verification_token: string;
  status: string;
  token_expires_at: string;
}

const SENSITIVE_TLDS = [".gov", ".mil", ".int"];

function isSensitiveTld(hostname: string): boolean {
  const lower = hostname.toLowerCase();
  return SENSITIVE_TLDS.some((tld) => lower.endsWith(tld) || lower.includes(`${tld}.`));
}

function countEvaluatedSignals(result: ScanResult): number {
  let count = result.checks.length;
  count += result.crawlerMatrix.length;
  count += result.probes.filter((p) => p.statusCode !== null).length;
  return count;
}

export async function persistScanResult(
  db: D1Database,
  result: ScanResult,
  scanMode: "on_demand" | "rescan" | "batch_crawl" | "api" | "monitor"
): Promise<{ preservedPreviousValid: boolean }> {
  const existing = await db
    .prepare(
      `SELECT curated_tier, opt_out_status, latest_grade, latest_waf_active, latest_combined_score,
              has_apple_pay, has_ucp, has_acp, has_a2a, has_llms_txt, sitemap_lastmod
       FROM domains WHERE domain = ?1`
    )
    .bind(result.hostname)
    .first<{
      curated_tier: number;
      opt_out_status: string;
      latest_grade: string | null;
      latest_waf_active: number | null;
      latest_combined_score: number | null;
      has_apple_pay: number;
      has_ucp: number;
      has_acp: number;
      has_a2a: number;
      has_llms_txt: number;
      sitemap_lastmod: string | null;
    }>();

  const curatedTier = existing?.curated_tier ?? 0;
  const optOutStatus = existing?.opt_out_status ?? "active";
  const sensitive = isSensitiveTld(result.hostname) ? 1 : 0;
  const signalCount = countEvaluatedSignals(result);
  const rootProbe = result.probes.find((p) => p.id === "https_root");
  const httpStatus = rootProbe?.statusCode ?? null;

  // P0.1 Guard: Never overwrite a previously valid evaluated report with a transient 429 or batch Edge WAF (N/A)
  const hadValidSnapshot =
    existing !== null &&
    existing !== undefined &&
    existing.latest_waf_active === 0 &&
    existing.latest_combined_score !== null;
  const isTransientWafOr429 =
    result.wafActive &&
    (result.signals.reachability === "rate_limited" ||
      httpStatus === 429 ||
      httpStatus === 503 ||
      scanMode === "batch_crawl");

  if (hadValidSnapshot && isTransientWafOr429) {
    // Keep domains table pointing to last valid evaluated snapshot; record ephemeral telemetry scan only
    const transientExpiry = new Date(Date.now() + 7 * 24 * 60 * 60 * 1000).toISOString();
    await db
      .prepare(
        `INSERT INTO scans (
          id, domain, scan_mode, rubric_version, http_status,
          track_a_score, track_b_score, combined_score, grade, readiness_tier,
          waf_active, signal_count, duration_ms, total_bytes_transferred,
          result_json, scanned_at, expires_at
        ) VALUES (?1, ?2, ?3, ?4, ?5, NULL, NULL, NULL, 'N/A', 'waf_unverified', 1, ?6, ?7, ?8, ?9, ?10, ?11)`
      )
      .bind(
        result.scanId,
        result.hostname,
        scanMode,
        result.rubricVersion,
        httpStatus,
        signalCount,
        result.durationMs,
        result.totalBytesTransferred,
        JSON.stringify(result),
        result.scannedAt,
        transientExpiry
      )
      .run();
    return { preservedPreviousValid: true };
  }

  const p = result.signals.protocols;
  const hasApplePay = p.applePayDomainVerified ? 1 : 0;
  const hasUcp = p.ucpVersion ? 1 : 0;
  const hasAcp = p.acpVersion ? 1 : 0;
  const hasAp2 = p.ucpAp2Mandate ? 1 : 0;
  const hasA2a = p.a2aVersion ? 1 : 0;
  const hasMcp = p.mcpDiscovered ? 1 : 0;
  const hasLlmsTxt = p.llmsTxtValid ? 1 : 0;
  const hasContentLicensing = p.contentSignal.raw || p.tdmRepValid || p.rslXmlValid ? 1 : 0;
  const searchAgents = result.crawlerMatrix.filter((c) => c.bucket === "ai_search_shopping");
  const allowsAiSearchBots =
    searchAgents.length > 0 && searchAgents.every((c) => c.rootAllowed) ? 1 : 0;

  // All 5 SEO Tier-1 indexation gates (Spec 03 §1.2)
  const indexEligible =
    curatedTier >= 1 &&
    optOutStatus === "active" &&
    sensitive === 0 &&
    !result.wafActive &&
    signalCount >= 15
      ? 1
      : 0;

  // Material change check for sitemap_lastmod (Spec 03 §3.1 — prevents lastmod spam)
  const materiallyChanged =
    !existing ||
    existing.latest_grade !== result.scores.combinedGrade ||
    existing.has_apple_pay !== hasApplePay ||
    existing.has_ucp !== hasUcp ||
    existing.has_acp !== hasAcp ||
    existing.has_a2a !== hasA2a ||
    existing.has_llms_txt !== hasLlmsTxt;

  const sitemapLastmod = materiallyChanged
    ? result.scannedAt
    : (existing?.sitemap_lastmod ?? result.scannedAt);

  // Arbitrary Tier-2 scans expire after 30 days; Curated Tier-1 preserves infinite longitudinal history
  const expiresAt =
    curatedTier === 0
      ? new Date(Date.now() + 30 * 24 * 60 * 60 * 1000).toISOString()
      : null;

  const platformTag = result.signals.detectedPlatform;

  await db.batch([
    db
      .prepare(
        `INSERT INTO domains (
          domain, etld_plus_one, curated_tier, platform_tag, opt_out_status, is_sensitive_tld,
          index_eligible, latest_scan_id, latest_rubric_version, latest_http_status,
          latest_track_a_score, latest_track_b_score, latest_combined_score, latest_grade,
          latest_readiness_tier, latest_waf_active, latest_signal_count,
          has_apple_pay, has_ucp, has_acp, has_ap2, has_a2a, has_mcp, has_llms_txt,
          has_content_licensing, allows_ai_search_bots, sitemap_lastmod, last_scanned_at, updated_at
        ) VALUES (
          ?1, ?2, ?3, ?4, ?5, ?6,
          ?7, ?8, ?9, ?10,
          ?11, ?12, ?13, ?14,
          ?15, ?16, ?17,
          ?18, ?19, ?20, ?21, ?22, ?23, ?24,
          ?25, ?26, ?27, ?28, ?28
        )
        ON CONFLICT(domain) DO UPDATE SET
          platform_tag = excluded.platform_tag,
          index_eligible = excluded.index_eligible,
          latest_scan_id = excluded.latest_scan_id,
          latest_rubric_version = excluded.latest_rubric_version,
          latest_http_status = excluded.latest_http_status,
          latest_track_a_score = excluded.latest_track_a_score,
          latest_track_b_score = excluded.latest_track_b_score,
          latest_combined_score = excluded.latest_combined_score,
          latest_grade = excluded.latest_grade,
          latest_readiness_tier = excluded.latest_readiness_tier,
          latest_waf_active = excluded.latest_waf_active,
          latest_signal_count = excluded.latest_signal_count,
          has_apple_pay = excluded.has_apple_pay,
          has_ucp = excluded.has_ucp,
          has_acp = excluded.has_acp,
          has_ap2 = excluded.has_ap2,
          has_a2a = excluded.has_a2a,
          has_mcp = excluded.has_mcp,
          has_llms_txt = excluded.has_llms_txt,
          has_content_licensing = excluded.has_content_licensing,
          allows_ai_search_bots = excluded.allows_ai_search_bots,
          sitemap_lastmod = excluded.sitemap_lastmod,
          last_scanned_at = excluded.last_scanned_at,
          updated_at = excluded.updated_at`
      )
      .bind(
        result.hostname,
        result.etldPlusOne,
        curatedTier,
        platformTag,
        optOutStatus,
        sensitive,
        indexEligible,
        result.scanId,
        result.rubricVersion,
        httpStatus,
        result.scores.trackA.score,
        result.scores.trackB.score,
        result.scores.combined,
        result.scores.combinedGrade,
        result.scores.readinessTier,
        result.wafActive ? 1 : 0,
        signalCount,
        hasApplePay,
        hasUcp,
        hasAcp,
        hasAp2,
        hasA2a,
        hasMcp,
        hasLlmsTxt,
        hasContentLicensing,
        allowsAiSearchBots,
        sitemapLastmod,
        result.scannedAt
      ),
    db
      .prepare(
        `INSERT INTO scans (
          id, domain, scan_mode, rubric_version, http_status,
          track_a_score, track_b_score, combined_score, grade, readiness_tier,
          waf_active, signal_count, duration_ms, total_bytes_transferred,
          result_json, scanned_at, expires_at
        ) VALUES (
          ?1, ?2, ?3, ?4, ?5,
          ?6, ?7, ?8, ?9, ?10,
          ?11, ?12, ?13, ?14,
          ?15, ?16, ?17
        )`
      )
      .bind(
        result.scanId,
        result.hostname,
        scanMode,
        result.rubricVersion,
        httpStatus,
        result.scores.trackA.score,
        result.scores.trackB.score,
        result.scores.combined,
        result.scores.combinedGrade,
        result.scores.readinessTier,
        result.wafActive ? 1 : 0,
        signalCount,
        result.durationMs,
        result.totalBytesTransferred,
        JSON.stringify(result),
        result.scannedAt,
        expiresAt
      ),
  ]);
  return { preservedPreviousValid: false };
}

export async function getLatestScanForDomain(
  db: D1Database,
  hostname: string
): Promise<ScanResult | null> {
  const row = await db
    .prepare(
      `SELECT s.result_json
       FROM scans s
       INNER JOIN domains d ON d.latest_scan_id = s.id
       WHERE d.domain = ?1 AND d.opt_out_status = 'active'`
    )
    .bind(hostname.toLowerCase())
    .first<{ result_json: string }>();

  if (!row?.result_json) return null;
  try {
    return JSON.parse(row.result_json) as ScanResult;
  } catch {
    return null;
  }
}

export async function queryLeaderboard(
  db: D1Database,
  options: {
    platform?: string | null;
    category?: string | null;
    protocol?: string | null;
    limit?: number;
    offset?: number;
  }
): Promise<DomainRow[]> {
  const limit = Math.min(Math.max(options.limit ?? 50, 1), 600);
  const offset = Math.max(options.offset ?? 0, 0);

  const conditions: string[] = [
    "curated_tier >= 1",
    "opt_out_status = 'active'",
    "is_sensitive_tld = 0",
    "latest_waf_active = 0",
    "latest_combined_score IS NOT NULL",
  ];
  const params: Array<string | number> = [];

  if (options.platform && options.platform !== "all") {
    params.push(options.platform.toLowerCase());
    conditions.push(`platform_tag = ?${params.length}`);
  }
  if (options.category && options.category !== "all") {
    params.push(options.category.toLowerCase());
    conditions.push(`category_slug = ?${params.length}`);
  }
  if (options.protocol === "apple_pay") conditions.push("has_apple_pay = 1");
  else if (options.protocol === "ucp") conditions.push("has_ucp = 1");
  else if (options.protocol === "acp") conditions.push("has_acp = 1");
  else if (options.protocol === "a2a") conditions.push("has_a2a = 1");
  else if (options.protocol === "llms_txt") conditions.push("has_llms_txt = 1");

  params.push(limit);
  const limitPlaceholder = `?${params.length}`;
  params.push(offset);
  const offsetPlaceholder = `?${params.length}`;

  const sql = `
    SELECT domain, etld_plus_one, curated_tier, platform_tag, category_slug, region_code,
           opt_out_status, index_eligible, latest_scan_id, latest_track_a_score,
           latest_track_b_score, latest_combined_score, latest_grade, latest_readiness_tier,
           latest_waf_active, has_apple_pay, has_ucp, has_acp, has_ap2, has_a2a, has_mcp,
           has_llms_txt, has_content_licensing, allows_ai_search_bots, last_scanned_at
    FROM domains
    WHERE ${conditions.join(" AND ")}
    ORDER BY latest_combined_score DESC, latest_track_a_score DESC, domain ASC
    LIMIT ${limitPlaceholder} OFFSET ${offsetPlaceholder}
  `;

  const result = await db
    .prepare(sql)
    .bind(...params)
    .all<DomainRow>();

  return result.results ?? [];
}

export async function createOptOutRequest(
  db: D1Database,
  params: {
    id: string;
    domain: string;
    scope: "exact" | "wildcard_subdomains";
    method: "dns_txt" | "well_known_file";
    token: string;
    expiresAt: string;
  }
): Promise<void> {
  await db
    .prepare(
      `INSERT INTO opt_out_requests (
        id, domain, scope, request_type, verification_method, verification_token, status, token_expires_at
      ) VALUES (?1, ?2, ?3, 'opt_out', ?4, ?5, 'pending', ?6)`
    )
    .bind(params.id, params.domain, params.scope, params.method, params.token, params.expiresAt)
    .run();
}

export async function getPendingOptOutRequest(
  db: D1Database,
  requestId: string
): Promise<OptOutRequestRow | null> {
  return db
    .prepare(
      `SELECT id, domain, scope, request_type, verification_method, verification_token, status, token_expires_at
       FROM opt_out_requests WHERE id = ?1`
    )
    .bind(requestId)
    .first<OptOutRequestRow>();
}

export async function finalizeDomainOptOut(
  db: D1Database,
  requestId: string,
  domain: string,
  etldPlusOne: string,
  scope: "exact" | "wildcard_subdomains"
): Promise<void> {
  const now = new Date().toISOString();
  await db.batch([
    db
      .prepare(
        `UPDATE opt_out_requests SET status = 'verified_removed', verified_at = ?1, updated_at = ?1 WHERE id = ?2`
      )
      .bind(now, requestId),
    db
      .prepare(
        `INSERT INTO domains (domain, etld_plus_one, opt_out_status, opt_out_scope, index_eligible, updated_at)
         VALUES (?1, ?2, 'opted_out', ?3, 0, ?4)
         ON CONFLICT(domain) DO UPDATE SET
           opt_out_status = 'opted_out',
           opt_out_scope = excluded.opt_out_scope,
           index_eligible = 0,
           updated_at = excluded.updated_at`
      )
      .bind(domain, etldPlusOne, scope, now),
    db.prepare(`DELETE FROM scans WHERE domain = ?1`).bind(domain),
  ]);
}

export async function pruneExpiredTier2Scans(db: D1Database): Promise<number> {
  const now = new Date().toISOString();
  const res = await db
    .prepare(`DELETE FROM scans WHERE expires_at IS NOT NULL AND expires_at < ?1`)
    .bind(now)
    .run();
  return res.meta.changes ?? 0;
}

export interface GlobalBenchmarkStats {
  curatedTotal: number;
  evaluatedCount: number;
  wafActiveCount: number;
  wafActivePct: number;
  avgCombined: number;
  avgTrackA: number;
  avgTrackB: number;
  applePayValidCount: number;
  applePayPct: number;
  ucpValidCount: number;
  ucpPct: number;
  acpValidCount: number;
  acpPct: number;
  ucpOrAcpValidCount: number;
  ucpOrAcpPct: number;
  llmsTxtValidCount: number;
  llmsTxtPct: number;
  aiSearchAllowedCount: number;
  aiSearchPct: number;
}

export async function queryGlobalBenchmarkStats(db: D1Database): Promise<GlobalBenchmarkStats> {
  const row = await db
    .prepare(
      `SELECT
        COUNT(*) AS total,
        SUM(CASE WHEN latest_waf_active = 1 THEN 1 ELSE 0 END) AS waf_na,
        SUM(CASE WHEN latest_waf_active = 0 AND latest_combined_score IS NOT NULL THEN 1 ELSE 0 END) AS evaluated,
        ROUND(AVG(CASE WHEN latest_waf_active = 0 THEN latest_combined_score END), 1) AS avg_combined,
        ROUND(AVG(CASE WHEN latest_waf_active = 0 THEN latest_track_a_score END), 1) AS avg_track_a,
        ROUND(AVG(CASE WHEN latest_waf_active = 0 THEN latest_track_b_score END), 1) AS avg_track_b,
        SUM(CASE WHEN latest_waf_active = 0 AND has_apple_pay = 1 THEN 1 ELSE 0 END) AS apple_pay_valid,
        SUM(CASE WHEN latest_waf_active = 0 AND has_ucp = 1 THEN 1 ELSE 0 END) AS ucp_valid,
        SUM(CASE WHEN latest_waf_active = 0 AND has_acp = 1 THEN 1 ELSE 0 END) AS acp_valid,
        SUM(CASE WHEN latest_waf_active = 0 AND (has_ucp = 1 OR has_acp = 1) THEN 1 ELSE 0 END) AS ucp_or_acp_valid,
        SUM(CASE WHEN latest_waf_active = 0 AND has_llms_txt = 1 THEN 1 ELSE 0 END) AS llms_valid,
        SUM(CASE WHEN latest_waf_active = 0 AND allows_ai_search_bots = 1 THEN 1 ELSE 0 END) AS ai_search_ok
       FROM domains
       WHERE curated_tier >= 1 AND opt_out_status = 'active' AND is_sensitive_tld = 0 AND last_scanned_at IS NOT NULL`
    )
    .first<{
      total: number;
      waf_na: number | null;
      evaluated: number | null;
      avg_combined: number | null;
      avg_track_a: number | null;
      avg_track_b: number | null;
      apple_pay_valid: number | null;
      ucp_valid: number | null;
      acp_valid: number | null;
      ucp_or_acp_valid: number | null;
      llms_valid: number | null;
      ai_search_ok: number | null;
    }>();

  const total = row?.total ?? 0;
  const wafNa = row?.waf_na ?? 0;
  const evaluated = row?.evaluated ?? 0;
  const denom = evaluated || 1;
  const totalDenom = total || 1;

  const applePayValidCount = row?.apple_pay_valid ?? 0;
  const ucpValidCount = row?.ucp_valid ?? 0;
  const acpValidCount = row?.acp_valid ?? 0;
  const ucpOrAcpValidCount = row?.ucp_or_acp_valid ?? 0;
  const llmsTxtValidCount = row?.llms_valid ?? 0;
  const aiSearchAllowedCount = row?.ai_search_ok ?? 0;

  return {
    curatedTotal: total,
    evaluatedCount: evaluated,
    wafActiveCount: wafNa,
    wafActivePct: Math.round((wafNa / totalDenom) * 1000) / 10,
    avgCombined: row?.avg_combined ?? 0,
    avgTrackA: row?.avg_track_a ?? 0,
    avgTrackB: row?.avg_track_b ?? 0,
    applePayValidCount,
    applePayPct: Math.round((applePayValidCount / denom) * 100),
    ucpValidCount,
    ucpPct: Math.round((ucpValidCount / denom) * 100),
    acpValidCount,
    acpPct: Math.round((acpValidCount / denom) * 100),
    ucpOrAcpValidCount,
    ucpOrAcpPct: Math.round((ucpOrAcpValidCount / denom) * 100),
    llmsTxtValidCount,
    llmsTxtPct: Math.round((llmsTxtValidCount / denom) * 100),
    aiSearchAllowedCount,
    aiSearchPct: Math.round((aiSearchAllowedCount / denom) * 100),
  };
}

export async function insertInterestLead(
  db: D1Database,
  params: {
    id: string;
    planTier: "pro_monitor" | "agency" | "enterprise";
    workEmail: string;
    primaryDomain: string | null;
    notes: string | null;
  }
): Promise<void> {
  await db
    .prepare(
      `INSERT INTO interest_leads (id, plan_tier, work_email, primary_domain, notes)
       VALUES (?1, ?2, ?3, ?4, ?5)`
    )
    .bind(params.id, params.planTier, params.workEmail, params.primaryDomain, params.notes)
    .run();
}
