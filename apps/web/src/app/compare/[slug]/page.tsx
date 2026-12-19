import type { Metadata } from "next";
import Link from "next/link";
import { notFound } from "next/navigation";
import { BRAND } from "@checkoutlint/shared";
import { COMPARISON_GUIDES } from "@/lib/comparisons-data";
import { ArrowLeft, ArrowRight, CheckCircle2 } from "lucide-react";

export function generateStaticParams() {
  return COMPARISON_GUIDES.map((g) => ({ slug: g.slug }));
}

export async function generateMetadata({
  params,
}: {
  params: Promise<{ slug: string }>;
}): Promise<Metadata> {
  const { slug } = await params;
  const guide = COMPARISON_GUIDES.find((g) => g.slug === slug);
  if (!guide) return { title: "Comparison Not Found" };
  return {
    title: guide.title,
    description: guide.description,
    alternates: {
      canonical: `${BRAND.origin}/compare/${guide.slug}`,
    },
  };
}

export default async function CompareDetailPage({
  params,
}: {
  params: Promise<{ slug: string }>;
}) {
  const { slug } = await params;
  const guide = COMPARISON_GUIDES.find((g) => g.slug === slug);
  if (!guide) notFound();

  const articleJsonLd = {
    "@context": "https://schema.org",
    "@type": "TechArticle",
    headline: guide.headline,
    description: guide.description,
    author: { "@type": "Organization", name: BRAND.name, url: BRAND.origin },
    url: `${BRAND.origin}/compare/${guide.slug}`,
  };

  return (
    <div className="mx-auto max-w-5xl px-4 py-12 sm:px-6">
      <script
        type="application/ld+json"
        dangerouslySetInnerHTML={{ __html: JSON.stringify(articleJsonLd) }}
      />

      <Link
        href="/compare"
        className="inline-flex items-center gap-1.5 text-xs font-medium text-slate-400 hover:text-cyan-400"
      >
        <ArrowLeft className="h-3.5 w-3.5" />
        <span>All Comparisons</span>
      </Link>

      <div className="mt-5 border-b border-slate-800 pb-6">
        <span className="font-mono text-xs uppercase tracking-wider text-cyan-400">
          {BRAND.name} Technical Comparison · Rubric v{BRAND.rubricVersion}
        </span>
        <h1 className="mt-2 text-3xl font-bold tracking-tight text-slate-50">{guide.headline}</h1>
        <p className="mt-3 text-base leading-relaxed text-slate-300">{guide.summary}</p>
      </div>

      {/* Side-by-Side Matrix */}
      <div className="mt-8 overflow-hidden rounded-2xl border border-slate-800 bg-[#0F172A]">
        <div className="overflow-x-auto">
          <table className="w-full text-left text-xs sm:text-sm">
            <thead className="border-b border-slate-800 bg-slate-950/70 font-mono text-xs text-slate-300">
              <tr>
                <th className="px-5 py-4">Dimension</th>
                <th className="px-5 py-4 text-cyan-300">{guide.leftName}</th>
                <th className="px-5 py-4 text-emerald-300">{guide.rightName}</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-800/70 text-slate-300">
              {guide.rows.map((row) => (
                <tr key={row.dimension} className="hover:bg-slate-900/40">
                  <td className="px-5 py-4 font-semibold text-slate-100">{row.dimension}</td>
                  <td className="px-5 py-4 leading-relaxed">{row.left}</td>
                  <td className="px-5 py-4 leading-relaxed">{row.right}</td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </div>

      {/* Engineering Takeaway */}
      <div className="mt-8 rounded-2xl border border-cyan-500/30 bg-cyan-500/5 p-6">
        <div className="flex items-center gap-2 text-sm font-semibold text-cyan-200">
          <CheckCircle2 className="h-4 w-4 text-cyan-400" />
          <span>Engineering Takeaway</span>
        </div>
        <p className="mt-2 text-sm leading-relaxed text-slate-300">{guide.engineeringTakeaway}</p>
      </div>

      {/* Related links + Live Scanner CTA */}
      <div className="mt-8 flex flex-col justify-between gap-4 rounded-2xl border border-slate-800 bg-[#0F172A] p-6 sm:flex-row sm:items-center">
        <div className="flex flex-wrap gap-2">
          {guide.relatedProtocols.map((rel) => (
            <Link
              key={rel.href}
              href={rel.href}
              className="rounded-lg border border-slate-700 bg-slate-900 px-3 py-1.5 text-xs font-medium text-slate-200 hover:border-cyan-500/60 hover:text-cyan-300"
            >
              {rel.label}
            </Link>
          ))}
        </div>
        <Link
          href="/"
          className="inline-flex shrink-0 items-center gap-1.5 rounded-xl bg-cyan-500 px-4 py-2.5 text-xs font-semibold text-slate-950 hover:bg-cyan-400"
        >
          <span>Run Live 1-Click Test</span>
          <ArrowRight className="h-3.5 w-3.5" />
        </Link>
      </div>
    </div>
  );
}
