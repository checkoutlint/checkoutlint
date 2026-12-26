"use client";

import { BRAND, formatTrackPointsBadge, LEGAL_COPY, type ScanResult } from "@checkoutlint/shared";

function esc(value: string | number | null | undefined): string {
  return String(value ?? "")
    .replaceAll("&", "&amp;")
    .replaceAll("<", "&lt;")
    .replaceAll(">", "&gt;")
    .replaceAll('"', "&quot;")
    .replaceAll("'", "&#39;");
}

function statusBadgeHtml(status: string): string {
  switch (status) {
    case "pass":
      return `<span class="badge pass">Observed Valid</span>`;
    case "warn":
      return `<span class="badge warn">Advisory</span>`;
    case "fail":
      return `<span class="badge fail">Gap Observed</span>`;
    case "not_passively_verifiable":
      return `<span class="badge neutral">Not Passively Verifiable</span>`;
    default:
      return `<span class="badge neutral">Informational</span>`;
  }
}

export interface WhiteLabelAuditOptions {
  whiteLabel?: boolean;
  preview?: boolean;
}

export function buildWhiteLabelAuditHtml(
  scan: ScanResult,
  agencyNameRaw?: string,
  options: WhiteLabelAuditOptions = {}
): string {
  const preparedBy = (agencyNameRaw ?? "").trim();
  const isTrueWhiteLabel = Boolean(options.whiteLabel && preparedBy);
  const isPreview = Boolean(options.preview);
  const brandTitle = isTrueWhiteLabel ? esc(preparedBy) : esc(BRAND.name);
  const subtitle = isTrueWhiteLabel
    ? `Web Checkout, Digital Wallet &amp; Agentic Commerce Readiness Audit · Rubric v${esc(scan.rubricVersion)}`
    : `Web Checkout, Digital Wallet &amp; Agentic Commerce Readiness Audit · ${esc(BRAND.name)} Rubric v${esc(scan.rubricVersion)}`;

  const combinedScore = scan.wafActive ? "N/A" : `${scan.scores.combined ?? "—"}/100`;
  const trackAScore = scan.wafActive ? "N/A" : `${scan.scores.trackA.score ?? "—"}/100`;
  const trackBScore = scan.wafActive ? "N/A" : `${scan.scores.trackB.score ?? "—"}/100`;

  const fixesRows =
    scan.topFixes.length > 0
      ? scan.topFixes
          .slice(0, 6)
          .map(
            (fix, idx) => `
        <tr>
          <td class="mono">${idx + 1}</td>
          <td><strong>${esc(fix.title)}</strong><div class="muted">${esc(fix.impactSummary)}</div></td>
          <td class="mono nowrap">${esc(formatTrackPointsBadge(fix.pointsRecoverable, fix.track))}</td>
          <td class="mono nowrap">~${esc(fix.estimatedMinutes)} min</td>
        </tr>`
          )
          .join("")
      : `<tr><td colspan="4" class="muted">No prioritized remediation gaps observed in this snapshot.</td></tr>`;

  const checksRows = scan.checks
    .map(
      (chk) => `
      <tr>
        <td>
          <strong>${esc(chk.title)}</strong>
          <div class="muted">${esc(chk.summary)}</div>
        </td>
        <td class="nowrap">${statusBadgeHtml(chk.status)}</td>
        <td class="mono nowrap">${chk.maxScore > 0 ? `${esc(chk.score)} / ${esc(chk.maxScore)}` : "0 pts"}</td>
      </tr>`
    )
    .join("");

  return `<!doctype html>
<html lang="en">
<head>
  <meta charset="utf-8" />
  <title>${esc(scan.hostname)} — Checkout &amp; Agentic Readiness Audit</title>
  <style>
    @page { size: A4; margin: 14mm; }
    * { box-sizing: border-box; }
    body {
      font-family: -apple-system, BlinkMacSystemFont, "Segoe UI", Roboto, sans-serif;
      color: #0f172a;
      background: #ffffff;
      margin: 0;
      padding: 24px;
      line-height: 1.45;
      font-size: 12px;
    }
    .toolbar {
      display: flex;
      justify-content: space-between;
      align-items: center;
      padding: 12px 16px;
      margin-bottom: 20px;
      border-radius: 10px;
      background: #0f172a;
      color: #f8fafc;
    }
    .toolbar button {
      background: #06b6d4;
      color: #090d16;
      border: 0;
      border-radius: 8px;
      padding: 8px 14px;
      font-weight: 700;
      font-size: 12px;
      cursor: pointer;
    }
    @media print {
      body { padding: 0; }
      .toolbar { display: none; }
    }
    .header {
      display: flex;
      justify-content: space-between;
      align-items: flex-start;
      border-bottom: 2px solid #0f172a;
      padding-bottom: 14px;
      margin-bottom: 18px;
    }
    .brand { font-size: 19px; font-weight: 800; letter-spacing: -0.02em; }
    .subtitle { color: #475569; font-size: 11px; margin-top: 3px; }
    .meta { text-align: right; font-size: 11px; color: #334155; }
    .mono { font-family: ui-monospace, SFMono-Regular, Consolas, monospace; }
    .nowrap { white-space: nowrap; }
    .muted { color: #64748b; font-size: 11px; margin-top: 2px; }
    .score-grid {
      display: grid;
      grid-template-columns: repeat(3, 1fr);
      gap: 12px;
      margin-bottom: 18px;
    }
    .card {
      border: 1px solid #cbd5e1;
      border-radius: 10px;
      padding: 14px;
      background: #f8fafc;
    }
    .card-label { font-size: 10px; font-weight: 700; text-transform: uppercase; letter-spacing: 0.06em; color: #475569; }
    .card-grade { font-size: 28px; font-weight: 800; margin-top: 6px; color: #0f172a; }
    .card-sub { font-size: 11px; color: #334155; margin-top: 2px; }
    .summary-strip {
      display: grid;
      grid-template-columns: repeat(4, 1fr);
      gap: 10px;
      margin-bottom: 18px;
    }
    .mini {
      border: 1px solid #e2e8f0;
      border-radius: 8px;
      padding: 8px 10px;
    }
    h2 {
      font-size: 13px;
      text-transform: uppercase;
      letter-spacing: 0.05em;
      border-bottom: 1px solid #cbd5e1;
      padding-bottom: 5px;
      margin: 20px 0 10px;
      color: #0f172a;
    }
    table {
      width: 100%;
      border-collapse: collapse;
      margin-bottom: 14px;
    }
    th, td {
      text-align: left;
      padding: 7px 8px;
      border-bottom: 1px solid #e2e8f0;
      vertical-align: top;
    }
    th {
      font-size: 10px;
      text-transform: uppercase;
      letter-spacing: 0.05em;
      color: #475569;
      background: #f8fafc;
    }
    .badge {
      display: inline-block;
      padding: 2px 7px;
      border-radius: 999px;
      font-size: 10px;
      font-weight: 700;
    }
    .badge.pass { background: #dcfce7; color: #166534; }
    .badge.warn { background: #fef3c7; color: #92400e; }
    .badge.fail { background: #fee2e2; color: #991b1b; }
    .badge.neutral { background: #e2e8f0; color: #334155; }
    .footer {
      margin-top: 20px;
      padding-top: 10px;
      border-top: 1px solid #cbd5e1;
      font-size: 10px;
      color: #64748b;
    }
  </style>
</head>
<body>
  <div class="toolbar">
    <span><strong>Client Executive Audit Report</strong> — ${esc(scan.hostname)} ${isTrueWhiteLabel ? `(White-Label: ${brandTitle})` : ""}</span>
    ${
      isPreview
        ? `<span style="font-size:11px;color:#cbd5e1;">Live Preview · Agency ($99/mo) unlocks PDF export</span>`
        : `<button type="button" onclick="window.print()">Print / Save as PDF</button>`
    }
  </div>

  <div class="header">
    <div>
      <div class="brand">${brandTitle}</div>
      <div class="subtitle">${subtitle}</div>
    </div>
    <div class="meta">
      <div><strong>Storefront:</strong> <span class="mono">${esc(scan.hostname)}</span></div>
      <div><strong>Platform:</strong> ${esc(scan.signals.detectedPlatform)} · <strong>Edge:</strong> ${esc(scan.signals.cdnOrWaf)}</div>
      <div><strong>Observed UTC:</strong> <span class="mono">${esc(scan.scannedAt)}</span></div>
    </div>
  </div>

  <div class="score-grid">
    <div class="card">
      <div class="card-label">Combined Readiness</div>
      <div class="card-grade">${esc(scan.scores.combinedGrade)} <span class="mono" style="font-size:15px;font-weight:600;color:#475569;">(${combinedScore})</span></div>
      <div class="card-sub">${esc(scan.scores.readinessLabel)}</div>
    </div>
    <div class="card">
      <div class="card-label">Track A · Checkout &amp; Wallets (65%)</div>
      <div class="card-grade">${esc(scan.scores.trackA.grade)} <span class="mono" style="font-size:15px;font-weight:600;color:#475569;">(${trackAScore})</span></div>
      <div class="card-sub">Apple Pay, HSTS, Payment CSP, Schema.org</div>
    </div>
    <div class="card">
      <div class="card-label">Track B · Agentic &amp; AI Bots (35%)</div>
      <div class="card-grade">${esc(scan.scores.trackB.grade)} <span class="mono" style="font-size:15px;font-weight:600;color:#475569;">(${trackBScore})</span></div>
      <div class="card-sub">Google UCP, Stripe ACP, A2A, /llms.txt, Crawlers</div>
    </div>
  </div>

  <div class="summary-strip">
    <div class="mini">
      <div class="card-label">Apple Pay .well-known</div>
      <div style="font-weight:700;margin-top:3px;">${scan.signals.protocols.applePayDomainVerified ? "Verified (HTTP 200)" : "Not Verified"}</div>
    </div>
    <div class="mini">
      <div class="card-label">Google UCP</div>
      <div style="font-weight:700;margin-top:3px;">${scan.signals.protocols.ucpVersion ? `Live (${esc(scan.signals.protocols.ucpVersion)})` : "Not Observed"}</div>
    </div>
    <div class="mini">
      <div class="card-label">Stripe / OpenAI ACP</div>
      <div style="font-weight:700;margin-top:3px;">${scan.signals.protocols.acpVersion ? `Live (${esc(scan.signals.protocols.acpVersion)})` : "Not Observed"}</div>
    </div>
    <div class="mini">
      <div class="card-label">/llms.txt Directory</div>
      <div style="font-weight:700;margin-top:3px;">${scan.signals.protocols.llmsTxtValid ? "Valid Markdown" : "Not Observed"}</div>
    </div>
  </div>

  <h2>Prioritized Engineering Action Plan</h2>
  <table>
    <thead>
      <tr>
        <th style="width:28px;">#</th>
        <th>Recommended Remediation</th>
        <th>Score Impact</th>
        <th>Effort</th>
      </tr>
    </thead>
    <tbody>${fixesRows}</tbody>
  </table>

  <h2>Detailed Passive Protocol Checks (${scan.checks.length})</h2>
  <table>
    <thead>
      <tr>
        <th>Protocol Signal &amp; Observed Summary</th>
        <th>Status</th>
        <th>Points</th>
      </tr>
    </thead>
    <tbody>${checksRows}</tbody>
  </table>

  <div class="footer">
    <strong>Methodology &amp; Neutrality Notice:</strong> ${esc(LEGAL_COPY.perReportDisclaimer)}${
      isTrueWhiteLabel
        ? ""
        : `\n    Live interactive report: <span class="mono">${esc(BRAND.origin)}/report/${esc(encodeURIComponent(scan.hostname))}</span>`
    }
  </div>
</body>
</html>`;
}

export function openWhiteLabelAuditReport(
  scan: ScanResult,
  agencyName?: string,
  options: WhiteLabelAuditOptions = {}
): boolean {
  const html = buildWhiteLabelAuditHtml(scan, agencyName, options);
  const popup = window.open("", "_blank", "noopener,noreferrer");
  if (!popup) return false;
  popup.document.open();
  popup.document.write(html);
  popup.document.close();
  return true;
}
