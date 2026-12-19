"use client";

import { useState } from "react";
import { BRAND } from "@checkoutlint/shared";
import { Check, Clipboard } from "lucide-react";

export function BadgeBuilder() {
  const [domain, setDomain] = useState("allbirds.com");
  const [track, setTrack] = useState<"combined" | "checkout" | "agentic">("combined");
  const [theme, setTheme] = useState<"dark" | "light">("dark");
  const [copiedKey, setCopiedKey] = useState<string | null>(null);

  const cleanDomain = domain.trim().toLowerCase().replace(/^https?:\/\//, "").split("/")[0] || "allbirds.com";
  const badgePath = `/api/badge/${encodeURIComponent(cleanDomain)}.svg?track=${track}&theme=${theme}`;
  const fullBadgeUrl = `${BRAND.origin}${badgePath}`;
  const reportUrl = `${BRAND.origin}/report/${encodeURIComponent(cleanDomain)}`;

  const htmlSnippet = `<a href="${reportUrl}" rel="noopener nofollow" target="_blank" title="View public checkout and agentic protocol telemetry for ${cleanDomain} on ${BRAND.name}">\n  <img src="${fullBadgeUrl}" alt="${cleanDomain} ${BRAND.name} Public Readiness Grade" width="240" height="28" loading="lazy" />\n</a>`;
  const mdSnippet = `[![${cleanDomain} ${BRAND.name} Readiness](${fullBadgeUrl})](${reportUrl})`;

  async function copy(key: string, value: string) {
    try {
      await navigator.clipboard.writeText(value);
      setCopiedKey(key);
      setTimeout(() => setCopiedKey(null), 2000);
    } catch {
      // Ignore
    }
  }

  return (
    <div className="space-y-6">
      <div className="rounded-2xl border border-slate-800 bg-[#0F172A] p-6">
        <div className="grid gap-4 md:grid-cols-3">
          <div>
            <label htmlFor="badge-domain" className="block text-xs font-medium text-slate-300">
              Storefront Domain
            </label>
            <input
              id="badge-domain"
              type="text"
              value={domain}
              onChange={(e) => setDomain(e.target.value)}
              className="mt-1.5 w-full rounded-xl border border-slate-700 bg-slate-950 px-3.5 py-2 font-mono text-sm text-slate-100 focus:border-cyan-500 focus:outline-none"
            />
          </div>

          <div>
            <label className="block text-xs font-medium text-slate-300">Score Track</label>
            <select
              value={track}
              onChange={(e) => setTrack(e.target.value as "combined" | "checkout" | "agentic")}
              className="mt-1.5 w-full rounded-xl border border-slate-700 bg-slate-950 px-3 py-2 text-sm text-slate-200 focus:border-cyan-500 focus:outline-none"
            >
              <option value="combined">Combined Readiness Grade</option>
              <option value="checkout">Track A: Checkout &amp; Wallets</option>
              <option value="agentic">Track B: Agentic Commerce</option>
            </select>
          </div>

          <div>
            <label className="block text-xs font-medium text-slate-300">Theme</label>
            <select
              value={theme}
              onChange={(e) => setTheme(e.target.value as "dark" | "light")}
              className="mt-1.5 w-full rounded-xl border border-slate-700 bg-slate-950 px-3 py-2 text-sm text-slate-200 focus:border-cyan-500 focus:outline-none"
            >
              <option value="dark">Obsidian Dark</option>
              <option value="light">Crisp Light</option>
            </select>
          </div>
        </div>

        <div className="mt-6 flex flex-col items-center justify-center rounded-xl border border-slate-800 bg-[#070B14] p-8">
          <span className="mb-3 font-mono text-[11px] uppercase tracking-wider text-slate-500">
            Live Dynamic SVG Preview
          </span>
          {/* eslint-disable-next-line @next/next/no-img-element */}
          <img
            src={badgePath}
            alt={`${cleanDomain} CheckoutLint web checkout, Apple Pay and agentic commerce readiness SVG badge`}
            title={`${cleanDomain} ${BRAND.name} Live Protocol Readiness Badge`}
            height={28}
          />
        </div>
      </div>

      <div className="grid gap-4 lg:grid-cols-2">
        <div className="rounded-2xl border border-slate-800 bg-[#0F172A] p-5">
          <div className="flex items-center justify-between">
            <h3 className="text-sm font-semibold text-slate-100">
              HTML Snippet (rel=&quot;noopener nofollow&quot;)
            </h3>
            <button
              type="button"
              onClick={() => void copy("html", htmlSnippet)}
              className="inline-flex items-center gap-1 rounded-lg border border-slate-700 px-2.5 py-1 text-xs text-slate-200 hover:border-cyan-500"
            >
              {copiedKey === "html" ? <Check className="h-3.5 w-3.5 text-emerald-400" /> : <Clipboard className="h-3.5 w-3.5" />}
              <span>{copiedKey === "html" ? "Copied" : "Copy"}</span>
            </button>
          </div>
          <pre className="mt-3 overflow-x-auto rounded-xl border border-slate-800 bg-slate-950 p-3 font-mono text-[11px] text-slate-300">
            <code>{htmlSnippet}</code>
          </pre>
        </div>

        <div className="rounded-2xl border border-slate-800 bg-[#0F172A] p-5">
          <div className="flex items-center justify-between">
            <h3 className="text-sm font-semibold text-slate-100">README Markdown Snippet</h3>
            <button
              type="button"
              onClick={() => void copy("md", mdSnippet)}
              className="inline-flex items-center gap-1 rounded-lg border border-slate-700 px-2.5 py-1 text-xs text-slate-200 hover:border-cyan-500"
            >
              {copiedKey === "md" ? <Check className="h-3.5 w-3.5 text-emerald-400" /> : <Clipboard className="h-3.5 w-3.5" />}
              <span>{copiedKey === "md" ? "Copied" : "Copy"}</span>
            </button>
          </div>
          <pre className="mt-3 overflow-x-auto rounded-xl border border-slate-800 bg-slate-950 p-3 font-mono text-[11px] text-slate-300">
            <code>{mdSnippet}</code>
          </pre>
        </div>
      </div>
    </div>
  );
}
