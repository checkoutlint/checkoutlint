"use client";

import { useState } from "react";
import Link from "next/link";
import type { LeaderboardEntry } from "@/lib/curated-store";
import { getGradePalette } from "./RadialGauge";
import { ArrowUpRight, CheckCircle2, Minus } from "lucide-react";

export function LeaderboardTable({ entries }: { entries: LeaderboardEntry[] }) {
  const [platformFilter, setPlatformFilter] = useState<string>("all");
  const [protocolFilter, setProtocolFilter] = useState<string>("all");

  const filtered = entries
    .filter((entry) => {
      if (platformFilter !== "all" && entry.platform !== platformFilter) return false;
      if (protocolFilter === "apple_pay" && !entry.hasApplePay) return false;
      if (protocolFilter === "ucp" && !entry.hasUcp) return false;
      if (protocolFilter === "llms_txt" && !entry.hasLlmsTxt) return false;
      return true;
    })
    .slice()
    .sort((a, b) => {
      if (a.wafActive !== b.wafActive) return a.wafActive ? 1 : -1;
      return (b.combinedScore ?? -1) - (a.combinedScore ?? -1);
    });

  return (
    <div className="space-y-4">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div className="flex flex-wrap items-center gap-2">
          {[
            { id: "all", label: "All Platforms" },
            { id: "shopify", label: "Shopify" },
            { id: "stripe_custom", label: "Stripe / Custom" },
          ].map((tab) => (
            <button
              key={tab.id}
              type="button"
              onClick={() => setPlatformFilter(tab.id)}
              className={`rounded-lg border px-3 py-1.5 text-xs font-medium transition ${
                platformFilter === tab.id
                  ? "border-cyan-500/50 bg-cyan-500/15 text-cyan-300"
                  : "border-slate-800 bg-[#0F172A] text-slate-400 hover:text-slate-200"
              }`}
            >
              {tab.label}
            </button>
          ))}
        </div>

        <div className="flex flex-wrap items-center gap-2">
          {[
            { id: "all", label: "All Protocols" },
            { id: "apple_pay", label: "Apple Pay Valid" },
            { id: "ucp", label: "Google UCP Live" },
            { id: "llms_txt", label: "llms.txt Live" },
          ].map((tab) => (
            <button
              key={tab.id}
              type="button"
              onClick={() => setProtocolFilter(tab.id)}
              className={`rounded-lg border px-3 py-1.5 font-mono text-xs transition ${
                protocolFilter === tab.id
                  ? "border-emerald-500/50 bg-emerald-500/15 text-emerald-300"
                  : "border-slate-800 bg-[#0F172A] text-slate-400 hover:text-slate-200"
              }`}
            >
              {tab.label}
            </button>
          ))}
        </div>
      </div>

      <div className="overflow-hidden rounded-2xl border border-slate-800 bg-[#0F172A]">
        <div className="overflow-x-auto">
          <table className="w-full text-left text-xs">
            <thead className="border-b border-slate-800 bg-slate-950/70 font-mono text-[11px] uppercase text-slate-400">
              <tr>
                <th className="px-4 py-3.5">Domain</th>
                <th className="px-4 py-3.5">Platform</th>
                <th className="px-4 py-3.5">Combined</th>
                <th className="px-4 py-3.5">Track A (Checkout)</th>
                <th className="px-4 py-3.5">Track B (Agentic)</th>
                <th className="px-4 py-3.5 text-center">Apple Pay</th>
                <th className="px-4 py-3.5 text-center">UCP</th>
                <th className="px-4 py-3.5 text-center">llms.txt</th>
                <th className="px-4 py-3.5 text-right">Audit</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-800/70 tabular-nums">
              {filtered.map((row) => {
                const palette = getGradePalette(row.combinedGrade);
                return (
                  <tr key={row.domain} className="transition hover:bg-slate-900/60">
                    <td className="px-4 py-3.5">
                      <Link
                        href={`/report/${encodeURIComponent(row.domain)}`}
                        className="font-mono font-semibold text-slate-100 hover:text-cyan-400"
                      >
                        {row.domain}
                      </Link>
                      <div className="mt-0.5 text-[11px] text-slate-500">{row.category}</div>
                    </td>
                    <td className="px-4 py-3.5 font-mono capitalize text-slate-300">
                      {row.platform.replace("_", " ")}
                    </td>
                    <td className="px-4 py-3.5">
                      <span
                        className={`inline-flex items-center gap-1.5 whitespace-nowrap rounded-md border px-2 py-0.5 font-mono font-bold ${palette.pill}`}
                      >
                        {row.wafActive
                          ? "N/A · Edge WAF"
                          : `${row.combinedGrade} · ${row.combinedScore}`}
                      </span>
                    </td>
                    <td className="px-4 py-3.5 font-mono text-slate-300">
                      {row.trackAScore !== null ? `${row.trackAGrade} (${row.trackAScore})` : "N/A"}
                    </td>
                    <td className="px-4 py-3.5 font-mono text-slate-300">
                      {row.trackBScore !== null ? `${row.trackBGrade} (${row.trackBScore})` : "N/A"}
                    </td>
                    <td className="px-4 py-3.5 text-center">
                      {row.hasApplePay ? (
                        <CheckCircle2 className="mx-auto h-4 w-4 text-emerald-400" />
                      ) : (
                        <Minus className="mx-auto h-4 w-4 text-slate-600" />
                      )}
                    </td>
                    <td className="px-4 py-3.5 text-center">
                      {row.hasUcp ? (
                        <CheckCircle2 className="mx-auto h-4 w-4 text-emerald-400" />
                      ) : (
                        <Minus className="mx-auto h-4 w-4 text-slate-600" />
                      )}
                    </td>
                    <td className="px-4 py-3.5 text-center">
                      {row.hasLlmsTxt ? (
                        <CheckCircle2 className="mx-auto h-4 w-4 text-emerald-400" />
                      ) : (
                        <Minus className="mx-auto h-4 w-4 text-slate-600" />
                      )}
                    </td>
                    <td className="px-4 py-3.5 text-right">
                      <Link
                        href={`/report/${encodeURIComponent(row.domain)}`}
                        className="inline-flex items-center gap-1 font-mono text-xs text-cyan-400 hover:text-cyan-300"
                      >
                        <span>Report</span>
                        <ArrowUpRight className="h-3.5 w-3.5" />
                      </Link>
                    </td>
                  </tr>
                );
              })}
            </tbody>
          </table>
        </div>
      </div>
    </div>
  );
}
