import { BRAND } from "@checkoutlint/shared";
import type { CheckResult, FixRecommendation, ScanResult } from "@checkoutlint/shared";

/**
 * Generates an objective, copy-paste AI Coding Agent fix prompt (Cursor / Claude Code / Gemini CLI)
 * directly from passive public observations. Strictly zero defamatory phrasing.
 */
export function buildAgentFixPrompt(scan: ScanResult, focusedFix?: FixRecommendation): string {
  const failingChecks: CheckResult[] = scan.checks.filter(
    (c) => (c.status === "fail" || c.status === "warn") && c.remediation
  );

  const selectedChecks = focusedFix
    ? failingChecks.filter((c) => c.remediation?.fixId === focusedFix.fixId)
    : failingChecks.slice(0, 5);

  const itemsText =
    selectedChecks.length > 0
      ? selectedChecks
          .map((c, idx) => {
            const trackLabel = c.track === "track_a_checkout_hygiene" ? "Track A" : "Track B";
            const evidenceLine = c.evidence[0]
              ? `${c.evidence[0].label}: ${c.evidence[0].value}`
              : c.summary;
            return [
              `${idx + 1}. [${c.id} — ${c.title} (${c.score}/${c.maxScore} ${trackLabel})]`,
              `   - Observed: ${evidenceLine}`,
              `   - Recommendation: ${c.remediation?.title ?? c.details}`,
              `   - Impact: +${c.remediation?.pointsRecoverable ?? 0} pts (~${c.remediation?.estimatedMinutes ?? 10} min)`,
              c.remediation?.docUrl ? `   - Reference: ${c.remediation.docUrl}` : null,
            ]
              .filter(Boolean)
              .join("\n");
          })
          .join("\n\n")
      : `1. Review ${scan.hostname} protocol posture on ${BRAND.origin}/report/${encodeURIComponent(scan.hostname)}.`;

  return [
    `You are assisting with web checkout and agentic commerce protocol readiness for \`${scan.hostname}\`.`,
    `Below are observed public HTTP endpoint findings from ${BRAND.name} (Rubric v${scan.rubricVersion}, observed ${scan.scannedAt}):`,
    ``,
    itemsText,
    ``,
    `Task:`,
    `- Inspect this repository's web server, edge proxy, Next.js, Vercel, or Cloudflare configuration.`,
    `- Implement minimal, production-safe changes for the items above without weakening unrelated security headers or exposing private keys/secrets.`,
    `- After deployment, verify the live endpoints with \`npx ${BRAND.cliPackage} check ${scan.hostname}\` or re-scan at ${BRAND.origin}/report/${encodeURIComponent(scan.hostname)}.`,
  ].join("\n");
}

/**
 * Generates a structured Slack / Jira engineering ticket for storefront teams.
 */
export function buildEngineeringTicket(scan: ScanResult, focusedFix?: FixRecommendation): string {
  const headline = focusedFix
    ? `[CheckoutLint] ${scan.hostname}: ${focusedFix.title} (+${focusedFix.pointsRecoverable} pts)`
    : `[CheckoutLint] ${scan.hostname} Protocol Readiness Summary (${scan.scores.combinedGrade} · ${scan.scores.combined ?? "N/A"}/100)`;

  const fixes = focusedFix ? [focusedFix] : scan.topFixes.slice(0, 4);
  const fixLines =
    fixes.length > 0
      ? fixes
          .map(
            (f, i) =>
              `${i + 1}. ${f.title} (+${f.pointsRecoverable} pts · ~${f.estimatedMinutes} min) — ${f.impactSummary}`
          )
          .join("\n")
      : "No priority remediation items identified in latest passive scan.";

  return [
    headline,
    `Observed UTC: ${scan.scannedAt} | Rubric: v${scan.rubricVersion} | Platform: ${scan.signals.detectedPlatform}`,
    `Track A (Checkout & Wallets): ${scan.scores.trackA.grade} (${scan.scores.trackA.score ?? "N/A"}/100)`,
    `Track B (Agentic & AI): ${scan.scores.trackB.grade} (${scan.scores.trackB.score ?? "N/A"}/100)`,
    ``,
    `Recommended Actions:`,
    fixLines,
    ``,
    `Full Transparent Telemetry & Evidence: ${BRAND.origin}/report/${encodeURIComponent(scan.hostname)}`,
  ].join("\n");
}

/**
 * Generates defamation-safe social share text (Spec 05 §2.7A).
 */
export function buildSocialShareCopy(scan: ScanResult): string {
  if (scan.wafActive) {
    return `Inspected public checkout & agentic commerce endpoints for ${scan.hostname} on ${BRAND.name} (Rubric v${scan.rubricVersion}): N/A — Edge WAF Active (passive inspection halted without bypass). Full telemetry: ${BRAND.origin}/report/${encodeURIComponent(scan.hostname)}`;
  }
  return `Audited public checkout & agentic commerce endpoints for ${scan.hostname} on ${BRAND.name} (Rubric v${scan.rubricVersion}) — Track A (Checkout Hygiene): ${scan.scores.trackA.score}/100 (${scan.scores.trackA.grade}) · Track B (Agentic Readiness): ${scan.scores.trackB.score}/100 (${scan.scores.trackB.grade}). Telemetry & fixes: ${BRAND.origin}/report/${encodeURIComponent(scan.hostname)}`;
}
