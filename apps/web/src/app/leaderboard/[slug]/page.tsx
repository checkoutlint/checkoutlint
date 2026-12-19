import type { Metadata } from "next";
import Link from "next/link";
import { notFound } from "next/navigation";
import { BRAND } from "@checkoutlint/shared";
import { fetchLiveLeaderboardFromScanner } from "@/lib/cf-bridge";
import { CURATED_LEADERBOARD_ENTRIES } from "@/lib/curated-store";
import {
  getLeaderboardSegmentBySlug,
  LEADERBOARD_SEGMENTS,
} from "@/lib/leaderboard-segments";
import { FIX_GUIDES } from "@/lib/protocols-data";
import { LeaderboardTable } from "@/components/LeaderboardTable";
import { ArrowLeft, ArrowRight, Wrench } from "lucide-react";

export const dynamic = "force-dynamic";

export function generateStaticParams() {
  return LEADERBOARD_SEGMENTS.map((segment) => ({ slug: segment.slug }));
}

export async function generateMetadata({
  params,
}: {
  params: Promise<{ slug: string }>;
}): Promise<Metadata> {
  const { slug } = await params;
  const segment = getLeaderboardSegmentBySlug(slug);
  if (!segment) return { title: "Leaderboard Segment Not Found" };
  return {
    title: segment.title,
    description: segment.metaDescription,
    alternates: { canonical: `${BRAND.origin}/leaderboard/${segment.slug}` },
  };
}

export default async function LeaderboardSegmentPage({
  params,
}: {
  params: Promise<{ slug: string }>;
}) {
  const { slug } = await params;
  const segment = getLeaderboardSegmentBySlug(slug);
  if (!segment) notFound();

  const liveRows = await fetchLiveLeaderboardFromScanner(
    segment.kind === "platform"
      ? { platform: segment.filterValue, limit: 500 }
      : { category: segment.filterValue, limit: 500 }
  );

  const fallbackRows = CURATED_LEADERBOARD_ENTRIES.filter((entry) =>
    segment.kind === "platform"
      ? entry.platform === segment.filterValue
      : entry.categorySlug === segment.filterValue
  );

  const entries = liveRows && liveRows.length > 0 ? liveRows : fallbackRows;
  const evaluated = entries.filter((e) => !e.wafActive);
  const denom = evaluated.length || 1;
  const avgCombined =
    evaluated.length > 0
      ? Math.round(
          (evaluated.reduce((sum, e) => sum + (e.combinedScore ?? 0), 0) / evaluated.length) * 10
        ) / 10
      : 0;
  const applePayPct = Math.round(
    (evaluated.filter((e) => e.hasApplePay).length / denom) * 100
  );
  const ucpPct = Math.round(
    (evaluated.filter((e) => e.hasUcp || e.hasAcp).length / denom) * 100
  );
  const llmsTxtPct = Math.round(
    (evaluated.filter((e) => e.hasLlmsTxt).length / denom) * 100
  );

  const relatedFixes = segment.relatedFixSlugs
    .map((fixSlug) => FIX_GUIDES.find((f) => f.slug === fixSlug))
    .filter((f): f is NonNullable<typeof f> => Boolean(f));

  const siblingSegments = LEADERBOARD_SEGMENTS.filter((s) => s.slug !== segment.slug);

  const itemListJsonLd = {
    "@context": "https://schema.org",
    "@type": "Dataset",
    name: segment.title,
    description: segment.metaDescription,
    url: `${BRAND.origin}/leaderboard/${segment.slug}`,
    license: "https://creativecommons.org/licenses/by/4.0/",
    creator: {
      "@type": "Organization",
      name: BRAND.name,
      url: BRAND.origin,
    },
  };

  return (
    <div className="mx-auto max-w-6xl px-4 py-12 sm:px-6">
      <script
        type="application/ld+json"
        dangerouslySetInnerHTML={{ __html: JSON.stringify(itemListJsonLd) }}
      />

      <Link
        href="/leaderboard"
        className="inline-flex items-center gap-1.5 text-xs font-medium text-slate-400 hover:text-cyan-400"
      >
        <ArrowLeft className="h-3.5 w-3.5" />
        <span>All Curated Storefronts</span>
      </Link>

      <div className="mt-4 flex flex-col justify-between gap-4 border-b border-slate-800 pb-8 md:flex-row md:items-end">
        <div>
          <span className="font-mono text-xs uppercase tracking-wider text-cyan-400">
            Rubric v{BRAND.rubricVersion} ·{" "}
            {segment.kind === "platform" ? "Platform Cohort" : "Retail Vertical"}
          </span>
          <h1 className="mt-2 text-3xl font-bold tracking-tight text-slate-50">
            {segment.title}
          </h1>
          <p className="mt-2 max-w-2xl text-sm text-slate-400">{segment.intro}</p>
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
          <p className="font-mono text-xs text-slate-400">Evaluated Storefronts</p>
          <p className="mt-1.5 font-mono text-2xl font-bold text-slate-100 tabular-nums">
            {evaluated.length}
          </p>
          <p className="mt-1 text-[11px] text-slate-500">
            Avg Combined: {avgCombined > 0 ? `${avgCombined}/100` : "N/A"}
          </p>
        </div>
        <div className="rounded-xl border border-slate-800 bg-[#0F172A] p-4">
          <p className="font-mono text-xs text-slate-400">Apple Pay .well-known Valid</p>
          <p className="mt-1.5 font-mono text-2xl font-bold text-emerald-400 tabular-nums">
            {applePayPct}%
          </p>
          <p className="mt-1 text-[11px] text-slate-500">Direct HTTP 200 verified</p>
        </div>
        <div className="rounded-xl border border-slate-800 bg-[#0F172A] p-4">
          <p className="font-mono text-xs text-slate-400">UCP / ACP Adoption</p>
          <p className="mt-1.5 font-mono text-2xl font-bold text-amber-400 tabular-nums">
            {ucpPct}%
          </p>
          <p className="mt-1 text-[11px] text-slate-500">Agentic checkout manifests</p>
        </div>
        <div className="rounded-xl border border-slate-800 bg-[#0F172A] p-4">
          <p className="font-mono text-xs text-slate-400">/llms.txt Published</p>
          <p className="mt-1.5 font-mono text-2xl font-bold text-cyan-400 tabular-nums">
            {llmsTxtPct}%
          </p>
          <p className="mt-1 text-[11px] text-slate-500">Machine-readable AI index</p>
        </div>
      </div>

      <div className="mt-8">
        <LeaderboardTable
          entries={entries}
          hidePlatformTabs={segment.kind === "platform"}
        />
      </div>

      {relatedFixes.length > 0 && (
        <section className="mt-12 rounded-2xl border border-slate-800 bg-[#0F172A] p-6">
          <h2 className="font-mono text-xs uppercase tracking-wider text-cyan-400">
            Top Engineering Fixes for {segment.shortLabel} Storefronts
          </h2>
          <div className="mt-4 grid gap-4 md:grid-cols-3">
            {relatedFixes.map((fix) => (
              <Link
                key={fix.slug}
                href={`/fixes/${fix.slug}`}
                className="group rounded-xl border border-slate-800 bg-slate-950/70 p-4 transition hover:border-cyan-500/40"
              >
                <div className="flex items-center justify-between font-mono text-[11px]">
                  <span className="text-slate-400">{fix.track}</span>
                  <span className="text-emerald-400">+{fix.pointsRecoverable} pts</span>
                </div>
                <h3 className="mt-2 flex items-start gap-2 text-sm font-semibold text-slate-100 group-hover:text-cyan-300">
                  <Wrench className="mt-0.5 h-3.5 w-3.5 shrink-0 text-cyan-400" />
                  <span>{fix.title}</span>
                </h3>
                <span className="mt-3 inline-flex items-center gap-1 text-xs font-medium text-cyan-400">
                  Open guide <ArrowRight className="h-3 w-3" />
                </span>
              </Link>
            ))}
          </div>
        </section>
      )}

      <section className="mt-10 border-t border-slate-800 pt-8">
        <h2 className="font-mono text-xs uppercase tracking-wider text-slate-400">
          Explore Other Benchmarks
        </h2>
        <div className="mt-3 flex flex-wrap gap-2">
          {siblingSegments.map((seg) => (
            <Link
              key={seg.slug}
              href={`/leaderboard/${seg.slug}`}
              className="rounded-lg border border-slate-800 bg-[#0F172A] px-3 py-1.5 text-xs font-medium text-slate-300 transition hover:border-cyan-500/40 hover:text-cyan-300"
            >
              {seg.shortLabel}
            </Link>
          ))}
        </div>
      </section>
    </div>
  );
}
