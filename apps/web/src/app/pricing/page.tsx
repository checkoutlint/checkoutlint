import type { Metadata } from "next";
import Link from "next/link";
import { BRAND } from "@checkoutlint/shared";
import { InterestForm } from "@/components/InterestForm";
import { PricingCards } from "@/components/PricingCards";
import { Building2, Clock, FileText, ShieldCheck } from "lucide-react";

export const metadata: Metadata = {
  title: "Pricing — Free Forever Public Scanner, Pro Monitoring & Enterprise Telemetry",
  description: `Transparent pricing for ${BRAND.name}. Public 1-click scanning, copy-paste fixes, CLI, and domain opt-out are free forever. Automated daily regression monitoring starts at $29/mo.`,
};

export default function PricingPage() {
  return (
    <div className="mx-auto max-w-6xl px-4 py-12 sm:px-6">
      <div className="text-center">
        <span className="font-mono text-xs uppercase tracking-wider text-cyan-400">
          Transparent Pricing · Zero Pay-to-Play
        </span>
        <h1 className="mt-2 text-3xl font-bold tracking-tight text-slate-50 sm:text-4xl">
          Catch Silent Safari Checkout &amp; Protocol Regressions for $29/mo.
        </h1>
        <p className="mx-auto mt-3 max-w-2xl text-sm leading-relaxed text-slate-400">
          One Cloudflare redirect rule, Shopify app install, or CDN deploy can silently disrupt
          Apple Pay <code className="font-mono text-slate-200">.well-known</code> or Payment CSP and
          drop mobile Safari conversion overnight. Public 1-click scans and our MIT CLI stay 100%
          free forever—upgrade to Pro or Agency for automated 6-hour out-of-band monitoring and
          white-label client audits.
        </p>
      </div>

      {/* 4-Tier Interactive Monthly / Annual Cards */}
      <PricingCards />

      {/* Why Pro/Agency Watchdog vs Free CLI? */}
      <div className="mt-10 rounded-2xl border border-slate-800 bg-[#0F172A] p-6">
        <h2 className="text-base font-semibold text-slate-100">
          Why pay for Pro / Agency Watchdog when the CLI &amp; GitHub Action are MIT-licensed?
        </h2>
        <p className="mt-1.5 text-xs leading-relaxed text-slate-400">
          Run <code className="font-mono text-cyan-300">npx checkoutlint</code> in CI to catch
          regressions during code deploys—it is free forever. Most silent checkout regressions in
          production, however, happen <strong>out-of-band</strong> and never trigger a Git commit:
        </p>
        <div className="mt-4 grid gap-4 md:grid-cols-2 text-xs">
          <div className="rounded-xl border border-slate-800 bg-[#080C17] p-4">
            <p className="font-mono font-semibold text-slate-200">
              Free MIT CLI &amp; GitHub Action
            </p>
            <ul className="mt-2 space-y-1.5 text-slate-400">
              <li>• Runs on pull requests &amp; theme deploys inside your repo</li>
              <li>• Great for pre-merge CI gates on a single codebase</li>
              <li>• Misses Cloudflare dashboard rules, DNS changes, and Shopify app injections</li>
              <li>• Requires maintaining your own cron runner, state DB, and Slack alert diffs</li>
            </ul>
          </div>
          <div className="rounded-xl border border-cyan-500/30 bg-cyan-500/5 p-4">
            <p className="font-mono font-semibold text-cyan-200">
              Pro ($29/mo) &amp; Agency ($99/mo) Watchdog
            </p>
            <ul className="mt-2 space-y-1.5 text-slate-300">
              <li>• Runs 24/7 every 6 hours from Cloudflare edge—no repo access required</li>
              <li>• Catches out-of-band Cloudflare WAF/redirect rules &amp; third-party app drift</li>
              <li>• Stores longitudinal diffs &amp; sends AES-256-GCM encrypted Slack alerts</li>
              <li>• Generates 100% unbranded White-Label Client PDFs across 50 storefronts</li>
            </ul>
          </div>
        </div>
      </div>

      {/* Agency 2-Way ROI Spotlight */}
      <div className="mt-10 rounded-2xl border border-indigo-500/30 bg-indigo-500/5 p-6">
        <div className="flex flex-wrap items-center justify-between gap-3">
          <div className="flex items-center gap-2 text-sm font-semibold text-indigo-200">
            <Building2 className="h-4 w-4 text-indigo-400" />
            <span>Built for Shopify Plus, WooCommerce &amp; Stripe Agencies ($99/mo)</span>
          </div>
          <div className="flex flex-wrap items-center gap-2">
            <Link
              href="/report/spanx.com#pdf-preview"
              className="inline-flex items-center rounded-lg border border-indigo-400/40 bg-indigo-500/10 px-3 py-1.5 text-xs font-semibold text-indigo-200 hover:bg-indigo-500/20"
            >
              Preview Sample PDF →
            </Link>
            <Link
              href="/login?plan=agency"
              className="inline-flex items-center rounded-lg bg-indigo-500 px-3.5 py-1.5 text-xs font-semibold text-white hover:bg-indigo-400"
            >
              Start Agency Workspace →
            </Link>
          </div>
        </div>
        <div className="mt-4 grid gap-4 md:grid-cols-3 text-xs text-slate-300">
          <div className="rounded-xl border border-slate-800 bg-[#0B1120] p-4">
            <div className="flex items-center gap-1.5 font-semibold text-slate-100">
              <FileText className="h-3.5 w-3.5 text-emerald-400" />
              <span>White-Label Client PDF Audits</span>
            </div>
            <p className="mt-1.5 leading-relaxed text-slate-400">
              Generate custom &quot;Prepared by Your Agency&quot; executive checkout &amp; UCP/ACP
              PDF scorecards in 3 seconds during prospect discovery calls and QBRs.
            </p>
          </div>
          <div className="rounded-xl border border-slate-800 bg-[#0B1120] p-4">
            <div className="flex items-center gap-1.5 font-semibold text-slate-100">
              <Clock className="h-3.5 w-3.5 text-cyan-400" />
              <span>6-Hour Portfolio Watchdog + Diffs</span>
            </div>
            <p className="mt-1.5 leading-relaxed text-slate-400">
              Monitor up to 50 client storefronts automatically with longitudinal score history and
              instant Slack alerts before a client notices a Safari wallet shift.
            </p>
          </div>
          <div className="rounded-xl border border-slate-800 bg-[#0B1120] p-4">
            <div className="flex items-center gap-1.5 font-semibold text-slate-100">
              <ShieldCheck className="h-3.5 w-3.5 text-indigo-400" />
              <span>Zero Client Checkout JS Scripts</span>
            </div>
            <p className="mt-1.5 leading-relaxed text-slate-400">
              100% passive external HTTP inspection—no GTM tag approvals, no shopper PII review, and
              no impact on client Core Web Vitals.
            </p>
          </div>
        </div>
      </div>

      {/* Zero Pay-to-Play Public Neutrality Charter */}
      <div className="mt-10 rounded-2xl border border-emerald-500/30 bg-emerald-500/5 p-6">
        <div className="flex items-center gap-2 text-sm font-semibold text-emerald-200">
          <ShieldCheck className="h-4 w-4 text-emerald-400" />
          <span>Public Neutrality Charter (Zero Pay-to-Play Guarantee)</span>
        </div>
        <p className="mt-2 text-xs leading-relaxed text-slate-300">
          {BRAND.name} (operated by {BRAND.legalEntity.name}, {BRAND.legalEntity.jurisdiction})
          never sells score boosts, badge overrides, finding suppression, or paid opt-out removals.
          Every domain is evaluated under the exact same open Rubric v{BRAND.rubricVersion}.
          Self-serve plans are processed via Paddle (Merchant of Record) for global VAT &amp; sales
          tax compliance with an unconditional{" "}
          <Link href="/terms#refund-policy" className="text-cyan-400 underline">
            {BRAND.legalEntity.refundWindowDays}-day refund policy
          </Link>{" "}
          and cancel-anytime billing. Need help? Visit{" "}
          <Link href="/support" className="text-cyan-400 underline">
            Support
          </Link>
          .
        </p>
      </div>

      {/* Opt-In Early Access / Enterprise Form */}
      <div id="early-access" className="mt-10 scroll-mt-24">
        <InterestForm />
      </div>
    </div>
  );
}
