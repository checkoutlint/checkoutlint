"use client";

import { useState } from "react";
import Link from "next/link";
import type { LeaderboardEntry } from "@/lib/curated-store";
import { getGradePalette } from "./RadialGauge";
import { ArrowUpRight, CheckCircle2, Minus, Search } from "lucide-react";

export function LeaderboardTable({
  entries,
  hidePlatformTabs = false,
}: {
  entries: LeaderboardEntry[];
  hidePlatformTabs?: boolean;
}) {
  const PAGE_SIZE = 50;
  const [platformFilter, setPlatformFilter] = useState<string>("all");
  const [protocolFilter, setProtocolFilter] = useState<string>("all");
  const [searchQuery, setSearchQuery] = useState<string>("");
  const [page, setPage] = useState<number>(1);
  const [showAll, setShowAll] = useState<boolean>(false);

  const query = searchQuery.trim().toLowerCase();

  const filtered = entries
    .filter((entry) => {
      if (!hidePlatformTabs && platformFilter !== "all" && entry.platform !== platformFilter) {
        return false;
      }
      if (protocolFilter === "apple_pay" && !entry.hasApplePay) return false;
      if (protocolFilter === "ucp" && !entry.hasUcp) return false;
      if (protocolFilter === "llms_txt" && !entry.hasLlmsTxt) return false;
      if (
        query &&
        !entry.domain.toLowerCase().includes(query) &&
        !entry.category.toLowerCase().includes(query) &&
        !entry.platform.toLowerCase().includes(query)
      ) {
        return false;
      }
      return true;
    })
    .slice()
    .sort((a, b) => {
      if (a.wafActive !== b.wafActive) return a.wafActive ? 1 : -1;
      return (b.combinedScore ?? -1) - (a.combinedScore ?? -1);
    });

  const totalPages = Math.max(1, Math.ceil(filtered.length / PAGE_SIZE));
  const safePage = Math.min(page, totalPages);
  const visibleRows = showAll
    ? filtered
    : filtered.slice((safePage - 1) * PAGE_SIZE, safePage * PAGE_SIZE);

  return (
    <div className="space-y-4">
      <div className="space-y-2.5">
        <div className="flex flex-col gap-2.5 md:flex-row md:items-center md:justify-between">
          <div className="relative w-full md:max-w-xs">
            <Search className="pointer-events-none absolute left-3 top-1/2 h-3.5 w-3.5 -translate-y-1/2 text-slate-500" />
            <input
              type="search"
              value={searchQuery}
              onChange={(e) => {
                setSearchQuery(e.target.value);
                setPage(1);
              }}
              placeholder={`Filter ${entries.length} evaluated storefronts...`}
              aria-label="Filter storefronts by domain or vertical"
              className="w-full rounded-lg border border-slate-800 bg-[#0F172A] py-2 pl-9 pr-3 font-mono text-xs text-slate-100 placeholder:text-slate-500 focus:border-cyan-500/60 focus:outline-none"
            />
          </div>

          <div className="flex flex-wrap items-center gap-1.5">
            {[
              { id: "all", label: "All Signals" },
              { id: "apple_pay", label: "Apple Pay" },
              { id: "ucp", label: "Google UCP" },
              { id: "llms_txt", label: "llms.txt" },
            ].map((tab) => (
              <button
                key={tab.id}
                type="button"
                onClick={() => {
                  setProtocolFilter(tab.id);
                  setPage(1);
                }}
                className={`whitespace-nowrap rounded-lg border px-2.5 py-1.5 font-mono text-xs transition ${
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

        {!hidePlatformTabs && (
          <div className="flex flex-wrap items-center gap-1.5">
            {[
              { id: "all", label: "All Platforms" },
              { id: "shopify", label: "Shopify" },
              { id: "woocommerce", label: "WooCommerce" },
              { id: "bigcommerce", label: "BigCommerce" },
              { id: "magento", label: "Magento" },
              { id: "stripe_custom", label: "Stripe / Custom" },
            ].map((tab) => (
              <button
                key={tab.id}
                type="button"
                onClick={() => {
                  setPlatformFilter(tab.id);
                  setPage(1);
                }}
                className={`whitespace-nowrap rounded-lg border px-2.5 py-1.5 text-xs font-medium transition ${
                  platformFilter === tab.id
                    ? "border-cyan-500/50 bg-cyan-500/15 text-cyan-300"
                    : "border-slate-800 bg-[#0F172A] text-slate-400 hover:text-slate-200"
                }`}
              >
                {tab.label}
              </button>
            ))}
          </div>
        )}
      </div>

      <div className="flex flex-wrap items-center justify-between gap-2 font-mono text-[11px] text-slate-500">
        <span>
          Showing {visibleRows.length} of {filtered.length} matching storefronts ({entries.length}{" "}
          evaluated)
        </span>
        <div className="flex items-center gap-3">
          {filtered.length > PAGE_SIZE && (
            <button
              type="button"
              onClick={() => {
                setShowAll((prev) => !prev);
                setPage(1);
              }}
              className="text-slate-400 hover:text-cyan-300"
            >
              {showAll ? `Paginate (${PAGE_SIZE}/page)` : `Show all ${filtered.length}`}
            </button>
          )}
          {(platformFilter !== "all" || protocolFilter !== "all" || query) && (
            <button
              type="button"
              onClick={() => {
                setPlatformFilter("all");
                setProtocolFilter("all");
                setSearchQuery("");
                setPage(1);
              }}
              className="text-cyan-400 hover:text-cyan-300"
            >
              Reset filters
            </button>
          )}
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
              {filtered.length === 0 ? (
                <tr>
                  <td colSpan={9} className="px-4 py-10 text-center text-slate-400">
                    No storefronts match the current filter. Try clearing filters or scan any domain
                    on demand from the homepage.
                  </td>
                </tr>
              ) : (
                visibleRows.map((row) => {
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
                        <div className="mt-0.5 text-[11px] capitalize text-slate-500">
                          {row.category}
                        </div>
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
                        {row.trackAScore !== null
                          ? `${row.trackAGrade} (${row.trackAScore})`
                          : "N/A"}
                      </td>
                      <td className="px-4 py-3.5 font-mono text-slate-300">
                        {row.trackBScore !== null
                          ? `${row.trackBGrade} (${row.trackBScore})`
                          : "N/A"}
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
                })
              )}
            </tbody>
          </table>
        </div>
      </div>

      {!showAll && totalPages > 1 && (
        <div className="flex items-center justify-between pt-1 font-mono text-xs text-slate-400">
          <button
            type="button"
            disabled={safePage <= 1}
            onClick={() => setPage((p) => Math.max(1, p - 1))}
            className="rounded-lg border border-slate-800 bg-[#0F172A] px-3 py-1.5 transition hover:border-cyan-500/50 hover:text-cyan-300 disabled:cursor-not-allowed disabled:opacity-40"
          >
            ← Previous
          </button>
          <span>
            Page {safePage} of {totalPages}
          </span>
          <button
            type="button"
            disabled={safePage >= totalPages}
            onClick={() => setPage((p) => Math.min(totalPages, p + 1))}
            className="rounded-lg border border-slate-800 bg-[#0F172A] px-3 py-1.5 transition hover:border-cyan-500/50 hover:text-cyan-300 disabled:cursor-not-allowed disabled:opacity-40"
          >
            Next →
          </button>
        </div>
      )}
    </div>
  );
}
