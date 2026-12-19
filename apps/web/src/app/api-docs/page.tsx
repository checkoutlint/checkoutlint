import type { Metadata } from "next";
import { BRAND } from "@checkoutlint/shared";

export const metadata: Metadata = {
  title: "REST API, CLI & Read-Only MCP Server",
  description: `Automate web checkout, digital wallet, and agentic commerce protocol readiness checks via ${BRAND.name} HTTP API, CLI, and MCP server.`,
};

export default function ApiDocsPage() {
  return (
    <div className="mx-auto max-w-4xl px-4 py-12 sm:px-6">
      <div className="border-b border-slate-800 pb-6">
        <span className="font-mono text-xs uppercase tracking-wider text-cyan-400">
          Programmatic Readiness Automation
        </span>
        <h1 className="mt-2 text-3xl font-bold tracking-tight text-slate-50">
          REST API, CLI &amp; MCP Server Docs
        </h1>
        <p className="mt-2 text-sm text-slate-400">
          Integrate {BRAND.name} Rubric v{BRAND.rubricVersion} checks into CI/CD pipelines,
          storefront release checks, or AI coding agents (Cursor, Claude Code, Gemini CLI).
        </p>
      </div>

      <div className="mt-8 space-y-6">
        <section className="rounded-2xl border border-slate-800 bg-[#0F172A] p-6">
          <h2 className="text-base font-semibold text-slate-100">
            1. Open-Source CLI (<code className="font-mono text-cyan-300">npx {BRAND.cliPackage}</code>) &amp; GitHub Action
          </h2>
          <p className="mt-1.5 text-xs text-slate-400">
            Run deterministic passive checks in local terminals or enforce Checkout &amp; Apple Pay
            thresholds inside CI/CD pull requests:
          </p>
          <pre className="mt-3 overflow-x-auto rounded-xl border border-slate-800 bg-slate-950 p-4 font-mono text-xs text-emerald-300">
            <code>{`# Instant 6-second terminal scorecard
npx ${BRAND.cliPackage} check allbirds.com

# Enforce Track A >= 80 & Apple Pay .well-known in CI + Markdown PR table
npx ${BRAND.cliPackage} check yourstore.com --min-track-a 80 --fail-on-apple-pay --markdown

# Output copy-paste Cursor / Claude Code fix prompt directly to stdout
npx ${BRAND.cliPackage} prompt yourstore.com`}</code>
          </pre>
        </section>

        <section className="rounded-2xl border border-slate-800 bg-[#0F172A] p-6">
          <h2 className="text-base font-semibold text-slate-100">2. Trigger a Passive Scan (REST / SSE)</h2>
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
  -d '{"url":"allbirds.com"}'`}</code>
          </pre>
        </section>

        <section className="rounded-2xl border border-slate-800 bg-[#0F172A] p-6">
          <h2 className="text-base font-semibold text-slate-100">3. Retrieve Cached Report</h2>
          <pre className="mt-3 overflow-x-auto rounded-xl border border-slate-800 bg-slate-950 p-4 font-mono text-xs text-slate-200">
            <code>{`curl "${BRAND.origin}/api/v1/report/allbirds.com"`}</code>
          </pre>
        </section>

        <section className="rounded-2xl border border-slate-800 bg-[#0F172A] p-6">
          <h2 className="text-base font-semibold text-slate-100">
            4. Read-Only MCP Server (AI Coding Agents)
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
          <h2 className="text-base font-semibold text-slate-100">5. Rate Limits &amp; Acceptable Use</h2>
          <ul className="mt-3 space-y-1.5 text-xs text-slate-300">
            <li>• Public free scans: fair-use burst cap (6/min) &amp; hourly quota (30/hr per salted daily IP hash).</li>
            <li>• Forced re-scans: 1 per target hostname every 10 minutes globally.</li>
            <li>• Opted-out domains return <code className="font-mono">HTTP 410 Gone</code> across all API, badge, and MCP routes.</li>
          </ul>
        </section>
      </div>
    </div>
  );
}
