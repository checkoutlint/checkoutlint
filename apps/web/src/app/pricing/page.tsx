import type { Metadata } from "next";
import Link from "next/link";
import { BRAND } from "@checkoutlint/shared";
import { InterestForm } from "@/components/InterestForm";
import { PricingCards } from "@/components/PricingCards";
import { ShieldCheck } from "lucide-react";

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
          Free Public Utility. Paid Regression Watchdog.
        </h1>
        <p className="mx-auto mt-3 max-w-2xl text-sm leading-relaxed text-slate-400">
          One silent Apple Pay <code className="font-mono text-slate-200">.well-known</code>{" "}
          redirect after a CDN or theme deploy can cost thousands in mobile checkout conversion in a
          single weekend. Public diagnostics stay 100% free forever; pay only for automated
          continuous monitoring and bulk telemetry.
        </p>
      </div>

      {/* 4-Tier Interactive Monthly / Annual Cards */}
      <PricingCards />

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
