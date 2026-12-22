import type { Metadata } from "next";
import Link from "next/link";
import { BRAND } from "@checkoutlint/shared";
import { fetchLiveLeaderboardFromScanner, fetchLiveStatsFromScanner } from "@/lib/cf-bridge";
import { CURATED_LEADERBOARD_ENTRIES } from "@/lib/curated-store";
import { ScannerHero } from "@/components/ScannerHero";
import { ArrowRight, Bell, Bot, CheckCircle2, CreditCard, HelpCircle, Scale, ShieldCheck, Terminal, Zap } from "lucide-react";

export const dynamic = "force-dynamic";

export const metadata: Metadata = {
  alternates: {
    canonical: `${BRAND.origin}/`,
  },
};

export default async function HomePage() {
  const liveStats = await fetchLiveStatsFromScanner();
  let stats: {
    applePayPct: number;
    aiSearchPct: number;
    ucpOrAcpPct: number;
    llmsTxtPct: number;
  };
  if (liveStats) {
    stats = {
      applePayPct: liveStats.applePayPct,
      aiSearchPct: liveStats.aiSearchPct,
      ucpOrAcpPct:
        liveStats.ucpOrAcpPct ?? Math.min(100, liveStats.ucpPct + liveStats.acpPct),
      llmsTxtPct: liveStats.llmsTxtPct,
    };
  } else {
    const liveRows = await fetchLiveLeaderboardFromScanner();
    const entries = liveRows && liveRows.length >= 5 ? liveRows : CURATED_LEADERBOARD_ENTRIES;
    const evaluated = entries.filter((e) => !e.wafActive);
    const total = evaluated.length || 1;
    stats = {
      applePayPct: Math.round((evaluated.filter((e) => e.hasApplePay).length / total) * 100),
      aiSearchPct: Math.round((evaluated.filter((e) => e.allowsAiSearchBots).length / total) * 100),
      ucpOrAcpPct: Math.round((evaluated.filter((e) => e.hasUcp || e.hasAcp).length / total) * 100),
      llmsTxtPct: Math.round((evaluated.filter((e) => e.hasLlmsTxt).length / total) * 100),
    };
  }

  const webAppJsonLd = {
    "@context": "https://schema.org",
    "@graph": [
      {
        "@type": "Organization",
        name: BRAND.name,
        legalName: BRAND.legalEntity.name,
        url: BRAND.origin,
      },
      {
        "@type": "WebSite",
        name: BRAND.name,
        url: BRAND.origin,
      },
      {
        "@type": "WebApplication",
        name: BRAND.name,
        url: BRAND.origin,
        applicationCategory: "DeveloperApplication",
        operatingSystem: "Any",
        offers: [
          {
            "@type": "Offer",
            name: "Free Public Scanner",
            price: "0",
            priceCurrency: "USD",
            availability: "https://schema.org/InStock",
          },
          {
            "@type": "Offer",
            name: "Pro Monitor",
            price: "29.00",
            priceCurrency: "USD",
            availability: "https://schema.org/InStock",
          },
        ],
        description: BRAND.tagline,
      },
    ],
  };

  return (
    <div className="relative overflow-hidden">
      <script
        type="application/ld+json"
        dangerouslySetInnerHTML={{ __html: JSON.stringify(webAppJsonLd) }}
      />

      {/* Hero Section */}
      <section className="bg-grid-obsidian relative border-b border-slate-800/70 px-4 py-16 sm:px-6 sm:py-24">
        <div className="pointer-events-none absolute inset-x-0 top-0 h-64 bg-gradient-to-b from-cyan-500/10 via-transparent to-transparent" />
        <div className="relative">
          <ScannerHero />
        </div>
      </section>

      {/* 3-Pillar Architecture Strip (Plain-text protocol names + Lucide icons — ZERO third-party logos!) */}
      <section className="mx-auto max-w-6xl px-4 py-14 sm:px-6">
        <div className="grid gap-4 md:grid-cols-3">
          <div className="flex flex-col rounded-2xl border border-slate-800 bg-[#0F172A] p-6">
            <div className="flex items-center justify-between">
              <span className="flex h-10 w-10 items-center justify-center rounded-xl border border-cyan-500/30 bg-cyan-500/10 text-cyan-400">
                <CreditCard className="h-5 w-5" />
              </span>
              <span className="font-mono text-xs text-cyan-400">Track A · 65%</span>
            </div>
            <h2 className="mt-4 text-base font-semibold text-slate-100">
              Live Checkout &amp; Digital Wallets
            </h2>
            <p className="mt-2 text-sm leading-relaxed text-slate-400">
              Validates Apple Pay <code className="font-mono text-xs text-slate-300">.well-known</code>{" "}
              (zero redirects, hex-JSON, apex/www parity), HTTPS/HSTS, payment-safe CSP,{" "}
              <code className="font-mono text-xs text-slate-300">Permissions-Policy: payment</code>,
              Schema.org Offer/ReturnPolicy, and SSR health.
            </p>
            <Link
              href="/protocols/apple-pay"
              className="mt-auto inline-flex items-center gap-1 pt-4 text-xs font-medium text-cyan-400 hover:text-cyan-300"
            >
              <span>Apple Pay &amp; Checkout Specs</span>
              <ArrowRight className="h-3.5 w-3.5" />
            </Link>
          </div>

          <div className="flex flex-col rounded-2xl border border-slate-800 bg-[#0F172A] p-6">
            <div className="flex items-center justify-between">
              <span className="flex h-10 w-10 items-center justify-center rounded-xl border border-emerald-500/30 bg-emerald-500/10 text-emerald-400">
                <Bot className="h-5 w-5" />
              </span>
              <span className="font-mono text-xs text-emerald-400">Track B · 17.5% (50/100)</span>
            </div>
            <h2 className="mt-4 text-base font-semibold text-slate-100">
              Cross-Protocol Agentic Commerce
            </h2>
            <p className="mt-2 text-sm leading-relaxed text-slate-400">
              Vendor-neutral validation across Google UCP &amp; AP2, OpenAI &amp; Stripe ACP, A2A
              v1.0 Agent Cards, MCP/WebMCP signals, and RFC 9421 directories—with honest{" "}
              <em>Not Passively Verifiable</em> transparency for Visa TAP &amp; Mastercard Agent Pay.
            </p>
            <Link
              href="/protocols/ucp"
              className="mt-auto inline-flex items-center gap-1 pt-4 text-xs font-medium text-emerald-400 hover:text-emerald-300"
            >
              <span>UCP, ACP &amp; A2A Specifications</span>
              <ArrowRight className="h-3.5 w-3.5" />
            </Link>
          </div>

          <div className="flex flex-col rounded-2xl border border-slate-800 bg-[#0F172A] p-6">
            <div className="flex items-center justify-between">
              <span className="flex h-10 w-10 items-center justify-center rounded-xl border border-indigo-500/30 bg-indigo-500/10 text-indigo-400">
                <Scale className="h-5 w-5" />
              </span>
              <span className="font-mono text-xs text-indigo-300">Track B · 17.5% (50/100)</span>
            </div>
            <h2 className="mt-4 text-base font-semibold text-slate-100">
              AI Shopping Bots &amp; Licensing
            </h2>
            <p className="mt-2 text-sm leading-relaxed text-slate-400">
              RFC 9309 Two-Bucket evaluation separates live AI shopping crawlers from model training
              bots (blocking training crawlers incurs <strong>0 pts penalty</strong>), plus{" "}
              <code className="font-mono text-xs text-slate-300">/llms.txt</code>, Cloudflare
              Content-Signal, RSL 1.0, and W3C TDMRep.
            </p>
            <Link
              href="/protocols/rsl"
              className="mt-auto inline-flex items-center gap-1 pt-4 text-xs font-medium text-indigo-300 hover:text-indigo-200"
            >
              <span>Crawler &amp; Licensing Matrix</span>
              <ArrowRight className="h-3.5 w-3.5" />
            </Link>
          </div>
        </div>
      </section>

      {/* Curated Benchmark Preview (Aggregate stats ONLY — zero unmoderated Recent Scans feed!) */}
      <section className="mx-auto max-w-6xl px-4 pb-10 sm:px-6">
        <div className="rounded-2xl border border-slate-800 bg-[#0F172A] p-6 sm:p-8">
          <div className="flex flex-col justify-between gap-4 sm:flex-row sm:items-end">
            <div>
              <span className="font-mono text-xs uppercase tracking-wider text-cyan-400">
                Curated Storefront Benchmark Snapshot
              </span>
              <h2 className="mt-1 text-xl font-bold text-slate-50">
                Public Checkout &amp; Agentic Protocol Adoption Index
              </h2>
              <p className="mt-1 text-sm text-slate-400">
                Aggregate live adoption rates across our curated Tier-1 benchmark cohort (excludes
                Edge WAF <code className="font-mono text-xs">N/A</code> origins from averages).
              </p>
            </div>
            <div className="flex flex-wrap gap-2">
              <Link
                href="/reports/state-of-agentic-commerce-2027"
                className="inline-flex shrink-0 items-center justify-center gap-1.5 rounded-xl border border-slate-700 bg-slate-900 px-4 py-2.5 text-xs font-semibold text-slate-200 transition hover:border-cyan-500/50 hover:text-cyan-300 sm:min-w-[196px]"
              >
                <span>Open Dataset (CSV/JSON)</span>
              </Link>
              <Link
                href="/leaderboard"
                className="inline-flex shrink-0 items-center justify-center gap-1.5 rounded-xl border border-cyan-500/40 bg-cyan-500/10 px-4 py-2.5 text-xs font-semibold text-cyan-300 transition hover:bg-cyan-500/20 sm:min-w-[196px]"
              >
                <span>Explore Full Index</span>
                <ArrowRight className="h-3.5 w-3.5" />
              </Link>
            </div>
          </div>

          <div className="mt-6 grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
            <div className="rounded-xl border border-slate-800 bg-[#080C17] p-4">
              <p className="font-mono text-xs text-slate-400">Apple Pay .well-known Valid</p>
              <p className="mt-2 font-mono text-2xl font-bold text-emerald-400 tabular-nums">
                {stats.applePayPct}%
              </p>
              <p className="mt-1 text-[11px] text-slate-500">Zero-redirect verified payload</p>
            </div>

            <div className="rounded-xl border border-slate-800 bg-[#080C17] p-4">
              <p className="font-mono text-xs text-slate-400">AI Search Bots Allowed</p>
              <p className="mt-2 font-mono text-2xl font-bold text-cyan-400 tabular-nums">
                {stats.aiSearchPct}%
              </p>
              <p className="mt-1 text-[11px] text-slate-500">OAI-SearchBot · Perplexity · Claude</p>
            </div>

            <div className="rounded-xl border border-slate-800 bg-[#080C17] p-4">
              <p className="font-mono text-xs text-slate-400">Google UCP / Stripe ACP Live</p>
              <p className="mt-2 font-mono text-2xl font-bold text-amber-400 tabular-nums">
                {stats.ucpOrAcpPct}%
              </p>
              <p className="mt-1 text-[11px] text-slate-500">Valid /.well-known/ucp or acp.json</p>
            </div>

            <div className="rounded-xl border border-slate-800 bg-[#080C17] p-4">
              <p className="font-mono text-xs text-slate-400">/llms.txt Structured Index</p>
              <p className="mt-2 font-mono text-2xl font-bold text-indigo-300 tabular-nums">
                {stats.llmsTxtPct}%
              </p>
              <p className="mt-1 text-[11px] text-slate-500">Valid Markdown discovery file</p>
            </div>
          </div>
        </div>
      </section>

      {/* Developer & Neutrality Promise Row */}
      <section className="mx-auto max-w-6xl px-4 pb-8 sm:px-6">
        <div className="grid gap-4 md:grid-cols-3">
          <div className="rounded-xl border border-slate-800/80 bg-[#0B1120] p-5">
            <Zap className="h-4 w-4 text-cyan-400" />
            <h3 className="mt-3 text-sm font-semibold text-slate-100">
              1-Click Cursor &amp; Claude Code Prompts
            </h3>
            <p className="mt-1.5 text-xs leading-relaxed text-slate-400">
              Every diagnostic gap includes platform-specific code snippets plus an instant AI
              coding agent prompt—100% free with zero paywall.
            </p>
          </div>
          <div className="rounded-xl border border-slate-800/80 bg-[#0B1120] p-5">
            <ShieldCheck className="h-4 w-4 text-emerald-400" />
            <h3 className="mt-3 text-sm font-semibold text-slate-100">
              Strict Neutrality &amp; Edge WAF Policy
            </h3>
            <p className="mt-1.5 text-xs leading-relaxed text-slate-400">
              Edge-WAF-protected storefronts receive neutral <code className="font-mono">N/A</code>{" "}
              (never <code className="font-mono">F</code>). We never bypass bot controls and never
              sell score adjustments.
            </p>
          </div>
          <div className="rounded-xl border border-slate-800/80 bg-[#0B1120] p-5">
            <Terminal className="h-4 w-4 text-indigo-400" />
            <h3 className="mt-3 text-sm font-semibold text-slate-100">
              Open Rubric, REST API, CLI &amp; MCP
            </h3>
            <p className="mt-1.5 text-xs leading-relaxed text-slate-400">
              Automate checkout readiness checks in CI pipelines, inspect raw JSON telemetry, or
              connect our read-only MCP server to your AI coding tools.
            </p>
          </div>
        </div>
      </section>

      {/* Continuous Checkout Monitoring Preview (Pro & Agency) */}
      <section className="mx-auto max-w-6xl px-4 pb-10 sm:px-6">
        <div className="rounded-2xl border border-slate-800 bg-[#0F172A] p-6 sm:p-8">
          <div className="flex flex-col justify-between gap-4 sm:flex-row sm:items-end">
            <div>
              <span className="inline-flex items-center gap-1.5 font-mono text-xs uppercase tracking-wider text-cyan-400">
                <Bell className="h-3.5 w-3.5" />
                Continuous Checkout Monitoring (Pro &amp; Agency)
              </span>
              <h2 className="mt-1 text-xl font-bold text-slate-50">
                Catch Silent Wallet &amp; Protocol Regressions Automatically
              </h2>
              <p className="mt-1 text-sm text-slate-400">
                Public 1-click scanning and copy-paste fixes stay free forever. Upgrade when you want
                scheduled checks, Slack/JSON webhook alerts, and client portfolio tracking.
              </p>
            </div>
            <div className="flex flex-wrap gap-2">
              <Link
                href="/login?mode=register"
                className="inline-flex shrink-0 items-center justify-center gap-1.5 rounded-xl bg-cyan-500 px-4 py-2.5 text-xs font-semibold text-slate-950 transition hover:bg-cyan-400 sm:min-w-[232px]"
              >
                <span>Open Free Monitor Workspace</span>
                <ArrowRight className="h-3.5 w-3.5" />
              </Link>
              <Link
                href="/pricing"
                className="inline-flex shrink-0 items-center justify-center gap-1.5 rounded-xl border border-slate-700 bg-slate-900 px-4 py-2.5 text-xs font-semibold text-slate-200 transition hover:border-cyan-500/50 hover:text-cyan-300 sm:min-w-[232px]"
              >
                <span>Compare All Plans</span>
              </Link>
            </div>
          </div>

          <div className="mt-6 grid gap-4 md:grid-cols-3">
            <div className="rounded-xl border border-slate-800 bg-[#080C17] p-5">
              <div className="flex items-baseline justify-between">
                <h3 className="text-sm font-semibold text-slate-100">Free Forever</h3>
                <span className="font-mono text-lg font-bold text-slate-50">$0</span>
              </div>
              <p className="mt-1.5 text-xs text-slate-400">
                1-click scanner, all fixes, MIT CLI/MCP, plus 1 manual sandbox domain.
              </p>
              <ul className="mt-3 space-y-1.5 text-xs text-slate-300">
                <li className="flex items-center gap-1.5">
                  <CheckCircle2 className="h-3.5 w-3.5 text-emerald-400" />
                  Zero cookies on public scans
                </li>
                <li className="flex items-center gap-1.5">
                  <CheckCircle2 className="h-3.5 w-3.5 text-emerald-400" />
                  Instant Cursor / Claude Code prompts
                </li>
              </ul>
            </div>

            <div className="rounded-xl border border-cyan-500/40 bg-cyan-500/5 p-5">
              <div className="flex items-baseline justify-between">
                <h3 className="text-sm font-semibold text-cyan-200">Pro Monitor</h3>
                <span className="font-mono text-lg font-bold text-slate-50">$29<span className="text-xs font-normal text-slate-400">/mo</span></span>
              </div>
              <p className="mt-1.5 text-xs text-slate-300">
                Automated 6h/daily out-of-band watchdog for up to 10 storefronts.
              </p>
              <ul className="mt-3 space-y-1.5 text-xs text-slate-200">
                <li className="flex items-center gap-1.5">
                  <CheckCircle2 className="h-3.5 w-3.5 text-cyan-400" />
                  Encrypted Slack &amp; JSON alert webhooks
                </li>
                <li className="flex items-center gap-1.5">
                  <CheckCircle2 className="h-3.5 w-3.5 text-cyan-400" />
                  Apple Pay, CSP, UCP &amp; robots.txt diff alerts
                </li>
              </ul>
            </div>

            <div className="rounded-xl border border-slate-800 bg-[#080C17] p-5">
              <div className="flex items-baseline justify-between">
                <h3 className="text-sm font-semibold text-slate-100">Agency</h3>
                <span className="font-mono text-lg font-bold text-slate-50">$99<span className="text-xs font-normal text-slate-400">/mo</span></span>
              </div>
              <p className="mt-1.5 text-xs text-slate-400">
                6-hour watchdog across 50 client storefronts with true White-Label PDFs.
              </p>
              <ul className="mt-3 space-y-1.5 text-xs text-slate-300">
                <li className="flex items-center gap-1.5">
                  <CheckCircle2 className="h-3.5 w-3.5 text-emerald-400" />
                  50 client domains · 6h automated cadence
                </li>
                <li className="flex items-center gap-1.5">
                  <CheckCircle2 className="h-3.5 w-3.5 text-emerald-400" />
                  Unbranded Agency PDF audits &amp; priority support
                </li>
              </ul>
            </div>
          </div>
        </div>
      </section>

      {/* Concise Engineering FAQ */}
      <section className="mx-auto max-w-6xl px-4 pb-10 sm:px-6">
        <div className="rounded-2xl border border-slate-800/80 bg-[#0B1120] p-6 sm:p-8">
          <div className="flex items-center gap-2 text-sm font-semibold text-slate-100">
            <HelpCircle className="h-4 w-4 text-cyan-400" />
            <h2>Frequently Asked Questions</h2>
          </div>
          <div className="mt-5 grid gap-5 md:grid-cols-2">
            <div>
              <h3 className="text-xs font-semibold text-slate-100">
                Does {BRAND.name} touch checkout carts, forms, or payment credentials?
              </h3>
              <p className="mt-1.5 text-xs leading-relaxed text-slate-400">
                No. Every check performs at most 12 passive, read-only HTTP GET/HEAD requests against
                publicly accessible endpoints (<code className="font-mono">robots.txt</code>,{" "}
                <code className="font-mono">/.well-known/*</code>, <code className="font-mono">/llms.txt</code>,
                and homepage headers). Zero forms are submitted and zero test orders are initiated.
              </p>
            </div>
            <div>
              <h3 className="text-xs font-semibold text-slate-100">
                Why do some domains show N/A — Edge WAF Active instead of a letter grade?
              </h3>
              <p className="mt-1.5 text-xs leading-relaxed text-slate-400">
                When an upstream WAF or CDN returns a bot challenge or rate limit (HTTP 403/429/503),
                our scanner halts immediately with zero evasion retries and marks the report neutral{" "}
                <code className="font-mono">N/A</code>—never a failing <code className="font-mono">F</code>.
              </p>
            </div>
            <div>
              <h3 className="text-xs font-semibold text-slate-100">
                Are merchants penalized for blocking AI model training bots like GPTBot?
              </h3>
              <p className="mt-1.5 text-xs leading-relaxed text-slate-400">
                Never. Our RFC 9309 Two-Bucket model scores live AI shopping &amp; search crawlers
                separately from training bots. Blocking <code className="font-mono">GPTBot</code>,{" "}
                <code className="font-mono">ClaudeBot</code>, or <code className="font-mono">CCBot</code>{" "}
                incurs exactly <strong>0 pts deduction</strong>.
              </p>
            </div>
            <div>
              <h3 className="text-xs font-semibold text-slate-100">
                How can a domain owner opt out or request an immediate re-scan?
              </h3>
              <p className="mt-1.5 text-xs leading-relaxed text-slate-400">
                Any domain owner can trigger a free re-scan from their report page or permanently
                exclude their hostname (HTTP 410 Gone) via our free self-service{" "}
                <Link href="/opt-out" className="text-cyan-400 hover:underline">
                  Opt-Out Portal
                </Link>{" "}
                or <Link href="/support" className="text-cyan-400 hover:underline">Support</Link>.
              </p>
            </div>
          </div>
        </div>
      </section>
    </div>
  );
}
