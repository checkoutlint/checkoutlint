import type { Metadata } from "next";
import Link from "next/link";
import { notFound } from "next/navigation";
import { BRAND } from "@checkoutlint/shared";
import { FIX_GUIDES } from "@/lib/protocols-data";
import { ArrowLeft, ArrowRight, Terminal } from "lucide-react";

export function generateStaticParams() {
  return FIX_GUIDES.map((f) => ({ slug: f.slug }));
}

export async function generateMetadata({
  params,
}: {
  params: Promise<{ slug: string }>;
}): Promise<Metadata> {
  const { slug } = await params;
  const fix = FIX_GUIDES.find((f) => f.slug === slug);
  if (!fix) return { title: "Fix Guide Not Found" };
  return {
    title: fix.title,
    description: fix.summary,
    alternates: { canonical: `${BRAND.origin}/fixes/${fix.slug}` },
  };
}

export default async function FixDetailPage({
  params,
}: {
  params: Promise<{ slug: string }>;
}) {
  const { slug } = await params;
  const fix = FIX_GUIDES.find((f) => f.slug === slug);
  if (!fix) notFound();

  const relatedFixes = FIX_GUIDES.filter((f) => f.slug !== fix.slug && f.track === fix.track).slice(
    0,
    3
  );

  const techArticleJsonLd = {
    "@context": "https://schema.org",
    "@type": "TechArticle",
    headline: fix.title,
    description: fix.summary,
    url: `${BRAND.origin}/fixes/${fix.slug}`,
    proficiencyLevel: "Intermediate",
    author: { "@type": "Organization", name: BRAND.name, url: BRAND.origin },
    publisher: { "@type": "Organization", name: BRAND.name, url: BRAND.origin },
  };

  return (
    <div className="mx-auto max-w-4xl px-4 py-12 sm:px-6">
      <script
        type="application/ld+json"
        dangerouslySetInnerHTML={{ __html: JSON.stringify(techArticleJsonLd) }}
      />
      <Link
        href="/fixes"
        className="inline-flex items-center gap-1.5 text-xs font-medium text-slate-400 hover:text-cyan-400"
      >
        <ArrowLeft className="h-3.5 w-3.5" />
        <span>All Fix Guides ({FIX_GUIDES.length})</span>
      </Link>

      <div className="mt-5 border-b border-slate-800 pb-6">
        <div className="flex flex-wrap items-center gap-2 font-mono text-xs">
          <span className="rounded-md border border-cyan-500/30 bg-cyan-500/10 px-2.5 py-0.5 text-cyan-300">
            {fix.track}
          </span>
          <span className="rounded-md border border-emerald-500/30 bg-emerald-500/10 px-2.5 py-0.5 text-emerald-300">
            +{fix.pointsRecoverable} recoverable pts · ~{fix.estimatedMinutes} min
          </span>
        </div>
        <h1 className="mt-3 text-3xl font-bold tracking-tight text-slate-50">{fix.title}</h1>
        <p className="mt-3 text-base text-slate-300">{fix.summary}</p>
      </div>

      <div className="mt-8 space-y-6">
        <div className="rounded-xl border border-slate-800 bg-[#0F172A] p-5">
          <h2 className="text-xs font-semibold uppercase tracking-wider text-slate-400">
            Observed Symptom
          </h2>
          <p className="mt-2 text-sm text-slate-200">{fix.symptom}</p>
        </div>

        {fix.platforms.map((platform) => (
          <div
            key={platform.name}
            className="overflow-hidden rounded-2xl border border-slate-800 bg-[#070B14]"
          >
            <div className="border-b border-slate-800 px-5 py-3 font-mono text-xs font-semibold text-cyan-300">
              {platform.name}
            </div>
            <pre className="overflow-x-auto p-5 font-mono text-xs leading-relaxed text-slate-200">
              <code>{platform.code}</code>
            </pre>
          </div>
        ))}

        <div className="rounded-2xl border border-slate-800 bg-[#0F172A] p-5">
          <div className="flex items-center gap-2 font-mono text-xs font-semibold text-slate-300">
            <Terminal className="h-4 w-4 text-cyan-400" />
            <span>Verify with curl before re-scanning</span>
          </div>
          <pre className="mt-3 overflow-x-auto rounded-lg bg-slate-950 p-3 font-mono text-xs text-emerald-300">
            <code>{fix.verificationCommand}</code>
          </pre>
        </div>

        {relatedFixes.length > 0 && (
          <div className="rounded-2xl border border-slate-800 bg-[#0F172A]/80 p-5">
            <h2 className="font-mono text-xs uppercase tracking-wider text-slate-400">
              Related {fix.track} Remediation Guides
            </h2>
            <div className="mt-3 grid gap-3 sm:grid-cols-3">
              {relatedFixes.map((rel) => (
                <Link
                  key={rel.slug}
                  href={`/fixes/${rel.slug}`}
                  className="group rounded-xl border border-slate-800 bg-slate-950/60 p-3.5 transition hover:border-cyan-500/40"
                >
                  <p className="text-xs font-semibold text-slate-200 group-hover:text-cyan-300">
                    {rel.title}
                  </p>
                  <span className="mt-2 inline-flex items-center gap-1 font-mono text-[11px] text-emerald-400">
                    +{rel.pointsRecoverable} pts <ArrowRight className="h-3 w-3" />
                  </span>
                </Link>
              ))}
            </div>
          </div>
        )}
      </div>
    </div>
  );
}
