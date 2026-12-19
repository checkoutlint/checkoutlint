import type { Metadata } from "next";
import Link from "next/link";
import { BRAND } from "@checkoutlint/shared";

export const metadata: Metadata = {
  title: `Open Scoring Methodology (Rubric v${BRAND.rubricVersion})`,
  description: `Transparent dual-track scoring weights, grade cutoffs, passive endpoint list, and Edge WAF neutrality rules for ${BRAND.name} Rubric v${BRAND.rubricVersion}.`,
};

const TRACK_A_ROWS = [
  { id: "P1_APPLE_PAY_DOMAIN", title: "Apple Pay Domain Association (.well-known)", points: 25, scope: "Direct HTTP 200, 0 redirects, hex-JSON validity, apex/www sibling parity" },
  { id: "P1_STRUCTURED_COMMERCE_SCHEMA", title: "Schema.org Commerce JSON-LD", points: 25, scope: "Organization, Product, Offer, price/currency, availability, ReturnPolicy, ShippingDetails" },
  { id: "P1_HTTPS_TLS_HSTS", title: "HTTPS Transport, Redirect & HSTS", points: 20, scope: "HTTPS reachability, HTTP -> HTTPS 301/308 redirect, HSTS max-age >= 1 year" },
  { id: "P1_CSP_PAYMENT_SAFETY", title: "Payment-Safe Content-Security-Policy", points: 10, scope: "Validates frame/script/connect compatibility with detected payment rails" },
  { id: "P1_PERMISSIONS_POLICY_PAYMENT", title: "Permissions-Policy Payment Directive", points: 10, scope: "Checks that Permissions-Policy does not block payment=()" },
  { id: "P1_STOREFRONT_SSR_HEALTH", title: "Storefront SSR Reachability & Content Ratio", points: 10, scope: "Verifies server-rendered storefront HTML is readable without headless JS" },
];

const TRACK_B_ROWS = [
  { id: "P2_GOOGLE_UCP_AP2", title: "Google UCP & AP2 Mandate (/.well-known/ucp)", points: 24, scope: "Date-versioned UCP manifest, HTTPS services, capabilities & AP2 extension" },
  { id: "P3_AI_SEARCH_CRAWLERS", title: "RFC 9309 Two-Bucket AI Search Crawlers", points: 22, scope: "Scores live AI search/shopping bots only (blocking model training bots = 0 penalty)" },
  { id: "P2_STRIPE_OPENAI_ACP", title: "OpenAI & Stripe ACP (/.well-known/acp.json)", points: 20, scope: "Valid ACP JSON schema, API version, REST/MCP transports" },
  { id: "P2_A2A_AGENT_CARD", title: "A2A v1.0 Agent Card (/.well-known/agent-card.json)", points: 10, scope: "Standard A2A v1.0 card with HTTPS endpoint and declared skills" },
  { id: "P3_LLMS_TXT", title: "AI Navigation (/llms.txt & /llms-full.txt)", points: 10, scope: "Valid Markdown H1 + summary + structured catalog/policy links" },
  { id: "P3_CONTENT_LICENSING_GOV", title: "Content-Signal, RSL 1.0 & W3C TDMRep", points: 8, scope: "Machine-readable AI content governance and consistency with robots.txt" },
  { id: "P2_MCP_WEBMCP_SIGNALS", title: "MCP Server Card & WebMCP Hints", points: 4, scope: "/.well-known/mcp/server-card.json or declarative WebMCP markup" },
  { id: "P2_AGENT_AUTH_RFC9421_X402", title: "RFC 9421 Key Directory & x402 Signals", points: 2, scope: "HTTP Message Signatures directory or Payment-Required header presence" },
];

export default function MethodologyPage() {
  return (
    <div className="mx-auto max-w-4xl px-4 py-12 sm:px-6">
      <div className="border-b border-slate-800 pb-6">
        <span className="font-mono text-xs uppercase tracking-wider text-cyan-400">
          Open Standard · Rubric v{BRAND.rubricVersion}
        </span>
        <h1 className="mt-2 text-3xl font-bold tracking-tight text-slate-50">
          Scoring Methodology &amp; Neutrality Charter
        </h1>
        <p className="mt-3 text-sm leading-relaxed text-slate-300">
          Every grade produced by {BRAND.name} is deterministic, reproducible with standard{" "}
          <code className="font-mono text-slate-200">curl</code> requests, and grounded solely in
          publicly reachable HTTP and DNS observations at a logged UTC timestamp.
        </p>
      </div>

      <div className="mt-8 space-y-8">
        <section className="rounded-2xl border border-slate-800 bg-[#0F172A] p-6">
          <h2 className="text-lg font-semibold text-slate-100">Dual-Track Formula</h2>
          <p className="mt-2 text-sm leading-relaxed text-slate-300">
            Because emerging 2026 agentic commerce standards are still rolling out globally, we
            separate immediate checkout hygiene from emerging agent protocols:
          </p>
          <div className="mt-4 rounded-xl border border-slate-800 bg-slate-950 p-4 font-mono text-xs text-cyan-300">
            Combined Score = round(0.65 × Track A + 0.35 × Track B)
          </div>
          <p className="mt-3 text-xs text-slate-400">
            Grade Cutoffs: A+ (95–100), A (90–94), A- (85–89), B+ (80–84), B (75–79), B- (70–74),
            C+ (65–69), C (60–64), C- (55–59), D+ (50–54), D (40–49), F (&lt; 40).
          </p>
        </section>

        <section className="rounded-2xl border border-slate-800 bg-[#0F172A] p-6">
          <h2 className="text-lg font-semibold text-slate-100">
            Track A — Live Checkout &amp; Digital Wallet Hygiene (65% Weight · 100 pts)
          </h2>
          <div className="mt-4 overflow-x-auto">
            <table className="w-full text-left text-xs">
              <thead className="border-b border-slate-800 font-mono text-slate-400">
                <tr>
                  <th className="py-2.5 pr-4">Check ID</th>
                  <th className="py-2.5 pr-4">Signal</th>
                  <th className="py-2.5 pr-4 text-right">Max Pts</th>
                  <th className="py-2.5">Verification Scope</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-800/70 text-slate-300">
                {TRACK_A_ROWS.map((row) => (
                  <tr key={row.id}>
                    <td className="py-2.5 pr-4 font-mono text-[11px] text-cyan-300">{row.id}</td>
                    <td className="py-2.5 pr-4 font-medium text-slate-100">{row.title}</td>
                    <td className="py-2.5 pr-4 text-right font-mono tabular-nums">{row.points}</td>
                    <td className="py-2.5 text-slate-400">{row.scope}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </section>

        <section className="rounded-2xl border border-slate-800 bg-[#0F172A] p-6">
          <h2 className="text-lg font-semibold text-slate-100">
            Track B — Agentic Commerce &amp; AI Crawler Governance (35% Weight · 100 pts)
          </h2>
          <div className="mt-4 overflow-x-auto">
            <table className="w-full text-left text-xs">
              <thead className="border-b border-slate-800 font-mono text-slate-400">
                <tr>
                  <th className="py-2.5 pr-4">Check ID</th>
                  <th className="py-2.5 pr-4">Signal</th>
                  <th className="py-2.5 pr-4 text-right">Max Pts</th>
                  <th className="py-2.5">Verification Scope</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-800/70 text-slate-300">
                {TRACK_B_ROWS.map((row) => (
                  <tr key={row.id}>
                    <td className="py-2.5 pr-4 font-mono text-[11px] text-emerald-300">{row.id}</td>
                    <td className="py-2.5 pr-4 font-medium text-slate-100">{row.title}</td>
                    <td className="py-2.5 pr-4 text-right font-mono tabular-nums">{row.points}</td>
                    <td className="py-2.5 text-slate-400">{row.scope}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </section>

        <section className="rounded-2xl border border-indigo-500/30 bg-indigo-500/5 p-6">
          <h2 className="text-lg font-semibold text-indigo-200">
            Scope Boundaries &amp; Edge WAF Neutrality
          </h2>
          <ul className="mt-3 space-y-2 text-sm text-slate-300">
            <li>
              • <strong>Edge WAF Neutrality (N/A, never F):</strong> If a storefront&apos;s edge
              security layer returns HTTP 403/429/503 or a bot challenge to our honest{" "}
              <code className="font-mono">{BRAND.botName}</code> client, scanning halts immediately
              with zero bypass attempts and renders <code className="font-mono">N/A</code>.
            </li>
            <li>
              • <strong>Two-Bucket AI Bot Fairness:</strong> Storefronts that opt out of AI model
              training (<code className="font-mono">GPTBot</code>,{" "}
              <code className="font-mono">ClaudeBot</code>,{" "}
              <code className="font-mono">Google-Extended</code>) incur <strong>0 pts penalty</strong>.
            </li>
            <li>
              • <strong>Non-Passively Verifiable Protocols:</strong> Visa Trusted Agent Protocol
              (TAP), Mastercard Agent Pay, and runtime WebMCP JS require active signed transactions
              or headless execution and are transparently marked{" "}
              <em>Not Passively Verifiable (0 pts deducted)</em>.
            </li>
            <li>
              • <strong>Zero Pay-to-Play:</strong> We never sell score boosts, badge overrides,
              or paid report removals. Technical corrections and{" "}
              <Link href="/opt-out" className="text-cyan-400 underline">
                domain opt-outs
              </Link>{" "}
              are always free.
            </li>
          </ul>
        </section>
      </div>
    </div>
  );
}
