import type { Metadata } from "next";
import Link from "next/link";
import { BRAND } from "@checkoutlint/shared";
import { fetchLiveLeaderboardFromScanner, fetchLiveStatsFromScanner } from "@/lib/cf-bridge";
import { CURATED_LEADERBOARD_ENTRIES } from "@/lib/curated-store";
import { ArrowRight, FileJson, FileSpreadsheet, ShieldCheck } from "lucide-react";

export const dynamic = "force-dynamic";

export const metadata: Metadata = {
  title: "State of Web Checkout & Agentic Commerce (2027 Open Dataset)",
  description: `Independent CC-BY-4.0 benchmark measuring real-world adoption of Apple Pay .well-known, Checkout CSP, Google UCP/AP2, Stripe ACP, A2A v1.0, RSL 1.0, and AI shopping crawlers under ${BRAND.name} Rubric v${BRAND.rubricVersion}.`,
};

export default async function StateOfAgenticCommercePage() {
  const liveStats = await fetchLiveStatsFromScanner();
  let stats: {
    curatedTotal: number;
    evaluatedCount: number;
    wafActiveCount: number;
    applePayPct: number;
    aiSearchPct: number;
    ucpOrAcpPct: number;
  };
  if (liveStats) {
    stats = {
      curatedTotal: liveStats.curatedTotal,
      evaluatedCount: liveStats.evaluatedCount,
      wafActiveCount: liveStats.wafActiveCount,
      applePayPct: liveStats.applePayPct,
      aiSearchPct: liveStats.aiSearchPct,
      ucpOrAcpPct: liveStats.ucpOrAcpPct ?? Math.min(100, liveStats.ucpPct + liveStats.acpPct),
    };
  } else {
    const liveRows = await fetchLiveLeaderboardFromScanner();
    const entries = liveRows && liveRows.length >= 5 ? liveRows : CURATED_LEADERBOARD_ENTRIES;
    const evaluated = entries.filter((e) => !e.wafActive);
    const total = evaluated.length || 1;
    stats = {
      curatedTotal: entries.length,
      evaluatedCount: evaluated.length,
      wafActiveCount: entries.filter((e) => e.wafActive).length,
      applePayPct: Math.round((evaluated.filter((e) => e.hasApplePay).length / total) * 100),
      aiSearchPct: Math.round((evaluated.filter((e) => e.allowsAiSearchBots).length / total) * 100),
      ucpOrAcpPct: Math.round((evaluated.filter((e) => e.hasUcp || e.hasAcp).length / total) * 100),
    };
  }

  const datasetJsonLd = {
    "@context": "https://schema.org",
    "@type": "Dataset",
    name: `${BRAND.name} State of Web Checkout & Agentic Commerce Benchmark Dataset`,
    description:
      "Open passive protocol telemetry measuring Apple Pay .well-known, HTTPS/HSTS, Checkout CSP, Schema.org, Google UCP, Stripe ACP, A2A v1.0, llms.txt, and RFC 9309 AI shopping crawler readiness across curated commercial storefronts.",
    url: `${BRAND.origin}/reports/state-of-agentic-commerce-2027`,
    license: "https://creativecommons.org/licenses/by/4.0/",
    creator: {
      "@type": "Organization",
      name: BRAND.name,
      url: BRAND.origin,
    },
    distribution: [
      {
        "@type": "DataDownload",
        encodingFormat: "application/json",
        contentUrl: `${BRAND.origin}/api/v1/dataset?format=json`,
      },
      {
        "@type": "DataDownload",
        encodingFormat: "text/csv",
        contentUrl: `${BRAND.origin}/api/v1/dataset?format=csv`,
      },
    ],
  };

  return (
    <div className="mx-auto max-w-4xl px-4 py-12 sm:px-6">
      <script
        type="application/ld+json"
        dangerouslySetInnerHTML={{ __html: JSON.stringify(datasetJsonLd) }}
      />

      <div className="border-b border-slate-800 pb-8">
        <span className="font-mono text-xs uppercase tracking-wider text-cyan-400">
          Open Research Dataset · CC-BY-4.0 · Rubric v{BRAND.rubricVersion}
        </span>
        <h1 className="mt-2 text-3xl font-bold tracking-tight text-slate-50 sm:text-4xl">
          State of Web Checkout &amp; Agentic Commerce (Edition 1)
        </h1>
        <p className="mt-3 text-base leading-relaxed text-slate-300">
          An open, vendor-neutral telemetry benchmark quantifying how global storefronts perform
          across live digital wallet verification (Track A) and emerging agentic commerce
          standards (Track B).
        </p>

        <div className="mt-6 flex flex-wrap gap-3">
          <a
            href="/api/v1/dataset?format=csv"
            className="inline-flex items-center gap-2 rounded-xl bg-cyan-500 px-4 py-2.5 text-xs font-semibold text-slate-950 transition hover:bg-cyan-400"
          >
            <FileSpreadsheet className="h-4 w-4" />
            <span>Download Open CSV (CC-BY-4.0)</span>
          </a>
          <a
            href="/api/v1/dataset?format=json"
            className="inline-flex items-center gap-2 rounded-xl border border-slate-700 bg-slate-900 px-4 py-2.5 text-xs font-semibold text-slate-200 transition hover:border-cyan-500/60 hover:text-cyan-300"
          >
            <FileJson className="h-4 w-4" />
            <span>Download Raw JSON</span>
          </a>
          <Link
            href="/leaderboard"
            className="inline-flex items-center gap-2 rounded-xl border border-slate-800 px-4 py-2.5 text-xs font-medium text-slate-300 hover:border-slate-700 hover:text-white"
          >
            <span>Browse Live Index</span>
            <ArrowRight className="h-4 w-4" />
          </Link>
        </div>
      </div>

      {/* Key Empirical Findings */}
      <div className="mt-8 grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
        <div className="rounded-xl border border-slate-800 bg-[#0F172A] p-4">
          <p className="font-mono text-xs text-slate-400">Apple Pay .well-known Valid</p>
          <p className="mt-2 font-mono text-2xl font-bold text-emerald-400 tabular-nums">
            {stats.applePayPct}%
          </p>
          <p className="mt-1 text-[11px] text-slate-500">Zero-redirect HTTP 200 payload</p>
        </div>
        <div className="rounded-xl border border-slate-800 bg-[#0F172A] p-4">
          <p className="font-mono text-xs text-slate-400">Google UCP / Stripe ACP</p>
          <p className="mt-2 font-mono text-2xl font-bold text-amber-400 tabular-nums">
            {stats.ucpOrAcpPct}%
          </p>
          <p className="mt-1 text-[11px] text-slate-500">Machine-readable checkout manifests</p>
        </div>
        <div className="rounded-xl border border-slate-800 bg-[#0F172A] p-4">
          <p className="font-mono text-xs text-slate-400">AI Search Crawlers Open</p>
          <p className="mt-2 font-mono text-2xl font-bold text-cyan-400 tabular-nums">
            {stats.aiSearchPct}%
          </p>
          <p className="mt-1 text-[11px] text-slate-500">Permits live product retrieval</p>
        </div>
        <div className="rounded-xl border border-slate-800 bg-[#0F172A] p-4">
          <p className="font-mono text-xs text-slate-400">Edge WAF Neutral (N/A)</p>
          <p className="mt-2 font-mono text-2xl font-bold text-indigo-300 tabular-nums">
            {stats.wafActiveCount} / {stats.curatedTotal}
          </p>
          <p className="mt-1 text-[11px] text-slate-500">Excluded from numeric averages</p>
        </div>
      </div>

      <div className="mt-10 space-y-6 text-sm leading-relaxed text-slate-300">
        <section className="rounded-2xl border border-slate-800 bg-[#0F172A] p-6">
          <h2 className="text-lg font-semibold text-slate-100">
            1. The Apex vs. www Apple Pay Sibling Parity Gap
          </h2>
          <p className="mt-2">
            Even among mature commerce platforms, apex-to-www redirect rules frequently intercept{" "}
            <code className="font-mono text-xs text-slate-200">
              /.well-known/apple-developer-merchantid-domain-association
            </code>{" "}
            with HTTP 301/302 responses or serve valid files on only one sibling hostname. Because
            Apple&apos;s domain verification requires direct HTTP 200 with zero redirects, sibling
            mismatches create silent conversion friction for mobile Safari shoppers.
          </p>
        </section>

        <section className="rounded-2xl border border-slate-800 bg-[#0F172A] p-6">
          <h2 className="text-lg font-semibold text-slate-100">
            2. The Agentic WAF Paradox (Why Neutrality Matters)
          </h2>
          <p className="mt-2">
            Enterprise retail origins increasingly deploy strict edge bot mitigation. While this
            protects infrastructure against scraping, unauthenticated AI shopping crawlers and
            discovery probes often receive HTTP 403/503 challenges unless verified-bot or RFC 9421
            Web Bot Auth skip rules are configured. {BRAND.name} strictly assigns{" "}
            <code className="font-mono text-xs text-indigo-300">N/A — Edge WAF Active</code>{" "}
            rather than penalizing WAF-protected retailers with a misleading F grade.
          </p>
        </section>

        <section className="rounded-2xl border border-slate-800 bg-[#0F172A] p-6">
          <h2 className="text-lg font-semibold text-slate-100">
            3. Early UCP &amp; /llms.txt Momentum
          </h2>
          <p className="mt-2">
            Curated cohort snapshots show Shopify-hosted storefronts leading early rollout of{" "}
            <code className="font-mono text-xs text-slate-200">/.well-known/ucp</code>{" "}
            (date-versioned <code className="font-mono text-xs text-slate-200">2026-08-25</code>{" "}
            manifests), while developer-first infrastructure companies lead{" "}
            <code className="font-mono text-xs text-slate-200">/llms.txt</code> and{" "}
            <code className="font-mono text-xs text-slate-200">/llms-full.txt</code> adoption.
          </p>
        </section>

        <section className="rounded-2xl border border-cyan-500/25 bg-cyan-500/5 p-6">
          <div className="flex items-center gap-2 text-sm font-semibold text-cyan-200">
            <ShieldCheck className="h-4 w-4 text-cyan-400" />
            <span>Citation &amp; Neutrality License (CC-BY-4.0)</span>
          </div>
          <p className="mt-2 text-xs text-slate-300">
            Journalists, DevRel teams, and researchers may cite and redistribute this dataset freely
            under CC-BY-4.0 with attribution to <strong>{BRAND.name}</strong> ({BRAND.origin}).
            Cohort size in live Cloudflare D1 snapshot: {stats.curatedTotal} curated domains (
            {stats.evaluatedCount} evaluated · {stats.wafActiveCount} Edge WAF N/A). For Top-10,000
            / Top-100,000 longitudinal Parquet exports, contact{" "}
            <a
              href={`mailto:${BRAND.emails.partners}`}
              className="font-mono text-cyan-300 hover:underline"
            >
              {BRAND.emails.partners}
            </a>
            .
          </p>
        </section>
      </div>
    </div>
  );
}
