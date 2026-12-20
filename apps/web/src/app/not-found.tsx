import Link from "next/link";
import { BRAND } from "@checkoutlint/shared";
import { ArrowLeft, Search, ShieldCheck } from "lucide-react";

export default function NotFound() {
  return (
    <div className="mx-auto flex max-w-2xl flex-col items-center justify-center px-4 py-24 text-center sm:px-6">
      <div className="flex h-14 w-14 items-center justify-center rounded-2xl border border-cyan-500/30 bg-cyan-500/10 text-cyan-400">
        <ShieldCheck className="h-7 w-7" />
      </div>
      <span className="mt-5 font-mono text-xs uppercase tracking-widest text-cyan-400">
        HTTP 404 · Page Not Found
      </span>
      <h1 className="mt-2 text-3xl font-bold tracking-tight text-slate-50">
        We couldn&apos;t find that {BRAND.name} route
      </h1>
      <p className="mt-3 max-w-md text-sm leading-relaxed text-slate-400">
        The report, protocol guide, or dashboard URL you requested does not exist. Start a fresh
        1-click storefront readiness scan or browse our curated global index.
      </p>
      <div className="mt-8 flex flex-wrap items-center justify-center gap-3">
        <Link
          href="/"
          className="inline-flex items-center gap-2 rounded-xl bg-cyan-500 px-5 py-2.5 text-sm font-semibold text-slate-950 transition hover:bg-cyan-400"
        >
          <ArrowLeft className="h-4 w-4" />
          <span>Back to {BRAND.name} Scanner</span>
        </Link>
        <Link
          href="/leaderboard"
          className="inline-flex items-center gap-2 rounded-xl border border-slate-700 bg-slate-900 px-5 py-2.5 text-sm font-medium text-slate-200 transition hover:border-cyan-500/50 hover:text-cyan-300"
        >
          <Search className="h-4 w-4" />
          <span>Browse Live Index</span>
        </Link>
      </div>
    </div>
  );
}
