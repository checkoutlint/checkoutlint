import { BRAND } from "@checkoutlint/shared";
import type { CheckResult, DisplayGrade, ScanResult } from "@checkoutlint/shared";

export interface CliParsedArgs {
  command: "check" | "prompt" | "help" | "version";
  target: string | null;
  json: boolean;
  markdown: boolean;
  noColor: boolean;
  minScore: number | null;
  minTrackA: number | null;
  failOnApplePay: boolean;
  strictWaf: boolean;
}

export interface GateEvaluation {
  passed: boolean;
  exitCode: 0 | 1;
  reasons: string[];
}

export function parseCliArgs(argv: string[]): CliParsedArgs {
  const args = argv.slice();
  let command: CliParsedArgs["command"] = "check";
  let target: string | null = null;
  let json = false;
  let markdown = false;
  let noColor = false;
  let minScore: number | null = null;
  let minTrackA: number | null = null;
  let failOnApplePay = false;
  let strictWaf = false;

  if (args.length === 0 || args.includes("-h") || args.includes("--help")) {
    return {
      command: "help",
      target: null,
      json,
      markdown,
      noColor,
      minScore,
      minTrackA,
      failOnApplePay,
      strictWaf,
    };
  }

  if (args.includes("-v") || args.includes("--version")) {
    return {
      command: "version",
      target: null,
      json,
      markdown,
      noColor,
      minScore,
      minTrackA,
      failOnApplePay,
      strictWaf,
    };
  }

  let idx = 0;
  const first = args[0];
  if (first === "check" || first === "prompt") {
    command = first;
    idx = 1;
  }

  while (idx < args.length) {
    const token = args[idx]!;
    if (token === "--json") {
      json = true;
    } else if (token === "--markdown" || token === "--md") {
      markdown = true;
    } else if (token === "--no-color") {
      noColor = true;
    } else if (token === "--fail-on-apple-pay") {
      failOnApplePay = true;
    } else if (token === "--strict-waf") {
      strictWaf = true;
    } else if (token === "--min-score" && args[idx + 1]) {
      const parsed = Number.parseInt(args[idx + 1]!, 10);
      if (Number.isFinite(parsed)) minScore = Math.max(0, Math.min(100, parsed));
      idx += 1;
    } else if (token === "--min-track-a" && args[idx + 1]) {
      const parsed = Number.parseInt(args[idx + 1]!, 10);
      if (Number.isFinite(parsed)) minTrackA = Math.max(0, Math.min(100, parsed));
      idx += 1;
    } else if (!token.startsWith("-") && !target) {
      target = token;
    }
    idx += 1;
  }

  if (!target) {
    command = "help";
  }

  return {
    command,
    target,
    json,
    markdown,
    noColor,
    minScore,
    minTrackA,
    failOnApplePay,
    strictWaf,
  };
}

/**
 * Evaluates optional CI quality gates.
 * Respects Edge WAF Neutrality: `wafActive === true` does NOT fail CI unless `--strict-waf` is passed.
 */
export function evaluateCiGates(scan: ScanResult, opts: CliParsedArgs): GateEvaluation {
  const reasons: string[] = [];

  if (scan.wafActive) {
    if (opts.strictWaf) {
      reasons.push("Edge WAF challenge intercepted passive probes (--strict-waf enabled).");
      return { passed: false, exitCode: 1, reasons };
    }
    return { passed: true, exitCode: 0, reasons: [] };
  }

  if (
    opts.minScore !== null &&
    scan.scores.combined !== null &&
    scan.scores.combined < opts.minScore
  ) {
    reasons.push(
      `Combined score ${scan.scores.combined}/100 is below --min-score ${opts.minScore}.`
    );
  }

  if (
    opts.minTrackA !== null &&
    scan.scores.trackA.score !== null &&
    scan.scores.trackA.score < opts.minTrackA
  ) {
    reasons.push(
      `Track A score ${scan.scores.trackA.score}/100 is below --min-track-a ${opts.minTrackA}.`
    );
  }

  if (opts.failOnApplePay && !scan.signals.protocols.applePayDomainVerified) {
    reasons.push("Apple Pay /.well-known verification not valid (--fail-on-apple-pay enabled).");
  }

  return {
    passed: reasons.length === 0,
    exitCode: reasons.length === 0 ? 0 : 1,
    reasons,
  };
}

export function formatAgentPrompt(scan: ScanResult): string {
  const failing = scan.checks.filter(
    (c) => (c.status === "fail" || c.status === "warn") && c.remediation
  );

  const items =
    failing.length > 0
      ? failing
          .slice(0, 6)
          .map((c, idx) => {
            const trackLabel = c.track === "track_a_checkout_hygiene" ? "Track A" : "Track B";
            const ev = c.evidence[0] ? `${c.evidence[0].label}: ${c.evidence[0].value}` : c.summary;
            return [
              `${idx + 1}. [${c.id} — ${c.title} (${c.score}/${c.maxScore} ${trackLabel})]`,
              `   - Observed: ${ev}`,
              `   - Fix: ${c.remediation?.title ?? c.details} (+${c.remediation?.pointsRecoverable ?? 0} pts · ~${c.remediation?.estimatedMinutes ?? 10} min)`,
            ].join("\n");
          })
          .join("\n\n")
      : `No priority gaps detected on ${scan.hostname}.`;

  return [
    `You are assisting with web checkout and agentic commerce protocol readiness for \`${scan.hostname}\`.`,
    `Observed by ${BRAND.name} (Rubric v${scan.rubricVersion}, UTC ${scan.scannedAt}):`,
    ``,
    items,
    ``,
    `Task:`,
    `- Inspect server/edge/Next.js/Cloudflare config and implement minimal, production-safe fixes without weakening security headers or exposing secrets.`,
    `- Verify after deploy using \`npx ${BRAND.cliPackage} check ${scan.hostname}\`.`,
  ].join("\n");
}

export function formatMarkdownReport(scan: ScanResult, gate: GateEvaluation): string {
  const reportUrl = `${BRAND.origin}/report/${encodeURIComponent(scan.hostname)}`;
  const badgeUrl = `${BRAND.origin}/api/badge/${encodeURIComponent(scan.hostname)}.svg`;

  if (scan.wafActive) {
    return [
      `## ${BRAND.name} Protocol Readiness — \`${scan.hostname}\``,
      ``,
      `**Grade: \`N/A — Edge WAF Active (Not Evaluated)\`**`,
      ``,
      `Passive inspection halted immediately upon encountering an edge security challenge at \`${scan.scannedAt}\` (zero bypass attempts).`,
      ``,
      `[View full passive telemetry](${reportUrl}) · Rubric v${scan.rubricVersion}`,
    ].join("\n");
  }

  const rows = scan.checks
    .map((c: CheckResult) => {
      const icon =
        c.status === "pass"
          ? "PASS"
          : c.status === "warn"
            ? "ADVISORY"
            : c.status === "fail"
              ? "GAP"
              : "INFO";
      return `| \`${c.id}\` | ${c.title} | **${icon}** | \`${c.score}/${c.maxScore}\` |`;
    })
    .join("\n");

  const fixesSection =
    scan.topFixes.length > 0
      ? [
          ``,
          `### Top Recoverable Improvements`,
          ...scan.topFixes
            .slice(0, 4)
            .map(
              (f) =>
                `- **${f.title}** (\`+${f.pointsRecoverable} pts\` · ~${f.estimatedMinutes} min) — ${f.impactSummary}`
            ),
        ].join("\n")
      : "";

  const gateNote = gate.passed
    ? ""
    : `\n> **CI Gate Notice:** ${gate.reasons.join(" ")}\n`;

  return [
    `## ${BRAND.name} Protocol Readiness — \`${scan.hostname}\``,
    ``,
    `[![${BRAND.name} Readiness](${badgeUrl})](${reportUrl})`,
    ``,
    `| Metric | Grade | Score | Weight |`,
    `| :--- | :---: | :---: | :---: |`,
    `| **Combined Readiness** | **${scan.scores.combinedGrade}** | **${scan.scores.combined}/100** | 100% |`,
    `| Track A — Checkout & Wallets | ${scan.scores.trackA.grade} | ${scan.scores.trackA.score}/100 | 65% |`,
    `| Track B — Agentic & AI Bots | ${scan.scores.trackB.grade} | ${scan.scores.trackB.score}/100 | 35% |`,
    gateNote,
    `### Diagnostic Checks (Rubric v${scan.rubricVersion})`,
    ``,
    `| Check ID | Signal | Status | Points |`,
    `| :--- | :--- | :---: | :---: |`,
    rows,
    fixesSection,
    ``,
    `<sub>Observed UTC \`${scan.scannedAt}\` · ${scan.probes.length} passive probes · ${(scan.durationMs / 1000).toFixed(2)}s · [Full Report & Copy-Paste Fixes](${reportUrl})</sub>`,
  ].join("\n");
}

function colorize(text: string, code: string, enabled: boolean): string {
  return enabled ? `\x1b[${code}m${text}\x1b[0m` : text;
}

function gradeColor(grade: DisplayGrade): string {
  if (grade === "N/A") return "36";
  if (grade.startsWith("A")) return "32";
  if (grade.startsWith("B")) return "36";
  if (grade.startsWith("C")) return "33";
  return "31";
}

export function formatTerminalReport(
  scan: ScanResult,
  gate: GateEvaluation,
  useColor: boolean
): string {
  const c = (text: string, code: string) => colorize(text, code, useColor);
  const lines: string[] = [];

  lines.push("");
  lines.push(
    `${c(BRAND.name, "1;36")} ${c(`v${scan.rubricVersion}`, "2")} — ${c(scan.hostname, "1;37")}`
  );
  lines.push(
    c(
      `Observed ${scan.scannedAt} · ${scan.probes.length} passive probes · ${(scan.totalBytesTransferred / 1024).toFixed(1)} KB · ${(scan.durationMs / 1000).toFixed(2)}s`,
      "2"
    )
  );
  lines.push(c("─".repeat(72), "2"));

  if (scan.wafActive) {
    lines.push(
      `Grade: ${c("N/A — Edge WAF Active (Not Evaluated)", "1;36")}`
    );
    lines.push(
      "Passive inspection halted without bypass attempts. Edge bot mitigation is never scored as F."
    );
  } else {
    const gc = gradeColor(scan.scores.combinedGrade);
    lines.push(
      `Combined:  ${c(`${scan.scores.combinedGrade} (${scan.scores.combined}/100)`, `1;${gc}`)}  ·  ${scan.scores.readinessLabel}`
    );
    lines.push(
      `Track A:   ${c(`${scan.scores.trackA.grade} (${scan.scores.trackA.score}/100)`, `1;${gradeColor(scan.scores.trackA.grade)}`)}  Checkout & Wallets (65%)`
    );
    lines.push(
      `Track B:   ${c(`${scan.scores.trackB.grade} (${scan.scores.trackB.score}/100)`, `1;${gradeColor(scan.scores.trackB.grade)}`)}  Agentic Commerce & AI Bots (35%)`
    );
    lines.push(
      `Platform:  ${scan.signals.detectedPlatform}  ·  Edge: ${scan.signals.cdnOrWaf}`
    );
  }

  lines.push(c("─".repeat(72), "2"));
  for (const check of scan.checks) {
    const tag =
      check.status === "pass"
        ? c("PASS", "32")
        : check.status === "warn"
          ? c("WARN", "33")
          : check.status === "fail"
            ? c("GAP ", "31")
            : c("INFO", "36");
    const pts = `${check.score}/${check.maxScore}`.padStart(6);
    lines.push(`  [${tag}] ${pts}  ${check.title}`);
  }

  if (scan.topFixes.length > 0 && !scan.wafActive) {
    lines.push(c("─".repeat(72), "2"));
    lines.push(c("Top Recoverable Fixes:", "1;37"));
    for (const fix of scan.topFixes.slice(0, 4)) {
      lines.push(
        `  • ${fix.title} ${c(`(+${fix.pointsRecoverable} pts · ~${fix.estimatedMinutes}m)`, "32")}`
      );
    }
  }

  if (!gate.passed) {
    lines.push(c("─".repeat(72), "2"));
    lines.push(c("CI Gate Failed:", "1;31"));
    for (const r of gate.reasons) {
      lines.push(`  x ${r}`);
    }
  }

  lines.push(c("─".repeat(72), "2"));
  lines.push(
    c(
      `Full report & fixes: ${BRAND.origin}/report/${encodeURIComponent(scan.hostname)}`,
      "2"
    )
  );
  lines.push("");

  return lines.join("\n");
}

export function getHelpText(): string {
  return [
    `${BRAND.name} CLI (Rubric v${BRAND.rubricVersion})`,
    `Passive 1-click readiness linter for web checkouts, digital wallets, and agentic commerce.`,
    ``,
    `Usage:`,
    `  npx ${BRAND.cliPackage} check <domain> [options]`,
    `  npx ${BRAND.cliPackage} prompt <domain>`,
    ``,
    `Options:`,
    `  --json               Output full canonical ScanResult JSON`,
    `  --markdown, --md     Output GitHub PR comment Markdown table`,
    `  --min-score <N>      Exit 1 if combined score < N (0-100)`,
    `  --min-track-a <N>    Exit 1 if Track A (Checkout) score < N (0-100)`,
    `  --fail-on-apple-pay  Exit 1 if Apple Pay .well-known is not valid`,
    `  --strict-waf         Exit 1 if Edge WAF returns N/A (default: neutral pass)`,
    `  --no-color           Disable ANSI terminal colors`,
    `  -h, --help           Show this help message`,
    `  -v, --version        Show CLI version`,
    ``,
    `Examples:`,
    `  npx ${BRAND.cliPackage} check allbirds.com`,
    `  npx ${BRAND.cliPackage} check shopify.com --min-track-a 75 --markdown`,
    `  npx ${BRAND.cliPackage} prompt allbirds.com`,
  ].join("\n");
}
