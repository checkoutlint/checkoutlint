import type { Metadata } from "next";
import Link from "next/link";
import { BRAND } from "@checkoutlint/shared";
import { fetchLiveLeaderboardFromScanner, fetchLiveStatsFromScanner } from "@/lib/cf-bridge";
import { CURATED_LEADERBOARD_ENTRIES } from "@/lib/curated-store";
import { LEADERBOARD_SEGMENTS } from "@/lib/leaderboard-segments";
import { LeaderboardTable } from "@/components/LeaderboardTable";

export const dynamic = "force-dynamic";

export const metadata: Metadata = {
  title: "Public Checkout & Agentic Protocol Adoption Index",
  description: `Curated storefront benchmark leaderboard evaluated under ${BRAND.name} Dual-Track Rubric v${BRAND.rubricVersion}.`,
};

export default async function LeaderboardPage() {
  const [liveRows, liveStats] = await Promise.all([
    fetchLiveLeaderboardFromScanner(),
    fetchLiveStatsFromScanner(),
  ]);
  const entries = liveRows && liveRows.length >= 5 ? liveRows : CURATED_LEADERBOARD_ENTRIES;
  const evaluated = entries.filter((e) => !e.wafActive);
  const total = evaluated.length || 1;
  const stats = liveStats
    ? {
        curatedTotal: liveStats.curatedTotal,
        evaluatedCount: liveStats.evaluatedCount,
        wafActiveCount: liveStats.wafActiveCount,
        applePayPct: liveStats.applePayPct,
        aiSearchPct: liveStats.aiSearchPct,
        ucpOrAcpPct: liveStats.ucpOrAcpPct ?? Math.min(100, liveStats.ucpPct + liveStats.acpPct),
      }
    : {
        curatedTotal: entries.length,
        evaluatedCount: evaluated.length,
        wafActiveCount: entries.filter((e) => e.wafActive).length,
        applePayPct: Math.round((evaluated.filter((e) => e.hasApplePay).length / total) * 100),
        aiSearchPct: Math.round((evaluated.filter((e) => e.allowsAiSearchBots).length / total) * 100),
        ucpOrAcpPct: Math.round((evaluated.filter((e) => e.hasUcp || e.hasAcp).length / total) * 100),
      };

  return (
    <div className="mx-auto max-w-6xl px-4 py-12 sm:px-6">
      <div className="flex flex-col justify-between gap-4 border-b border-slate-800 pb-8 md:flex-row md:items-end">
        <div>
          <span className="font-mono text-xs uppercase tracking-wider text-cyan-400">
            Rubric v{BRAND.rubricVersion} · Curated Tier-1 Benchmark
          </span>
          <h1 className="mt-2 text-3xl font-bold tracking-tight text-slate-50">
            Public Checkout &amp; Agentic Protocol Adoption Index
          </h1>
          <p className="mt-2 max-w-2xl text-sm text-slate-400">
            Objective passive observations across curated commercial storefronts. Origins returning
            edge WAF challenges are transparently marked <code className="font-mono">N/A</code>{" "}
            and excluded from numeric adoption averages.
          </p>
        </div>
        <Link
          href="/"
          className="inline-flex shrink-0 items-center rounded-xl bg-cyan-500 px-4 py-2.5 text-xs font-semibold text-slate-950 transition hover:bg-cyan-400"
        >
          Scan Your Storefront →
        </Link>
      </div>

      <div className="mt-8 grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
        <div className="rounded-xl border border-slate-800 bg-[#0F172A] p-4">
          <p className="font-mono text-xs text-slate-400">Curated Index (Evaluated)</p>
          <p className="mt-1.5 font-mono text-2xl font-bold text-slate-100 tabular-nums">
            {stats.evaluatedCount}{" "}
            <span className="text-sm font-normal text-slate-500">/ {stats.curatedTotal}</span>
          </p>
          <p className="mt-1 text-[11px] text-slate-500">
            {stats.wafActiveCount} Edge WAF (N/A) excluded from table
          </p>
        </div>
        <div className="rounded-xl border border-slate-800 bg-[#0F172A] p-4">
          <p className="font-mono text-xs text-slate-400">Apple Pay .well-known Valid</p>
          <p className="mt-1.5 font-mono text-2xl font-bold text-emerald-400 tabular-nums">
            {stats.applePayPct}%
          </p>
          <p className="mt-1 text-[11px] text-slate-500">Direct HTTP 200 verified</p>
        </div>
        <div className="rounded-xl border border-slate-800 bg-[#0F172A] p-4">
          <p className="font-mono text-xs text-slate-400">UCP / ACP Adoption</p>
          <p className="mt-1.5 font-mono text-2xl font-bold text-amber-400 tabular-nums">
            {stats.ucpOrAcpPct}%
          </p>
          <p className="mt-1 text-[11px] text-slate-500">Early agentic commerce wave</p>
        </div>
        <div className="rounded-xl border border-slate-800 bg-[#0F172A] p-4">
          <p className="font-mono text-xs text-slate-400">AI Search Bots Allowed</p>
          <p className="mt-1.5 font-mono text-2xl font-bold text-cyan-400 tabular-nums">
            {stats.aiSearchPct}%
          </p>
          <p className="mt-1 text-[11px] text-slate-500">OAI-SearchBot &amp; Perplexity</p>
        </div>
      </div>

      <div className="mt-8 rounded-2xl border border-slate-800 bg-[#0F172A]/80 p-5">
        <div className="flex flex-col gap-4 lg:flex-row lg:items-start lg:justify-between">
          <div>
            <p className="font-mono text-[11px] uppercase tracking-wider text-cyan-400">
              By Commerce Platform
            </p>
            <div className="mt-2.5 flex flex-wrap gap-2">
              {LEADERBOARD_SEGMENTS.filter((s) => s.kind === "platform").map((seg) => (
                <Link
                  key={seg.slug}
                  href={`/leaderboard/${seg.slug}`}
                  className="rounded-lg border border-slate-800 bg-slate-950/70 px-3 py-1.5 text-xs font-medium text-slate-200 transition hover:border-cyan-500/50 hover:text-cyan-300"
                >
                  {seg.shortLabel}
                </Link>
              ))}
            </div>
          </div>
          <div>
            <p className="font-mono text-[11px] uppercase tracking-wider text-slate-400">
              By Retail Vertical
            </p>
            <div className="mt-2.5 flex flex-wrap gap-2">
              {LEADERBOARD_SEGMENTS.filter((s) => s.kind === "category").map((seg) => (
                <Link
                  key={seg.slug}
                  href={`/leaderboard/${seg.slug}`}
                  className="rounded-lg border border-slate-800 bg-slate-950/70 px-3 py-1.5 text-xs font-medium text-slate-300 transition hover:border-cyan-500/50 hover:text-cyan-300"
                >
                  {seg.shortLabel}
                </Link>
              ))}
            </div>
          </div>
        </div>
      </div>

      <div className="mt-8">
        <LeaderboardTable entries={entries} />
      </div>
    </div>
  );
}
