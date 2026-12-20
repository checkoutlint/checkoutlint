import type { Metadata } from "next";
import Link from "next/link";
import { BRAND } from "@checkoutlint/shared";
import { ExternalLink, GitBranch, Package, Terminal } from "lucide-react";

export const metadata: Metadata = {
  title: "REST API, CLI, GitHub Action & Read-Only MCP Server",
  description: `Automate web checkout, digital wallet, and agentic commerce protocol readiness checks via ${BRAND.name} HTTP API, open-source npm CLI, GitHub Action, and MCP server.`,
};

export default function ApiDocsPage() {
  return (
    <div className="mx-auto max-w-4xl px-4 py-12 sm:px-6">
      <div className="border-b border-slate-800 pb-6">
        <span className="font-mono text-xs uppercase tracking-wider text-cyan-400">
          Programmatic Readiness Automation
        </span>
        <h1 className="mt-2 text-3xl font-bold tracking-tight text-slate-50">
          REST API, CLI, GitHub Action &amp; MCP Docs
        </h1>
        <p className="mt-2 text-sm text-slate-400">
          Integrate {BRAND.name} Rubric v{BRAND.rubricVersion} checks into CI/CD pipelines,
          storefront release checks, or AI coding agents (Cursor, Claude Code, Gemini CLI).
        </p>

        {/* Direct Package & Source Links */}
        <div className="mt-5 flex flex-wrap gap-2.5">
          <a
            href={BRAND.githubUrl}
            target="_blank"
            rel="noopener noreferrer"
            className="inline-flex items-center gap-2 rounded-xl border border-slate-700 bg-slate-900 px-4 py-2 text-xs font-semibold text-slate-100 transition hover:border-cyan-500/50 hover:text-cyan-300"
          >
            <GitBranch className="h-3.5 w-3.5 text-cyan-400" />
            <span>GitHub: checkoutlint/checkoutlint (MIT)</span>
            <ExternalLink className="h-3 w-3 text-slate-400" />
          </a>
          <a
            href={BRAND.npmUrl}
            target="_blank"
            rel="noopener noreferrer"
            className="inline-flex items-center gap-2 rounded-xl border border-emerald-500/30 bg-emerald-500/10 px-4 py-2 text-xs font-semibold text-emerald-200 transition hover:bg-emerald-500/20"
          >
            <Package className="h-3.5 w-3.5 text-emerald-400" />
            <span>npm: checkoutlint (0 dependencies)</span>
            <ExternalLink className="h-3 w-3 text-emerald-300" />
          </a>
          <Link
            href="/methodology"
            className="inline-flex items-center gap-2 rounded-xl border border-slate-800 bg-[#0F172A] px-4 py-2 text-xs font-medium text-slate-300 transition hover:border-slate-700 hover:text-white"
          >
            <Terminal className="h-3.5 w-3.5 text-indigo-400" />
            <span>Rubric v{BRAND.rubricVersion} Weights</span>
          </Link>
        </div>
      </div>

      <div className="mt-8 space-y-6">
        <section className="rounded-2xl border border-slate-800 bg-[#0F172A] p-6">
          <h2 className="text-base font-semibold text-slate-100">
            1. Open-Source CLI (<code className="font-mono text-cyan-300">npx {BRAND.cliPackage}</code>) &amp; Exit Codes
          </h2>
          <p className="mt-1.5 text-xs text-slate-400">
            Run deterministic passive checks in local terminals or enforce Checkout &amp; Apple Pay
            thresholds inside CI/CD pull requests:
          </p>
          <pre className="mt-3 overflow-x-auto rounded-xl border border-slate-800 bg-slate-950 p-4 font-mono text-xs text-emerald-300">
            <code>{`# Instant terminal scorecard (zero install, zero dependencies)
npx ${BRAND.cliPackage} check spanx.com

# Enforce Track A >= 80 & Apple Pay .well-known in CI + Markdown PR table
npx ${BRAND.cliPackage} check yourstore.com --min-track-a 80 --fail-on-apple-pay --markdown

# Output copy-paste Cursor / Claude Code fix prompt directly to stdout
npx ${BRAND.cliPackage} prompt yourstore.com`}</code>
          </pre>

          <div className="mt-4 overflow-x-auto rounded-xl border border-slate-800 bg-slate-950/70">
            <table className="w-full text-left text-xs">
              <thead className="border-b border-slate-800 text-[11px] uppercase tracking-wider text-slate-400">
                <tr>
                  <th className="px-4 py-2.5">Exit Code</th>
                  <th className="px-4 py-2.5">Meaning</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-800/70 text-slate-300">
                <tr>
                  <td className="px-4 py-2 font-mono font-semibold text-emerald-400">0</td>
                  <td className="px-4 py-2">
                    Scan passed all configured CI thresholds (or target returned neutral Edge WAF{" "}
                    <code className="font-mono">N/A</code>).
                  </td>
                </tr>
                <tr>
                  <td className="px-4 py-2 font-mono font-semibold text-amber-400">1</td>
                  <td className="px-4 py-2">
                    Threshold gate not met (<code className="font-mono">--min-score</code>,{" "}
                    <code className="font-mono">--min-track-a</code>, or{" "}
                    <code className="font-mono">--fail-on-apple-pay</code>).
                  </td>
                </tr>
                <tr>
                  <td className="px-4 py-2 font-mono font-semibold text-rose-400">2</td>
                  <td className="px-4 py-2">
                    Invalid domain input, opted-out domain (<code className="font-mono">HTTP 410</code>),
                    or network/API transport error.
                  </td>
                </tr>
              </tbody>
            </table>
          </div>
        </section>

        <section className="rounded-2xl border border-slate-800 bg-[#0F172A] p-6">
          <h2 className="text-base font-semibold text-slate-100">
            2. Copy-Paste GitHub Actions Workflow
          </h2>
          <p className="mt-1.5 text-xs text-slate-400">
            Save as <code className="font-mono text-slate-200">.github/workflows/checkoutlint.yml</code>{" "}
            to guard production releases and run a daily passive readiness check:
          </p>
          <pre className="mt-3 overflow-x-auto rounded-xl border border-slate-800 bg-slate-950 p-4 font-mono text-xs text-slate-200">
            <code>{`name: CheckoutLint Readiness Gate
on:
  push:
    branches: [main]
  schedule:
    - cron: "0 6 * * *"

jobs:
  checkout-readiness:
    runs-on: ubuntu-latest
    steps:
      - name: Run CheckoutLint Passive Gate
        run: |
          npx --yes checkoutlint@latest check yourstore.com \\
            --min-track-a 80 \\
            --fail-on-apple-pay \\
            --markdown >> "$GITHUB_STEP_SUMMARY"`}</code>
          </pre>
        </section>

        <section className="rounded-2xl border border-slate-800 bg-[#0F172A] p-6">
          <h2 className="text-base font-semibold text-slate-100">
            3. Trigger a Passive Scan (REST / SSE)
          </h2>
          <p className="mt-1.5 text-xs text-slate-400">
            Pass <code className="font-mono text-slate-200">Accept: application/json</code> for a
            single JSON payload or{" "}
            <code className="font-mono text-slate-200">Accept: text/event-stream</code> for live
            per-probe progress events.
          </p>
          <pre className="mt-3 overflow-x-auto rounded-xl border border-slate-800 bg-slate-950 p-4 font-mono text-xs text-slate-200">
            <code>{`curl -X POST "${BRAND.origin}/api/v1/scan" \\
  -H "Content-Type: application/json" \\
  -H "Accept: application/json" \\
  -d '{"url":"spanx.com"}'`}</code>
          </pre>
        </section>

        <section className="rounded-2xl border border-slate-800 bg-[#0F172A] p-6">
          <h2 className="text-base font-semibold text-slate-100">
            4. Retrieve Cached Report &amp; JSON Response Schema
          </h2>
          <pre className="mt-3 overflow-x-auto rounded-xl border border-slate-800 bg-slate-950 p-4 font-mono text-xs text-slate-200">
            <code>{`curl "${BRAND.origin}/api/v1/report/spanx.com"`}</code>
          </pre>
          <p className="mt-4 text-xs text-slate-400">
            Example <code className="font-mono text-slate-200">200 OK</code> response envelope:
          </p>
          <pre className="mt-2 overflow-x-auto rounded-xl border border-slate-800 bg-slate-950 p-4 font-mono text-xs text-cyan-200">
            <code>{`{
  "cached": true,
  "result": {
    "scanId": "uuid-v4",
    "rubricVersion": "${BRAND.rubricVersion}",
    "scannedAt": "2026-12-20T12:00:00.000Z",
    "hostname": "spanx.com",
    "wafActive": false,
    "scores": {
      "combined": 85,
      "combinedGrade": "A-",
      "readinessTier": "agentic_ready",
      "readinessLabel": "Agentic Ready",
      "weights": { "trackA": 0.65, "trackB": 0.35 },
      "trackA": { "score": 94, "maxScore": 100, "grade": "A" },
      "trackB": { "score": 68, "maxScore": 100, "grade": "C+" },
      "guardrailTriggered": null
    },
    "signals": {
      "detectedPlatform": "shopify",
      "protocols": {
        "applePayDomainVerified": true,
        "ucpVersion": "2026-08-25",
        "acpVersion": null,
        "llmsTxtValid": true
      }
    },
    "checks": [
      {
        "id": "P1_APPLE_PAY_DOMAIN",
        "track": "track_a_checkout_hygiene",
        "status": "pass",
        "score": 25,
        "maxScore": 25,
        "evidence": "HTTP 200 · 10,824 B valid hex-JSON"
      }
    ],
    "topFixes": []
  }
}`}</code>
          </pre>
        </section>

        <section className="rounded-2xl border border-slate-800 bg-[#0F172A] p-6">
          <h2 className="text-base font-semibold text-slate-100">
            5. Read-Only MCP Server (AI Coding Agents)
          </h2>
          <p className="mt-1.5 text-xs text-slate-400">
            Discoverable at{" "}
            <a
              href="/.well-known/mcp/server-card.json"
              className="font-mono text-cyan-400 hover:underline"
            >
              /.well-known/mcp/server-card.json
            </a>
            . Exposes the read-only tool{" "}
            <code className="font-mono text-slate-200">check_store_readiness</code>.
          </p>
          <pre className="mt-3 overflow-x-auto rounded-xl border border-slate-800 bg-slate-950 p-4 font-mono text-xs text-slate-200">
            <code>{`{
  "mcpServers": {
    "checkoutlint": {
      "url": "${BRAND.origin}/api/v1/mcp"
    }
  }
}`}</code>
          </pre>
        </section>

        <section className="rounded-2xl border border-slate-800 bg-[#0F172A] p-6">
          <h2 className="text-base font-semibold text-slate-100">6. Rate Limits &amp; Acceptable Use</h2>
          <ul className="mt-3 space-y-1.5 text-xs text-slate-300">
            <li>• Public free scans: fair-use burst cap (6/min) &amp; hourly quota (30/hr per salted daily IP hash).</li>
            <li>• Forced re-scans: 1 per target hostname every 10 minutes globally.</li>
            <li>• Opted-out domains return <code className="font-mono">HTTP 410 Gone</code> across all API, badge, and MCP routes.</li>
            <li>• Need scheduled monitoring &amp; encrypted Slack/JSON regression alerts? Open a free workspace in <Link href="/login?mode=register" className="text-cyan-400 hover:underline">Pro Monitor</Link>.</li>
          </ul>
        </section>
      </div>
    </div>
  );
}
