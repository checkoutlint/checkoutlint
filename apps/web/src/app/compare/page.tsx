import type { Metadata } from "next";
import Link from "next/link";
import { COMPARISON_GUIDES } from "@/lib/comparisons-data";
import { ArrowRight, GitCompare } from "lucide-react";

export const metadata: Metadata = {
  title: "Protocol & Platform Benchmark Comparisons",
  description:
    "Side-by-side technical comparisons of Google UCP vs Stripe ACP, Shopify vs WooCommerce checkout readiness, RSL 1.0 vs W3C TDMRep, and Apple Pay vs Google Pay web requirements.",
};

export default function CompareIndexPage() {
  return (
    <div className="mx-auto max-w-6xl px-4 py-12 sm:px-6">
      <div className="border-b border-slate-800 pb-8">
        <span className="font-mono text-xs uppercase tracking-wider text-cyan-400">
          Vendor-Neutral Technical Benchmarks
        </span>
        <h1 className="mt-2 text-3xl font-bold tracking-tight text-slate-50">
          Commerce Protocol &amp; Platform Comparisons
        </h1>
        <p className="mt-2 max-w-2xl text-sm text-slate-400">
          Objective, spec-grounded comparisons across agentic commerce protocols, storefront
          platforms, digital wallet headers, and AI content licensing standards.
        </p>
      </div>

      <div className="mt-8 grid gap-4 md:grid-cols-2">
        {COMPARISON_GUIDES.map((guide) => (
          <Link
            key={guide.slug}
            href={`/compare/${guide.slug}`}
            className="group rounded-2xl border border-slate-800 bg-[#0F172A] p-6 transition hover:border-cyan-500/50"
          >
            <div className="flex items-center gap-2 font-mono text-xs text-cyan-400">
              <GitCompare className="h-3.5 w-3.5" />
              <span>Technical Comparison</span>
            </div>
            <h2 className="mt-3 text-lg font-semibold text-slate-100 group-hover:text-cyan-300">
              {guide.headline}
            </h2>
            <p className="mt-2 text-sm leading-relaxed text-slate-400">{guide.summary}</p>
            <div className="mt-4 inline-flex items-center gap-1 text-xs font-semibold text-cyan-400">
              <span>Read Side-by-Side Matrix</span>
              <ArrowRight className="h-3.5 w-3.5" />
            </div>
          </Link>
        ))}
      </div>
    </div>
  );
}
