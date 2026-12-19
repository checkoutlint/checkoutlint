import type { Metadata } from "next";
import Link from "next/link";
import { notFound } from "next/navigation";
import { BRAND } from "@checkoutlint/shared";
import { PROTOCOL_GUIDES } from "@/lib/protocols-data";
import { ArrowLeft, CheckCircle2, AlertTriangle } from "lucide-react";

export function generateStaticParams() {
  return PROTOCOL_GUIDES.map((p) => ({ slug: p.slug }));
}

export async function generateMetadata({
  params,
}: {
  params: Promise<{ slug: string }>;
}): Promise<Metadata> {
  const { slug } = await params;
  const guide = PROTOCOL_GUIDES.find((p) => p.slug === slug);
  if (!guide) return { title: "Protocol Not Found" };
  return {
    title: `${guide.name} — Spec & Validator Guide`,
    description: guide.summary,
  };
}

export default async function ProtocolDetailPage({
  params,
}: {
  params: Promise<{ slug: string }>;
}) {
  const { slug } = await params;
  const guide = PROTOCOL_GUIDES.find((p) => p.slug === slug);
  if (!guide) notFound();

  const techArticleJsonLd = {
    "@context": "https://schema.org",
    "@type": "TechArticle",
    headline: `${guide.name} — Technical Specification & Readiness Checks`,
    description: guide.summary,
    author: { "@type": "Organization", name: BRAND.name },
    url: `${BRAND.origin}/protocols/${guide.slug}`,
  };

  return (
    <div className="mx-auto max-w-4xl px-4 py-12 sm:px-6">
      <script
        type="application/ld+json"
        dangerouslySetInnerHTML={{ __html: JSON.stringify(techArticleJsonLd) }}
      />

      <Link
        href="/protocols"
        className="inline-flex items-center gap-1.5 text-xs font-medium text-slate-400 hover:text-cyan-400"
      >
        <ArrowLeft className="h-3.5 w-3.5" />
        <span>All Protocol Guides</span>
      </Link>

      <div className="mt-5 border-b border-slate-800 pb-6">
        <div className="flex flex-wrap items-center gap-2 font-mono text-xs">
          <span className="rounded-md border border-cyan-500/30 bg-cyan-500/10 px-2.5 py-0.5 text-cyan-300">
            {guide.track}
          </span>
          <span className="rounded-md border border-emerald-500/30 bg-emerald-500/10 px-2.5 py-0.5 text-emerald-300">
            Max {guide.maxPoints} pts
          </span>
          <span className="text-slate-400">{guide.endpointPath}</span>
        </div>
        <h1 className="mt-3 text-3xl font-bold tracking-tight text-slate-50">{guide.name}</h1>
        <p className="mt-3 text-base leading-relaxed text-slate-300">{guide.summary}</p>
      </div>

      <div className="mt-8 space-y-6">
        <section className="rounded-2xl border border-slate-800 bg-[#0F172A] p-6">
          <h2 className="text-base font-semibold text-slate-100">
            What {BRAND.name} Verifies Passively
          </h2>
          <ul className="mt-4 space-y-2.5 text-sm text-slate-300">
            {guide.whatWeCheck.map((item) => (
              <li key={item} className="flex items-start gap-2.5">
                <CheckCircle2 className="mt-0.5 h-4 w-4 shrink-0 text-emerald-400" />
                <span>{item}</span>
              </li>
            ))}
          </ul>
        </section>

        <section className="rounded-2xl border border-slate-800 bg-[#0F172A] p-6">
          <h2 className="text-base font-semibold text-slate-100">Common Configuration Pitfalls</h2>
          <ul className="mt-4 space-y-2.5 text-sm text-slate-300">
            {guide.commonPitfalls.map((item) => (
              <li key={item} className="flex items-start gap-2.5">
                <AlertTriangle className="mt-0.5 h-4 w-4 shrink-0 text-amber-400" />
                <span>{item}</span>
              </li>
            ))}
          </ul>
        </section>

        <section className="overflow-hidden rounded-2xl border border-slate-800 bg-[#070B14]">
          <div className="flex items-center justify-between border-b border-slate-800 px-5 py-3">
            <h2 className="font-mono text-xs font-semibold text-slate-200">
              {guide.exampleSnippetTitle}
            </h2>
            <span className="font-mono text-[11px] uppercase text-slate-500">
              {guide.exampleSnippetLang}
            </span>
          </div>
          <pre className="overflow-x-auto p-5 font-mono text-xs leading-relaxed text-slate-200">
            <code>{guide.exampleSnippet}</code>
          </pre>
        </section>

        <div className="flex flex-col items-start justify-between gap-4 rounded-2xl border border-cyan-500/30 bg-cyan-500/5 p-6 sm:flex-row sm:items-center">
          <div>
            <h3 className="text-sm font-semibold text-slate-100">
              Test your live domain against {guide.name}
            </h3>
            <p className="mt-1 text-xs text-slate-400">
              Reference: {guide.officialSpecLabel}. Passive inspection completes in ~3–6 seconds.
            </p>
          </div>
          <Link
            href="/"
            className="shrink-0 rounded-xl bg-cyan-500 px-4 py-2.5 text-xs font-semibold text-slate-950 hover:bg-cyan-400"
          >
            Run Live Readiness Test →
          </Link>
        </div>
      </div>
    </div>
  );
}
