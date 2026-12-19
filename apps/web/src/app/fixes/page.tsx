import type { Metadata } from "next";
import Link from "next/link";
import { FIX_GUIDES } from "@/lib/protocols-data";
import { ArrowRight, Wrench } from "lucide-react";

export const metadata: Metadata = {
  title: "Checkout & Agentic Protocol Fix Guides",
  description:
    "Free copy-paste Cloudflare, Nginx, Vercel, and Next.js remediation snippets for Apple Pay .well-known, Checkout CSP, Google UCP, Stripe ACP, and AI crawler robots.txt.",
};

export default function FixesIndexPage() {
  return (
    <div className="mx-auto max-w-6xl px-4 py-12 sm:px-6">
      <div className="border-b border-slate-800 pb-8">
        <span className="font-mono text-xs uppercase tracking-wider text-cyan-400">
          100% Free Copy-Paste Fixes
        </span>
        <h1 className="mt-2 text-3xl font-bold tracking-tight text-slate-50">
          Storefront Checkout &amp; Protocol Remediation Guides
        </h1>
        <p className="mt-2 max-w-2xl text-sm text-slate-400">
          Production-safe edge and server configurations to resolve Apple Pay domain verification
          redirects, restrictive payment headers, missing UCP/ACP manifests, and AI shopping bot
          access rules.
        </p>
      </div>

      <div className="mt-8 grid gap-4 md:grid-cols-2">
        {FIX_GUIDES.map((fix) => (
          <Link
            key={fix.slug}
            href={`/fixes/${fix.slug}`}
            className="group rounded-2xl border border-slate-800 bg-[#0F172A] p-6 transition hover:border-cyan-500/50"
          >
            <div className="flex items-center justify-between gap-2 font-mono text-xs">
              <span className="rounded-md border border-slate-700 bg-slate-900 px-2.5 py-0.5 text-slate-300">
                {fix.track}
              </span>
              <span className="text-emerald-400 tabular-nums">
                +{fix.pointsRecoverable} pts · ~{fix.estimatedMinutes} min
              </span>
            </div>
            <h2 className="mt-4 flex items-center gap-2 text-lg font-semibold text-slate-100 group-hover:text-cyan-300">
              <Wrench className="h-4 w-4 text-cyan-400" />
              <span>{fix.title}</span>
            </h2>
            <p className="mt-2.5 text-sm leading-relaxed text-slate-400">{fix.summary}</p>
            <div className="mt-4 inline-flex items-center gap-1 text-xs font-semibold text-cyan-400">
              <span>View Platform Snippets</span>
              <ArrowRight className="h-3.5 w-3.5" />
            </div>
          </Link>
        ))}
      </div>
    </div>
  );
}
