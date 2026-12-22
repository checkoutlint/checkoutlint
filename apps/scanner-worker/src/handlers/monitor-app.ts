import { hydrateLegacyScanResult, normalizeTarget, runDomainScan } from "@checkoutlint/scanner-core";
import { BRAND, type ScanResult } from "@checkoutlint/shared";
import { getLatestScanForDomain, persistScanResult } from "../db/repository.js";
import { decryptAlertDestination, encryptAlertDestination } from "../security/aes-gcm.js";
import {
  buildClearSessionCookieHeader,
  buildSessionSetCookieHeader,
  extractSessionCookie,
  hashPassword,
  signSessionToken,
  verifyPassword,
  verifySessionToken,
} from "../security/auth-crypto.js";
import { isDomainOptedOut } from "../security/opt-out-guard.js";
import type { WorkerEnv } from "../types.js";
import { buildSlackAlertPayload, detectRegressions } from "./monitor-cron.js";

const EMAIL_RE = /^[^\s@]+@[^\s@]+\.[^\s@]{2,}$/;

interface MonitorUserRow {
  id: string;
  email: string;
  password_hash: string;
  plan_tier: string;
  created_at: string;
}

interface UserDomainRow {
  id: string;
  user_id: string;
  domain: string;
  cadence: string;
  alert_channel: string;
  alert_webhook_encrypted: string | null;
  last_combined_score: number | null;
  last_track_a_score: number | null;
  last_track_b_score: number | null;
  last_grade: string | null;
  last_waf_active: number;
  last_apple_pay: number;
  last_ucp: number;
  last_diff_summary: string | null;
  last_checked_at: string | null;
  created_at: string;
}

export function getDomainLimitForPlan(planTier: string): number {
  switch (planTier) {
    case "pro_monitor":
      return 10;
    case "agency":
      return 50;
    case "agency_scale":
      return 150;
    default:
      return 1; // Free Sandbox (1 manual check domain)
  }
}

function getSessionSecret(env: WorkerEnv): string {
  return env.RATE_LIMIT_MASTER_SECRET ?? "dev-ephemeral-session-secret-rotate";
}

function isSafeWebhookUrl(raw: string): boolean {
  try {
    const u = new URL(raw);
    if (u.protocol !== "https:") return false;
    const h = u.hostname.toLowerCase();
    if (
      h === "localhost" ||
      h.endsWith(".local") ||
      h.endsWith(".internal") ||
      /^\d+\.\d+\.\d+\.\d+$/.test(h) ||
      h.includes(":")
    ) {
      return false;
    }
    return true;
  } catch {
    return false;
  }
}

async function requireUser(request: Request, env: WorkerEnv): Promise<MonitorUserRow | null> {
  const token = extractSessionCookie(request);
  const claims = await verifySessionToken(token, getSessionSecret(env));
  if (!claims) return null;

  const user = await env.DB.prepare(
    `SELECT id, email, password_hash, plan_tier, created_at FROM monitor_users WHERE id = ?1`
  )
    .bind(claims.userId)
    .first<MonitorUserRow>();
  return user ?? null;
}

function serializeDomainRow(row: UserDomainRow) {
  return {
    id: row.id,
    domain: row.domain,
    cadence: row.cadence,
    alertChannel: row.alert_channel,
    hasAlertWebhook: Boolean(row.alert_webhook_encrypted),
    lastCombinedScore: row.last_combined_score,
    lastTrackAScore: row.last_track_a_score,
    lastTrackBScore: row.last_track_b_score,
    lastGrade: row.last_grade ?? "N/A",
    lastWafActive: row.last_waf_active === 1,
    lastApplePay: row.last_apple_pay === 1,
    lastUcp: row.last_ucp === 1,
    lastDiffSummary: row.last_diff_summary,
    lastCheckedAt: row.last_checked_at,
    createdAt: row.created_at,
  };
}

export async function handleAuthRegister(request: Request, env: WorkerEnv): Promise<Response> {
  let body: { email?: string; password?: string } = {};
  try {
    body = (await request.json()) as typeof body;
  } catch {
    return Response.json({ error: "INVALID_JSON", message: "Invalid JSON body." }, { status: 400 });
  }

  const email = (body.email ?? "").trim().toLowerCase();
  const password = body.password ?? "";
  if (!EMAIL_RE.test(email) || email.length > 200) {
    return Response.json(
      { error: "INVALID_EMAIL", message: "Enter a valid work email address." },
      { status: 400 }
    );
  }
  if (password.length < 8 || password.length > 128) {
    return Response.json(
      { error: "INVALID_PASSWORD", message: "Password must be between 8 and 128 characters." },
      { status: 400 }
    );
  }

  const existing = await env.DB.prepare(`SELECT id FROM monitor_users WHERE email = ?1`)
    .bind(email)
    .first<{ id: string }>();
  if (existing) {
    return Response.json(
      { error: "ACCOUNT_EXISTS", message: "An account already exists for this email. Sign in instead." },
      { status: 409 }
    );
  }

  const id = crypto.randomUUID();
  const passwordHash = await hashPassword(password);
  await env.DB.prepare(
    `INSERT INTO monitor_users (id, email, password_hash, plan_tier) VALUES (?1, ?2, ?3, 'free_sandbox')`
  )
    .bind(id, email, passwordHash)
    .run();

  const token = await signSessionToken({ userId: id, email }, getSessionSecret(env));
  const isHttps = !request.url.startsWith("http://localhost");

  return Response.json(
    {
      ok: true,
      user: {
        id,
        email,
        planTier: "free_sandbox",
        domainLimit: getDomainLimitForPlan("free_sandbox"),
      },
    },
    {
      status: 201,
      headers: {
        "Set-Cookie": buildSessionSetCookieHeader(token, isHttps),
        "Cache-Control": "no-store",
      },
    }
  );
}

export async function handleAuthLogin(request: Request, env: WorkerEnv): Promise<Response> {
  let body: { email?: string; password?: string } = {};
  try {
    body = (await request.json()) as typeof body;
  } catch {
    return Response.json({ error: "INVALID_JSON", message: "Invalid JSON body." }, { status: 400 });
  }

  const email = (body.email ?? "").trim().toLowerCase();
  const password = body.password ?? "";
  if (!EMAIL_RE.test(email) || !password) {
    return Response.json(
      { error: "INVALID_CREDENTIALS", message: "Invalid email or password." },
      { status: 401 }
    );
  }

  const user = await env.DB.prepare(
    `SELECT id, email, password_hash, plan_tier, created_at FROM monitor_users WHERE email = ?1`
  )
    .bind(email)
    .first<MonitorUserRow>();

  if (!user || !(await verifyPassword(password, user.password_hash))) {
    return Response.json(
      { error: "INVALID_CREDENTIALS", message: "Invalid email or password." },
      { status: 401 }
    );
  }

  const token = await signSessionToken({ userId: user.id, email: user.email }, getSessionSecret(env));
  const isHttps = !request.url.startsWith("http://localhost");

  return Response.json(
    {
      ok: true,
      user: {
        id: user.id,
        email: user.email,
        planTier: user.plan_tier,
        domainLimit: getDomainLimitForPlan(user.plan_tier),
      },
    },
    {
      status: 200,
      headers: {
        "Set-Cookie": buildSessionSetCookieHeader(token, isHttps),
        "Cache-Control": "no-store",
      },
    }
  );
}

export async function handleAuthLogout(request: Request): Promise<Response> {
  const isHttps = !request.url.startsWith("http://localhost");
  return Response.json(
    { ok: true },
    {
      status: 200,
      headers: {
        "Set-Cookie": buildClearSessionCookieHeader(isHttps),
        "Cache-Control": "no-store",
      },
    }
  );
}

export async function handleAppMe(request: Request, env: WorkerEnv): Promise<Response> {
  const user = await requireUser(request, env);
  if (!user) {
    return Response.json(
      { authenticated: false, error: "UNAUTHORIZED", message: "Sign in required." },
      { status: 401, headers: { "Cache-Control": "no-store" } }
    );
  }

  const rows = await env.DB.prepare(
    `SELECT id, user_id, domain, cadence, alert_channel, alert_webhook_encrypted,
            last_combined_score, last_track_a_score, last_track_b_score, last_grade,
            last_waf_active, last_apple_pay, last_ucp, last_diff_summary, last_checked_at, created_at
     FROM user_monitored_domains
     WHERE user_id = ?1
     ORDER BY created_at DESC`
  )
    .bind(user.id)
    .all<UserDomainRow>();

  return Response.json(
    {
      authenticated: true,
      user: {
        id: user.id,
        email: user.email,
        planTier: user.plan_tier,
        domainLimit: getDomainLimitForPlan(user.plan_tier),
        createdAt: user.created_at,
      },
      domains: (rows.results ?? []).map(serializeDomainRow),
    },
    { status: 200, headers: { "Cache-Control": "no-store" } }
  );
}

export async function handleAppAddDomain(request: Request, env: WorkerEnv): Promise<Response> {
  const user = await requireUser(request, env);
  if (!user) {
    return Response.json({ error: "UNAUTHORIZED", message: "Sign in required." }, { status: 401 });
  }

  let body: { domain?: string; cadence?: string; alertChannel?: string; alertWebhookUrl?: string } = {};
  try {
    body = (await request.json()) as typeof body;
  } catch {
    return Response.json({ error: "INVALID_JSON", message: "Invalid JSON body." }, { status: 400 });
  }

  let target;
  try {
    target = normalizeTarget(body.domain ?? "");
  } catch (err) {
    return Response.json(
      { error: "INVALID_DOMAIN", message: err instanceof Error ? err.message : "Invalid domain." },
      { status: 400 }
    );
  }

  if (await isDomainOptedOut(env.OPT_OUT_KV, target.canonicalHost, target.etldPlusOne)) {
    return Response.json(
      { error: "DOMAIN_OPTED_OUT", message: "This domain has opted out of CheckoutLint scanning." },
      { status: 410 }
    );
  }

  const limit = getDomainLimitForPlan(user.plan_tier);
  const countRow = await env.DB.prepare(
    `SELECT COUNT(*) AS cnt FROM user_monitored_domains WHERE user_id = ?1`
  )
    .bind(user.id)
    .first<{ cnt: number }>();

  if ((countRow?.cnt ?? 0) >= limit) {
    return Response.json(
      {
        error: "PLAN_LIMIT_REACHED",
        message: `Your current plan supports up to ${limit} monitored ${limit === 1 ? "domain" : "domains"}. Upgrade to Pro Monitor (10 domains) or Agency (50 domains) for higher limits.`,
      },
      { status: 403 }
    );
  }

  const isFreePlan = user.plan_tier === "free_sandbox";
  const cadence = isFreePlan ? "manual" : body.cadence === "6h" ? "6h" : "daily";
  let alertChannel: "none" | "slack" | "webhook" = "none";
  let encryptedWebhook: string | null = null;
  const rawWebhook = (body.alertWebhookUrl ?? "").trim();

  if (rawWebhook) {
    if (isFreePlan) {
      return Response.json(
        {
          error: "UPGRADE_REQUIRED",
          message:
            "Automated Slack & JSON webhook alerts require Pro Monitor ($29/mo) or Agency ($99/mo). Leave webhook blank to use the 1-domain manual sandbox.",
        },
        { status: 403 }
      );
    }
    if (!isSafeWebhookUrl(rawWebhook)) {
      return Response.json(
        {
          error: "INVALID_WEBHOOK",
          message: "Alert webhook URL must be a public HTTPS URL (e.g., https://hooks.slack.com/services/...).",
        },
        { status: 400 }
      );
    }
    const encKey = env.ALERT_ENCRYPTION_KEY ?? env.RATE_LIMIT_MASTER_SECRET;
    if (!encKey) {
      return Response.json(
        { error: "ENCRYPTION_UNAVAILABLE", message: "Alert encryption key is not configured." },
        { status: 503 }
      );
    }
    encryptedWebhook = await encryptAlertDestination(rawWebhook, encKey);
    alertChannel =
      body.alertChannel === "slack" || rawWebhook.includes("hooks.slack.com") ? "slack" : "webhook";
  }

  // Run initial passive scan (or reuse fresh D1/KV snapshot)
  let scan = await getLatestScanForDomain(env.DB, target.canonicalHost);
  if (!scan) {
    scan = await runDomainScan(target.canonicalHost, {
      mode: "on_demand",
      optOutChecker: (h, r) => isDomainOptedOut(env.OPT_OUT_KV, h, r),
    });
    await persistScanResult(env.DB, scan, "monitor");
  }

  const id = crypto.randomUUID();
  const now = new Date().toISOString();
  const diffSummary = scan.wafActive
    ? "Baseline recorded (Edge WAF N/A)"
    : `Baseline recorded: ${scan.scores.combinedGrade} (${scan.scores.combined}/100)`;

  await env.DB.prepare(
    `INSERT INTO user_monitored_domains (
       id, user_id, domain, cadence, alert_channel, alert_webhook_encrypted,
       last_combined_score, last_track_a_score, last_track_b_score, last_grade,
       last_waf_active, last_apple_pay, last_ucp, last_diff_summary, last_checked_at, created_at, updated_at
     ) VALUES (?1, ?2, ?3, ?4, ?5, ?6, ?7, ?8, ?9, ?10, ?11, ?12, ?13, ?14, ?15, ?15, ?15)
     ON CONFLICT(user_id, domain) DO UPDATE SET
       cadence = excluded.cadence,
       alert_channel = excluded.alert_channel,
       alert_webhook_encrypted = COALESCE(excluded.alert_webhook_encrypted, alert_webhook_encrypted),
       last_combined_score = excluded.last_combined_score,
       last_track_a_score = excluded.last_track_a_score,
       last_track_b_score = excluded.last_track_b_score,
       last_grade = excluded.last_grade,
       last_waf_active = excluded.last_waf_active,
       last_apple_pay = excluded.last_apple_pay,
       last_ucp = excluded.last_ucp,
       last_diff_summary = excluded.last_diff_summary,
       last_checked_at = excluded.last_checked_at,
       updated_at = excluded.updated_at`
  )
    .bind(
      id,
      user.id,
      target.canonicalHost,
      cadence,
      alertChannel,
      encryptedWebhook,
      scan.scores.combined,
      scan.scores.trackA.score,
      scan.scores.trackB.score,
      scan.scores.combinedGrade,
      scan.wafActive ? 1 : 0,
      scan.signals.protocols.applePayDomainVerified ? 1 : 0,
      scan.signals.protocols.ucpVersion ? 1 : 0,
      diffSummary,
      now
    )
    .run();

  const saved = await env.DB.prepare(
    `SELECT id, user_id, domain, cadence, alert_channel, alert_webhook_encrypted,
            last_combined_score, last_track_a_score, last_track_b_score, last_grade,
            last_waf_active, last_apple_pay, last_ucp, last_diff_summary, last_checked_at, created_at
     FROM user_monitored_domains WHERE user_id = ?1 AND domain = ?2`
  )
    .bind(user.id, target.canonicalHost)
    .first<UserDomainRow>();

  return Response.json(
    { ok: true, domain: saved ? serializeDomainRow(saved) : null },
    { status: 201, headers: { "Cache-Control": "no-store" } }
  );
}

export async function handleAppCheckDomain(
  request: Request,
  domainId: string,
  env: WorkerEnv
): Promise<Response> {
  const user = await requireUser(request, env);
  if (!user) {
    return Response.json({ error: "UNAUTHORIZED", message: "Sign in required." }, { status: 401 });
  }

  const row = await env.DB.prepare(
    `SELECT id, user_id, domain, cadence, alert_channel, alert_webhook_encrypted,
            last_combined_score, last_track_a_score, last_track_b_score, last_grade,
            last_waf_active, last_apple_pay, last_ucp, last_diff_summary, last_checked_at, created_at
     FROM user_monitored_domains WHERE id = ?1 AND user_id = ?2`
  )
    .bind(domainId, user.id)
    .first<UserDomainRow>();

  if (!row) {
    return Response.json({ error: "NOT_FOUND", message: "Monitored domain not found." }, { status: 404 });
  }

  const previous = await getLatestScanForDomain(env.DB, row.domain);
  const current = await runDomainScan(row.domain, {
    mode: "on_demand",
    optOutChecker: (h, r) => isDomainOptedOut(env.OPT_OUT_KV, h, r),
  });

  await persistScanResult(env.DB, current, "monitor");

  const regressions = previous ? detectRegressions(previous, current) : [];
  let diffSummary = current.wafActive
    ? "Edge WAF N/A observed (no false alert triggered)"
    : regressions.length > 0
      ? `Regression alert: ${regressions.map((r) => r.message).join(" | ")}`
      : `Clean check: ${current.scores.combinedGrade} (${current.scores.combined}/100) — no regressions`;

  let alertDelivered = false;
  const encKey = env.ALERT_ENCRYPTION_KEY ?? env.RATE_LIMIT_MASTER_SECRET;
  if (
    user.plan_tier !== "free_sandbox" &&
    regressions.length > 0 &&
    row.alert_webhook_encrypted &&
    encKey
  ) {
    try {
      const dest = await decryptAlertDestination(row.alert_webhook_encrypted, encKey);
      if (isSafeWebhookUrl(dest)) {
        const payload =
          row.alert_channel === "slack"
            ? buildSlackAlertPayload(current, regressions)
            : {
                event: "checkoutlint.regression",
                domain: current.hostname,
                scannedAt: current.scannedAt,
                scores: current.scores,
                findings: regressions,
                reportUrl: `${BRAND.origin}/report/${encodeURIComponent(current.hostname)}`,
              };
        const res = await fetch(dest, {
          method: "POST",
          headers: { "Content-Type": "application/json", "User-Agent": BRAND.botUserAgent },
          body: JSON.stringify(payload),
          signal: AbortSignal.timeout(5_000),
        });
        alertDelivered = res.ok;
      }
    } catch {
      diffSummary += " (webhook delivery attempted)";
    }
  }

  const now = new Date().toISOString();
  await env.DB.prepare(
    `UPDATE user_monitored_domains SET
       last_combined_score = ?1,
       last_track_a_score = ?2,
       last_track_b_score = ?3,
       last_grade = ?4,
       last_waf_active = ?5,
       last_apple_pay = ?6,
       last_ucp = ?7,
       last_diff_summary = ?8,
       last_checked_at = ?9,
       updated_at = ?9
     WHERE id = ?10 AND user_id = ?11`
  )
    .bind(
      current.scores.combined,
      current.scores.trackA.score,
      current.scores.trackB.score,
      current.scores.combinedGrade,
      current.wafActive ? 1 : 0,
      current.signals.protocols.applePayDomainVerified ? 1 : 0,
      current.signals.protocols.ucpVersion ? 1 : 0,
      diffSummary,
      now,
      row.id,
      user.id
    )
    .run();

  const updated = await env.DB.prepare(
    `SELECT id, user_id, domain, cadence, alert_channel, alert_webhook_encrypted,
            last_combined_score, last_track_a_score, last_track_b_score, last_grade,
            last_waf_active, last_apple_pay, last_ucp, last_diff_summary, last_checked_at, created_at
     FROM user_monitored_domains WHERE id = ?1`
  )
    .bind(row.id)
    .first<UserDomainRow>();

  return Response.json(
    {
      ok: true,
      regressionsCount: regressions.length,
      alertDelivered,
      domain: updated ? serializeDomainRow(updated) : null,
    },
    { status: 200, headers: { "Cache-Control": "no-store" } }
  );
}

export async function handleAppTestAlert(
  request: Request,
  domainId: string,
  env: WorkerEnv
): Promise<Response> {
  const user = await requireUser(request, env);
  if (!user) {
    return Response.json({ error: "UNAUTHORIZED", message: "Sign in required." }, { status: 401 });
  }

  const row = await env.DB.prepare(
    `SELECT id, domain, alert_channel, alert_webhook_encrypted
     FROM user_monitored_domains WHERE id = ?1 AND user_id = ?2`
  )
    .bind(domainId, user.id)
    .first<{ id: string; domain: string; alert_channel: string; alert_webhook_encrypted: string | null }>();

  if (!row) {
    return Response.json({ error: "NOT_FOUND", message: "Monitored domain not found." }, { status: 404 });
  }
  if (user.plan_tier === "free_sandbox") {
    return Response.json(
      {
        error: "UPGRADE_REQUIRED",
        message: "Automated Slack & JSON webhook alerts require Pro Monitor ($29/mo) or Agency ($99/mo).",
      },
      { status: 403 }
    );
  }
  const encKey = env.ALERT_ENCRYPTION_KEY ?? env.RATE_LIMIT_MASTER_SECRET;
  if (!row.alert_webhook_encrypted || !encKey) {
    return Response.json(
      { error: "NO_WEBHOOK", message: "No Slack or JSON alert webhook configured for this domain." },
      { status: 400 }
    );
  }

  const dest = await decryptAlertDestination(row.alert_webhook_encrypted, encKey);
  if (!isSafeWebhookUrl(dest)) {
    return Response.json({ error: "INVALID_WEBHOOK", message: "Invalid webhook target." }, { status: 400 });
  }

  const testPayload = {
    text: `[${BRAND.name}] Test alert verified for ${row.domain} (${BRAND.origin}/report/${encodeURIComponent(row.domain)})`,
    event: "checkoutlint.test_alert",
    domain: row.domain,
    sentAt: new Date().toISOString(),
  };

  try {
    const res = await fetch(dest, {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify(testPayload),
    });
    return Response.json(
      {
        ok: res.ok,
        status: res.status,
        message: res.ok
          ? `Test webhook delivered cleanly (HTTP ${res.status}).`
          : `Webhook endpoint returned HTTP ${res.status}.`,
      },
      { status: res.ok ? 200 : 502, headers: { "Cache-Control": "no-store" } }
    );
  } catch (err) {
    return Response.json(
      {
        ok: false,
        message: `Webhook delivery could not reach endpoint: ${err instanceof Error ? err.message : "network error"}`,
      },
      { status: 502, headers: { "Cache-Control": "no-store" } }
    );
  }
}

export async function handleAppDeleteDomain(
  request: Request,
  domainId: string,
  env: WorkerEnv
): Promise<Response> {
  const user = await requireUser(request, env);
  if (!user) {
    return Response.json({ error: "UNAUTHORIZED", message: "Sign in required." }, { status: 401 });
  }

  await env.DB.prepare(`DELETE FROM user_monitored_domains WHERE id = ?1 AND user_id = ?2`)
    .bind(domainId, user.id)
    .run();

  return Response.json({ ok: true }, { status: 200, headers: { "Cache-Control": "no-store" } });
}

interface ScanHistoryDbRow {
  id: string;
  scan_mode: string;
  rubric_version: string;
  track_a_score: number | null;
  track_b_score: number | null;
  combined_score: number | null;
  grade: string | null;
  waf_active: number;
  scanned_at: string;
  result_json: string | null;
}

export async function handleAppDomainHistory(
  request: Request,
  domainId: string,
  env: WorkerEnv
): Promise<Response> {
  const user = await requireUser(request, env);
  if (!user) {
    return Response.json({ error: "UNAUTHORIZED", message: "Sign in required." }, { status: 401 });
  }

  const owned = await env.DB.prepare(
    `SELECT id, domain FROM user_monitored_domains WHERE id = ?1 AND user_id = ?2`
  )
    .bind(domainId, user.id)
    .first<{ id: string; domain: string }>();

  if (!owned) {
    return Response.json({ error: "NOT_FOUND", message: "Monitored domain not found." }, { status: 404 });
  }

  const limit = user.plan_tier === "agency" || user.plan_tier === "agency_scale" ? 60 : 30;
  const rows = await env.DB.prepare(
    `SELECT id, scan_mode, rubric_version, track_a_score, track_b_score, combined_score, grade, waf_active, scanned_at, result_json
     FROM scans
     WHERE domain = ?1
     ORDER BY scanned_at DESC
     LIMIT ?2`
  )
    .bind(owned.domain, limit)
    .all<ScanHistoryDbRow>();

  const list = rows.results ?? [];
  let latestScan: ScanResult | null = null;
  for (const r of list) {
    if (r.result_json) {
      try {
        const parsed = JSON.parse(r.result_json) as ScanResult;
        latestScan = hydrateLegacyScanResult(parsed);
        break;
      } catch {
        // skip corrupt row
      }
    }
  }

  // Compute score delta relative to previous evaluated scan in chronological order
  const chronological = [...list].reverse();
  let prevEvaluatedScore: number | null = null;
  const deltaById = new Map<string, number | null>();
  for (const r of chronological) {
    if (r.waf_active === 1 || r.combined_score === null) {
      deltaById.set(r.id, null);
    } else {
      deltaById.set(r.id, prevEvaluatedScore !== null ? r.combined_score - prevEvaluatedScore : null);
      prevEvaluatedScore = r.combined_score;
    }
  }

  const history = list.map((r) => ({
    id: r.id,
    scanMode: r.scan_mode,
    rubricVersion: r.rubric_version,
    combinedScore: r.waf_active === 1 ? null : r.combined_score,
    trackAScore: r.waf_active === 1 ? null : r.track_a_score,
    trackBScore: r.waf_active === 1 ? null : r.track_b_score,
    grade: r.waf_active === 1 ? "N/A" : (r.grade ?? "N/A"),
    wafActive: r.waf_active === 1,
    scoreDelta: deltaById.get(r.id) ?? null,
    scannedAt: r.scanned_at,
  }));

  return Response.json(
    {
      ok: true,
      domain: owned.domain,
      history,
      latestScan,
    },
    { status: 200, headers: { "Cache-Control": "no-store" } }
  );
}
