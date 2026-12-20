import type { Metadata } from "next";
import Link from "next/link";
import { BRAND, RUBRIC_V2026_4 } from "@checkoutlint/shared";

export const metadata: Metadata = {
  title: `Open Scoring Methodology (Rubric v${BRAND.rubricVersion})`,
  description: `Transparent dual-track scoring weights, grade cutoffs, passive endpoint list, and Edge WAF neutrality rules for ${BRAND.name} Rubric v${BRAND.rubricVersion}.`,
};

export default function MethodologyPage() {
  const trackATotal = RUBRIC_V2026_4.trackA.reduce((sum, r) => sum + r.maxPoints, 0);
  const trackBTotal = RUBRIC_V2026_4.trackB.reduce((sum, r) => sum + r.maxPoints, 0);

  return (
    <div className="mx-auto max-w-4xl px-4 py-12 sm:px-6">
      <div className="border-b border-slate-800 pb-6">
        <span className="font-mono text-xs uppercase tracking-wider text-cyan-400">
          Open Standard · Rubric v{RUBRIC_V2026_4.version}
        </span>
        <h1 className="mt-2 text-3xl font-bold tracking-tight text-slate-50">
          Scoring Methodology &amp; Neutrality Charter
        </h1>
        <p className="mt-3 text-sm leading-relaxed text-slate-300">
          Every grade produced by {BRAND.name} is deterministic, reproducible with standard{" "}
          <code className="font-mono text-slate-200">curl</code> requests, and grounded solely in
          publicly reachable HTTP and DNS observations at a logged UTC timestamp. Both this page and
          the live scanner derive directly from the shared{" "}
          <code className="font-mono text-slate-200">RUBRIC_V2026_4</code> schema.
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
            Track A — Live Checkout &amp; Digital Wallet Hygiene (65% Weight · {trackATotal} pts)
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
                {RUBRIC_V2026_4.trackA.map((row) => (
                  <tr key={row.id}>
                    <td className="py-2.5 pr-4 font-mono text-[11px] text-cyan-300">{row.id}</td>
                    <td className="py-2.5 pr-4 font-medium text-slate-100">{row.title}</td>
                    <td className="py-2.5 pr-4 text-right font-mono tabular-nums">{row.maxPoints}</td>
                    <td className="py-2.5 text-slate-400">{row.scope}</td>
                  </tr>
                ))}
                <tr className="bg-slate-950/50 font-mono font-semibold text-slate-100">
                  <td className="py-2.5 pr-4" colSpan={2}>
                    Track A Total (65% of Combined Score)
                  </td>
                  <td className="py-2.5 pr-4 text-right tabular-nums text-cyan-300">{trackATotal}</td>
                  <td className="py-2.5 text-slate-400">6 checks</td>
                </tr>
              </tbody>
            </table>
          </div>
        </section>

        <section className="rounded-2xl border border-slate-800 bg-[#0F172A] p-6">
          <h2 className="text-lg font-semibold text-slate-100">
            Track B — Agentic Commerce &amp; AI Crawler Governance (35% Weight · {trackBTotal} pts)
          </h2>
          <p className="mt-1.5 text-xs text-slate-400">
            Split evenly between Pillar 2 — Cross-Protocol Agentic Commerce (50 Track B pts / 17.5%
            overall) and Pillar 3 — AI Bot Reachability, /llms.txt &amp; Content Governance (50 Track
            B pts / 17.5% overall).
          </p>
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
                {RUBRIC_V2026_4.trackB.map((row) => (
                  <tr key={row.id}>
                    <td className="py-2.5 pr-4 font-mono text-[11px] text-emerald-300">{row.id}</td>
                    <td className="py-2.5 pr-4 font-medium text-slate-100">{row.title}</td>
                    <td className="py-2.5 pr-4 text-right font-mono tabular-nums">{row.maxPoints}</td>
                    <td className="py-2.5 text-slate-400">{row.scope}</td>
                  </tr>
                ))}
                {RUBRIC_V2026_4.nonVerifiableTransparency.map((row) => (
                  <tr key={row.id} className="bg-indigo-500/5">
                    <td className="py-2.5 pr-4 font-mono text-[11px] text-indigo-300">{row.id}</td>
                    <td className="py-2.5 pr-4 font-medium text-slate-200">{row.title}</td>
                    <td className="py-2.5 pr-4 text-right font-mono tabular-nums text-indigo-300">0</td>
                    <td className="py-2.5 text-slate-400">{row.scope}</td>
                  </tr>
                ))}
                <tr className="bg-slate-950/50 font-mono font-semibold text-slate-100">
                  <td className="py-2.5 pr-4" colSpan={2}>
                    Track B Total (35% of Combined Score)
                  </td>
                  <td className="py-2.5 pr-4 text-right tabular-nums text-emerald-300">{trackBTotal}</td>
                  <td className="py-2.5 text-slate-400">9 scored checks + 1 transparency check</td>
                </tr>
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
