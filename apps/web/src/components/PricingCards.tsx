"use client";

import { useState } from "react";
import Link from "next/link";
import { Check } from "lucide-react";

interface TierDef {
  id: string;
  name: string;
  monthlyPrice: string;
  annualMonthlyEquivalent: string;
  annualTotalLabel: string | null;
  period: string;
  highlight: boolean;
  badge: string;
  description: string;
  features: string[];
  ctaLabel: string;
  ctaHref: string;
}

const TIERS: TierDef[] = [
  {
    id: "free",
    name: "Free Forever",
    monthlyPrice: "$0",
    annualMonthlyEquivalent: "$0",
    annualTotalLabel: null,
    period: "forever",
    highlight: false,
    badge: "Free Forever",
    description: "Every developer, merchant, and researcher gets full passive diagnostics and fixes.",
    features: [
      "Unlimited 1-click public scans (fair-use rate limits)",
      "Full Dual-Track scorecard + Raw HTTP evidence",
      "All copy-paste fixes + Cursor / Claude Code prompts",
      "Free Re-scan Now button & dynamic SVG badges",
      "Open-source CLI (npx checkoutlint), GitHub Action & MCP",
      "Free Sandbox Monitor (up to 2 monitored domains)",
    ],
    ctaLabel: "Run Free Scan →",
    ctaHref: "/",
  },
  {
    id: "pro",
    name: "Pro Monitor",
    monthlyPrice: "$29",
    annualMonthlyEquivalent: "$24",
    annualTotalLabel: "Billed $290 / year (2 months free)",
    period: "/ month",
    highlight: true,
    badge: "Most Popular",
    description:
      "Catch silent Apple Pay .well-known redirects, CSP changes, or robots.txt regressions before checkout conversion drops.",
    features: [
      "Everything in Free Forever",
      "Automated daily monitoring for up to 10 domains",
      "Encrypted Slack & JSON Webhook regression alerts",
      "90-day longitudinal score history & header diffs",
      "Private / staging URL scans (non-indexed)",
      "1,000 authenticated REST API calls / month",
    ],
    ctaLabel: "Start Pro Workspace →",
    ctaHref: "/login?plan=pro",
  },
  {
    id: "agency",
    name: "Agency",
    monthlyPrice: "$99",
    annualMonthlyEquivalent: "$82",
    annualTotalLabel: "Billed $990 / year (2 months free)",
    period: "/ month",
    highlight: false,
    badge: "For Agencies",
    description: "Monitor entire client portfolios with white-label audit exports and 6-hour watchdogs.",
    features: [
      "50 monitored domains (or 150 domains at $199/mo)",
      "6-hour or daily regression alert cadence",
      "White-label client audit exports",
      "12-month longitudinal history & header diffs",
      "5,000–25,000 REST API calls / month",
      "5–15 team seats + priority engineering support",
    ],
    ctaLabel: "Start Agency Workspace →",
    ctaHref: "/login?plan=agency",
  },
  {
    id: "enterprise",
    name: "Enterprise",
    monthlyPrice: "Custom",
    annualMonthlyEquivalent: "Custom",
    annualTotalLabel: "Annual telemetry license",
    period: "annual",
    highlight: false,
    badge: "Enterprise",
    description: "Longitudinal Top-100K storefront adoption feeds across UCP, ACP, Apple Pay & RSL 1.0.",
    features: [
      "Weekly Top-100K / Top-1M Parquet, BigQuery & JSON feeds",
      "Segmented by platform, CDN/WAF, vertical & region",
      "Dedicated high-throughput API & custom CI runners",
      "Opt-in private staging & active sandbox collaboration",
      "Quarterly protocol engineering briefings",
      "Strict Public Neutrality Charter preserved",
    ],
    ctaLabel: "Request Telemetry Sample ↓",
    ctaHref: "#early-access",
  },
];

export function PricingCards() {
  const [billing, setBilling] = useState<"monthly" | "annual">("monthly");

  return (
    <div className="mt-8">
      {/* Monthly / Annual Billing Toggle */}
      <div className="flex flex-wrap items-center justify-center gap-3">
        <div
          role="group"
          aria-label="Billing interval"
          className="inline-flex items-center rounded-xl border border-slate-800 bg-[#0F172A] p-1"
        >
          <button
            type="button"
            onClick={() => setBilling("monthly")}
            aria-pressed={billing === "monthly"}
            className={`rounded-lg px-4 py-1.5 text-xs font-semibold transition ${
              billing === "monthly"
                ? "bg-cyan-500 text-slate-950"
                : "text-slate-400 hover:text-slate-200"
            }`}
          >
            Monthly
          </button>
          <button
            type="button"
            onClick={() => setBilling("annual")}
            aria-pressed={billing === "annual"}
            className={`inline-flex items-center gap-1.5 rounded-lg px-4 py-1.5 text-xs font-semibold transition ${
              billing === "annual"
                ? "bg-cyan-500 text-slate-950"
                : "text-slate-400 hover:text-slate-200"
            }`}
          >
            <span>Annual</span>
            <span
              className={`rounded-full px-1.5 py-0.5 text-[10px] font-mono ${
                billing === "annual"
                  ? "bg-slate-950/20 text-slate-950"
                  : "bg-emerald-500/15 text-emerald-300"
              }`}
            >
              2 months free
            </span>
          </button>
        </div>
      </div>

      {/* 4-Tier Cards with Strictly Aligned Single-Line Badges & Headings */}
      <div className="mt-8 grid gap-5 md:grid-cols-2 lg:grid-cols-4">
        {TIERS.map((tier) => {
          const shownPrice =
            billing === "annual" ? tier.annualMonthlyEquivalent : tier.monthlyPrice;
          const shownSub =
            billing === "annual" && tier.annualTotalLabel
              ? tier.annualTotalLabel
              : tier.id === "free"
                ? "Zero login required for public scans"
                : tier.id === "enterprise"
                  ? "Custom volume & SLA"
                  : "Cancel anytime · 14-day refund";

          return (
            <div
              key={tier.id}
              className={`flex flex-col justify-between rounded-2xl border p-6 ${
                tier.highlight
                  ? "border-cyan-500/60 bg-cyan-500/5 shadow-xl shadow-cyan-950/20"
                  : "border-slate-800 bg-[#0F172A]"
              }`}
            >
              <div>
                <div className="min-h-[26px]">
                  <span
                    className={`inline-block whitespace-nowrap rounded-md border px-2.5 py-0.5 font-mono text-[11px] ${
                      tier.highlight
                        ? "border-cyan-500/40 bg-cyan-500/15 text-cyan-200"
                        : "border-slate-700 bg-slate-900 text-cyan-300"
                    }`}
                  >
                    {tier.badge}
                  </span>
                </div>
                <h2 className="mt-4 text-lg font-bold text-slate-100">{tier.name}</h2>
                <div className="mt-2 flex items-baseline gap-1.5">
                  <span className="font-mono text-3xl font-bold text-slate-50 tabular-nums">
                    {shownPrice}
                  </span>
                  <span className="text-xs text-slate-400">{tier.period}</span>
                </div>
                <p className="mt-1 min-h-[16px] font-mono text-[11px] text-emerald-400/90">
                  {shownSub}
                </p>
                <p className="mt-3 text-xs leading-relaxed text-slate-400">{tier.description}</p>

                <ul className="mt-5 space-y-2.5 text-xs text-slate-300">
                  {tier.features.map((feat) => (
                    <li key={feat} className="flex items-start gap-2">
                      <Check className="mt-0.5 h-3.5 w-3.5 shrink-0 text-emerald-400" />
                      <span>{feat}</span>
                    </li>
                  ))}
                </ul>
              </div>

              <div className="mt-6 pt-4">
                <Link
                  href={
                    tier.id === "pro" || tier.id === "agency"
                      ? `${tier.ctaHref}&interval=${billing}`
                      : tier.ctaHref
                  }
                  className={`block w-full rounded-xl px-4 py-2.5 text-center text-xs font-semibold transition ${
                    tier.highlight
                      ? "bg-cyan-500 text-slate-950 hover:bg-cyan-400"
                      : "border border-slate-700 bg-slate-900 text-slate-200 hover:border-cyan-500/50 hover:text-cyan-300"
                  }`}
                >
                  {tier.ctaLabel}
                </Link>
              </div>
            </div>
          );
        })}
      </div>
    </div>
  );
}
