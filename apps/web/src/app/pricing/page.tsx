import type { Metadata } from "next";
import Link from "next/link";
import { BRAND } from "@checkoutlint/shared";
import { InterestForm } from "@/components/InterestForm";
import { Check, ShieldCheck } from "lucide-react";

export const metadata: Metadata = {
  title: "Pricing — Free Forever Public Scanner, Pro Monitoring & Enterprise Telemetry",
  description: `Transparent pricing for ${BRAND.name}. Public 1-click scanning, copy-paste fixes, CLI, and domain opt-out are free forever. Automated daily regression monitoring starts at $29/mo.`,
};

const TIERS = [
  {
    name: "Free Forever",
    price: "$0",
    period: "forever",
    highlight: false,
    badge: "Zero Login · Zero Cookies",
    description: "Every developer, merchant, and researcher gets full passive diagnostics and fixes.",
    features: [
      "Unlimited 1-click public scans (fair-use rate limits)",
      "Full Dual-Track scorecard + Raw HTTP evidence",
      "All copy-paste fixes + Cursor / Claude Code prompts",
      "Free Re-scan Now button & dynamic SVG badges",
      "Open-source CLI (npx checkoutlint), GitHub Action & MCP",
      "Free self-service DNS TXT / .well-known opt-out",
    ],
    ctaLabel: "Run Free Scan →",
    ctaHref: "/",
  },
  {
    name: "Pro Monitor",
    price: "$29",
    period: "/ month",
    highlight: true,
    badge: "Most Popular for DTC Teams",
    description:
      "Catch silent Apple Pay .well-known redirects, CSP breaks, or robots.txt regressions before revenue drops.",
    features: [
      "Everything in Free Forever",
      "Automated daily monitoring for up to 10 domains",
      "Instant Slack, Email & Webhook regression alerts",
      "90-day longitudinal score history & header diffs",
      "Private / staging URL scans (non-indexed)",
      "1,000 authenticated REST API calls / month",
    ],
    ctaLabel: "Reserve Pro Access ↓",
    ctaHref: "#early-access",
  },
  {
    name: "Agency / Platform",
    price: "$99",
    period: "/ month",
    highlight: false,
    badge: "Shopify Plus & Stripe Agencies",
    description: "Monitor entire client portfolios with white-label audit exports and batch checks.",
    features: [
      "50 monitored domains (or 150 domains at $199/mo)",
      "6-hour or daily regression alert cadence",
      "White-label client PDF audit exports",
      "12-month longitudinal history & header diffs",
      "5,000–25,000 REST API calls / month",
      "5–15 team seats + priority engineering support",
    ],
    ctaLabel: "Reserve Agency Access ↓",
    ctaHref: "#early-access",
  },
  {
    name: "Enterprise Telemetry",
    price: "Custom",
    period: "annual license",
    highlight: false,
    badge: "PSPs · Networks · CDNs · AI Labs",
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

export default function PricingPage() {
  return (
    <div className="mx-auto max-w-6xl px-4 py-12 sm:px-6">
      <div className="text-center">
        <span className="font-mono text-xs uppercase tracking-wider text-cyan-400">
          Transparent Pricing · Zero Pay-to-Play
        </span>
        <h1 className="mt-2 text-3xl font-bold tracking-tight text-slate-50 sm:text-4xl">
          Free Public Utility. Paid Regression Watchdog.
        </h1>
        <p className="mx-auto mt-3 max-w-2xl text-sm leading-relaxed text-slate-400">
          One silent Apple Pay <code className="font-mono text-slate-200">.well-known</code>{" "}
          redirect after a CDN or theme deploy can cost thousands in mobile checkout conversion in a
          single weekend. Public diagnostics stay 100% free forever; pay only for automated
          continuous monitoring and bulk telemetry.
        </p>
      </div>

      {/* 4-Tier Cards */}
      <div className="mt-10 grid gap-5 md:grid-cols-2 lg:grid-cols-4">
        {TIERS.map((tier) => (
          <div
            key={tier.name}
            className={`flex flex-col justify-between rounded-2xl border p-6 ${
              tier.highlight
                ? "border-cyan-500/60 bg-cyan-500/5 shadow-xl shadow-cyan-950/20"
                : "border-slate-800 bg-[#0F172A]"
            }`}
          >
            <div>
              <span className="inline-block rounded-md border border-slate-700 bg-slate-900 px-2.5 py-0.5 font-mono text-[11px] text-cyan-300">
                {tier.badge}
              </span>
              <h2 className="mt-4 text-lg font-bold text-slate-100">{tier.name}</h2>
              <div className="mt-2 flex items-baseline gap-1.5">
                <span className="font-mono text-3xl font-bold text-slate-50 tabular-nums">
                  {tier.price}
                </span>
                <span className="text-xs text-slate-400">{tier.period}</span>
              </div>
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
                href={tier.ctaHref}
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
        ))}
      </div>

      {/* Zero Pay-to-Play Public Neutrality Charter */}
      <div className="mt-10 rounded-2xl border border-emerald-500/30 bg-emerald-500/5 p-6">
        <div className="flex items-center gap-2 text-sm font-semibold text-emerald-200">
          <ShieldCheck className="h-4 w-4 text-emerald-400" />
          <span>Public Neutrality Charter (Zero Pay-to-Play Guarantee)</span>
        </div>
        <p className="mt-2 text-xs leading-relaxed text-slate-300">
          {BRAND.name} (operated by {BRAND.legalEntity.name}, {BRAND.legalEntity.jurisdiction})
          never sells score boosts, badge overrides, bad-finding suppression, or paid opt-out
          removals. Every domain is evaluated under the exact same open Rubric v
          {BRAND.rubricVersion}. Self-serve plans are processed via Paddle (Merchant of Record) for
          global VAT &amp; sales tax compliance with a{" "}
          <Link href="/terms#refund-policy" className="text-cyan-400 underline">
            {BRAND.legalEntity.refundWindowDays}-day refund policy
          </Link>{" "}
          and cancel-anytime billing.
        </p>
      </div>

      {/* Opt-In Early Access / Enterprise Form */}
      <div id="early-access" className="mt-10 scroll-mt-24">
        <InterestForm />
      </div>
    </div>
  );
}
