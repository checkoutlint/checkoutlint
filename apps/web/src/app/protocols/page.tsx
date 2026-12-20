import type { Metadata } from "next";
import Link from "next/link";
import { RUBRIC_V2026_4 } from "@checkoutlint/shared";
import { PROTOCOL_GUIDES } from "@/lib/protocols-data";
import { ArrowRight, FileCode2 } from "lucide-react";

export const metadata: Metadata = {
  title: "Protocol Reference Library",
  description:
    "Open technical reference for Apple Pay .well-known, Google UCP/AP2, Stripe ACP, A2A v1.0, MCP, llms.txt, RSL 1.0, and W3C TDMRep.",
};

export default function ProtocolsIndexPage() {
  const trackBGuideTotal = PROTOCOL_GUIDES.filter((p) => p.track.startsWith("Track B")).reduce(
    (sum, p) => sum + p.maxPoints,
    0
  );
  const trackBSpecTotal = RUBRIC_V2026_4.trackB.reduce((sum, c) => sum + c.maxPoints, 0);

  return (
    <div className="mx-auto max-w-6xl px-4 py-12 sm:px-6">
      <div className="flex flex-col justify-between gap-4 border-b border-slate-800 pb-8 md:flex-row md:items-end">
        <div>
          <span className="font-mono text-xs uppercase tracking-wider text-cyan-400">
            Open Technical Specifications · Rubric v{RUBRIC_V2026_4.version}
          </span>
          <h1 className="mt-2 text-3xl font-bold tracking-tight text-slate-50">
            Audited Checkout, Wallet &amp; Agentic Commerce Protocols
          </h1>
          <p className="mt-2 max-w-2xl text-sm text-slate-400">
            Exact endpoints, JSON schemas, RFC rules, and starter configuration files evaluated by
            CheckoutLint Rubric v{RUBRIC_V2026_4.version} (Track A = 100 pts · Track B ={" "}
            {trackBGuideTotal}/{trackBSpecTotal} pts).
          </p>
        </div>
        <Link
          href="/methodology"
          className="inline-flex shrink-0 items-center gap-1.5 rounded-xl border border-slate-700 bg-slate-900 px-4 py-2.5 text-xs font-semibold text-slate-200 transition hover:border-cyan-500/50 hover:text-cyan-300"
        >
          <span>Full Rubric Weight Table</span>
          <ArrowRight className="h-3.5 w-3.5" />
        </Link>
      </div>

      <div className="mt-8 grid gap-4 md:grid-cols-2">
        {PROTOCOL_GUIDES.map((proto) => (
          <Link
            key={proto.slug}
            href={`/protocols/${proto.slug}`}
            className="group rounded-2xl border border-slate-800 bg-[#0F172A] p-6 transition hover:border-cyan-500/50"
          >
            <div className="flex items-center justify-between gap-2">
              <span className="rounded-md border border-slate-700 bg-slate-900 px-2.5 py-0.5 font-mono text-[11px] text-slate-300">
                {proto.track}
              </span>
              <span className="font-mono text-xs text-emerald-400 tabular-nums">
                {proto.slug === "acp" ? "24 primary / +8 dual" : `Up to ${proto.maxPoints} pts`}
              </span>
            </div>
            <h2 className="mt-4 flex items-center gap-2 text-lg font-semibold text-slate-100 group-hover:text-cyan-300">
              <FileCode2 className="h-4 w-4 text-cyan-400" />
              <span>{proto.name}</span>
            </h2>
            <p className="mt-1 font-mono text-xs text-slate-500">{proto.endpointPath}</p>
            <p className="mt-3 text-sm leading-relaxed text-slate-400">{proto.summary}</p>
            <div className="mt-4 inline-flex items-center gap-1 text-xs font-semibold text-cyan-400">
              <span>Inspect Spec &amp; Example</span>
              <ArrowRight className="h-3.5 w-3.5" />
            </div>
          </Link>
        ))}
      </div>
    </div>
  );
}
