import { runDomainScan } from "@checkoutlint/scanner-core";
import { BRAND } from "@checkoutlint/shared";
import type { ScanResult } from "@checkoutlint/shared";
import { getLatestScanForDomain, persistScanResult } from "../db/repository.js";
import { decryptAlertDestination } from "../security/aes-gcm.js";
import { isDomainOptedOut } from "../security/opt-out-guard.js";
import type { WorkerEnv } from "../types.js";

/**
 * Automated Pro Monitor & Agency Regression Watchdog Engine.
 * Runs via Cloudflare Cron Triggers to detect silent checkout & protocol regressions
 * (Apple Pay .well-known redirect/403, score drops, UCP/ACP offline, AI search bot blocks)
 * and dispatch Slack / JSON Webhook alerts cleanly.
 */

export interface RegressionFinding {
  code:
    | "APPLE_PAY_REGRESSION"
    | "SCORE_DROP"
    | "PROTOCOL_OFFLINE"
    | "AI_SEARCH_BLOCKED"
    | "SECURITY_ALERT";
  severity: "critical" | "high" | "medium";
  message: string;
}

export function detectRegressions(
  previous: ScanResult,
  current: ScanResult
): RegressionFinding[] {
  const findings: RegressionFinding[] = [];

  // Never trigger false regressions if the edge WAF temporarily challenged probes
  if (current.wafActive) {
    return findings;
  }

  // 1. Apple Pay .well-known regression
  if (
    previous.signals.protocols.applePayDomainVerified &&
    !current.signals.protocols.applePayDomainVerified
  ) {
    findings.push({
      code: "APPLE_PAY_REGRESSION",
      severity: "critical",
      message: `Apple Pay /.well-known verification changed from valid to unverified on ${current.hostname}.`,
    });
  }

  // 2. Combined or Track A score drop (>= 5 pts)
  if (
    previous.scores.combined !== null &&
    current.scores.combined !== null &&
    previous.scores.combined - current.scores.combined >= 5
  ) {
    findings.push({
      code: "SCORE_DROP",
      severity: "high",
      message: `Combined readiness score dropped from ${previous.scores.combined} (${previous.scores.combinedGrade}) to ${current.scores.combined} (${current.scores.combinedGrade}).`,
    });
  }

  // 3. Google UCP / Stripe ACP / llms.txt went offline
  if (previous.signals.protocols.ucpVersion && !current.signals.protocols.ucpVersion) {
    findings.push({
      code: "PROTOCOL_OFFLINE",
      severity: "high",
      message: `Google UCP manifest (/.well-known/ucp) is no longer detected (previously v${previous.signals.protocols.ucpVersion}).`,
    });
  }
  if (previous.signals.protocols.acpVersion && !current.signals.protocols.acpVersion) {
    findings.push({
      code: "PROTOCOL_OFFLINE",
      severity: "high",
      message: `OpenAI/Stripe ACP manifest (/.well-known/acp.json) is no longer detected (previously v${previous.signals.protocols.acpVersion}).`,
    });
  }

  // 4. Live AI search bots newly blocked
  const prevSearchOk = previous.crawlerMatrix
    .filter((c) => c.bucket === "ai_search_shopping")
    .every((c) => c.rootAllowed);
  const currBlocked = current.crawlerMatrix.filter(
    (c) => c.bucket === "ai_search_shopping" && !c.rootAllowed
  );
  if (prevSearchOk && currBlocked.length > 0) {
    findings.push({
      code: "AI_SEARCH_BLOCKED",
      severity: "medium",
      message: `AI search crawler(s) newly disallowed in robots.txt: ${currBlocked.map((b) => b.userAgent).join(", ")}.`,
    });
  }

  // 5. Public manifest security alert
  if (current.signals.securityAlerts.length > 0) {
    findings.push({
      code: "SECURITY_ALERT",
      severity: "critical",
      message: `Public manifest key-hygiene alert observed: ${current.signals.securityAlerts.join(", ")}.`,
    });
  }

  return findings;
}

export function buildSlackAlertPayload(
  scan: ScanResult,
  findings: RegressionFinding[]
): Record<string, unknown> {
  const reportUrl = `${BRAND.origin}/report/${encodeURIComponent(scan.hostname)}`;
  const bulletLines = findings.map((f) => `• *[${f.severity.toUpperCase()}]* ${f.message}`).join("\n");

  return {
    text: `[${BRAND.name} Alert] ${scan.hostname}: ${findings.length} protocol regression(s) observed`,
    blocks: [
      {
        type: "header",
        text: {
          type: "plain_text",
          text: `${BRAND.name} Watchdog Alert — ${scan.hostname}`,
        },
      },
      {
        type: "section",
        text: {
          type: "mrkdwn",
          text: `*Grade:* ${scan.scores.combinedGrade} (${scan.scores.combined ?? "N/A"}/100) · *Track A:* ${scan.scores.trackA.score ?? "N/A"} · *Track B:* ${scan.scores.trackB.score ?? "N/A"}\n*Observed UTC:* \`${scan.scannedAt}\`\n\n${bulletLines}`,
        },
      },
      {
        type: "section",
        text: {
          type: "mrkdwn",
          text: `<${reportUrl}|Inspect Raw Evidence & Copy-Paste Fixes →>`,
        },
      },
    ],
  };
}

interface DueSubscriptionRow {
  id: string;
  domain: string;
  check_cadence_hours: number;
  alert_channel: "webhook" | "slack" | "email";
  alert_destination_encrypted: string;
  alert_on_grade_drop: number;
  alert_on_apple_pay_fail: number;
  alert_on_protocol_regress: number;
}

export async function runDueMonitoringChecks(env: WorkerEnv): Promise<{
  checked: number;
  alertsSent: number;
}> {
  const nowIso = new Date().toISOString();
  const due = await env.DB.prepare(
    `SELECT id, domain, check_cadence_hours, alert_channel, alert_destination_encrypted,
            alert_on_grade_drop, alert_on_apple_pay_fail, alert_on_protocol_regress
     FROM monitoring_subscriptions
     WHERE subscription_status = 'active'
       AND domain != 'pending-setup.example'
       AND (next_check_at IS NULL OR next_check_at <= ?1)
     ORDER BY COALESCE(next_check_at, '1970-01-01') ASC
     LIMIT 20`
  )
    .bind(nowIso)
    .all<DueSubscriptionRow>();

  const rows = due.results ?? [];
  let checked = 0;
  let alertsSent = 0;
  const encKey = env.ALERT_ENCRYPTION_KEY ?? env.RATE_LIMIT_MASTER_SECRET ?? "";

  for (const sub of rows) {
    try {
      const previous = await getLatestScanForDomain(env.DB, sub.domain);
      const current = await runDomainScan(sub.domain, {
        mode: "batch",
        optOutChecker: (h, r) => isDomainOptedOut(env.OPT_OUT_KV, h, r),
      });
      checked += 1;

      await persistScanResult(env.DB, current, "monitor");

      const rawFindings = previous ? detectRegressions(previous, current) : [];
      const activeFindings = rawFindings.filter((f) => {
        if (f.code === "APPLE_PAY_REGRESSION" && sub.alert_on_apple_pay_fail === 0) return false;
        if (f.code === "SCORE_DROP" && sub.alert_on_grade_drop === 0) return false;
        if (
          (f.code === "PROTOCOL_OFFLINE" || f.code === "AI_SEARCH_BLOCKED") &&
          sub.alert_on_protocol_regress === 0
        ) {
          return false;
        }
        return true;
      });

      let notifiedAt: string | null = null;
      if (activeFindings.length > 0 && encKey && (sub.alert_channel === "slack" || sub.alert_channel === "webhook")) {
        const destUrl = await decryptAlertDestination(sub.alert_destination_encrypted, encKey);
        if (destUrl.startsWith("https://")) {
          const payload =
            sub.alert_channel === "slack"
              ? buildSlackAlertPayload(current, activeFindings)
              : {
                  event: "checkoutlint.regression",
                  domain: current.hostname,
                  scannedAt: current.scannedAt,
                  scores: current.scores,
                  findings: activeFindings,
                  reportUrl: `${BRAND.origin}/report/${encodeURIComponent(current.hostname)}`,
                };

          const hookRes = await fetch(destUrl, {
            method: "POST",
            headers: { "Content-Type": "application/json", "User-Agent": BRAND.botUserAgent },
            body: JSON.stringify(payload),
            signal: AbortSignal.timeout(5_000),
          });
          if (hookRes.ok) {
            alertsSent += 1;
            notifiedAt = new Date().toISOString();
          }
        }
      }

      const nextCheckAt = new Date(
        Date.now() + sub.check_cadence_hours * 3600 * 1000
      ).toISOString();

      await env.DB.prepare(
        `UPDATE monitoring_subscriptions
         SET last_score_snapshot = ?1,
             last_notified_at = COALESCE(?2, last_notified_at),
             next_check_at = ?3,
             updated_at = ?4
         WHERE id = ?5`
      )
        .bind(current.scores.combined, notifiedAt, nextCheckAt, nowIso, sub.id)
        .run();
    } catch (err) {
      console.error(
        JSON.stringify({
          event: "monitor_check_error",
          domain: sub.domain,
          error: err instanceof Error ? err.message : String(err),
        })
      );
    }
  }

  return { checked, alertsSent };
}
