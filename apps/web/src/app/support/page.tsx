import type { Metadata } from "next";
import Link from "next/link";
import { BRAND } from "@checkoutlint/shared";
import { Building2, Clock, Mail, Scale, ShieldAlert, ShieldCheck } from "lucide-react";

export const metadata: Metadata = {
  title: "Support, Billing Help & Contact Channels",
  description: `Official support, billing, domain opt-out, abuse, privacy, and partnership contacts for ${BRAND.name}, operated by ${BRAND.legalEntity.name}.`,
};

const CHANNELS = [
  {
    title: "General Support & Billing",
    email: BRAND.emails.contact,
    description:
      "Pro Monitor workspace questions, subscription billing, Paddle receipts, or 14-day refund requests.",
    icon: Mail,
    accent: "text-cyan-400",
  },
  {
    title: "Legal, Opt-Out & Technical Disputes",
    email: BRAND.emails.legal,
    description:
      "Manual domain opt-out verification, false-positive telemetry disputes, or trademark inquiries.",
    icon: Scale,
    accent: "text-emerald-400",
  },
  {
    title: "Privacy & Data Deletion Requests",
    email: BRAND.emails.privacy,
    description:
      "GDPR, UK GDPR, CCPA/CPRA, and Morocco Law 09-08 account or waitlist data deletion requests.",
    icon: ShieldCheck,
    accent: "text-indigo-400",
  },
  {
    title: "Bot Traffic & Abuse Reports",
    email: BRAND.emails.abuse,
    description:
      "Report any unexpected CheckoutLintBot/1.0 traffic pattern or request immediate domain throttling.",
    icon: ShieldAlert,
    accent: "text-amber-400",
  },
];

export default function SupportPage() {
  return (
    <div className="mx-auto max-w-4xl px-4 py-12 sm:px-6">
      <div className="border-b border-slate-800 pb-6">
        <span className="font-mono text-xs uppercase tracking-wider text-cyan-400">
          Direct Engineering &amp; Billing Support
        </span>
        <h1 className="mt-2 text-3xl font-bold tracking-tight text-slate-50">
          {BRAND.name} Support &amp; Contact Directory
        </h1>
        <p className="mt-2 text-sm text-slate-400">
          Operated by <strong className="text-slate-200">{BRAND.legalEntity.name}</strong> (
          {BRAND.legalEntity.jurisdiction}). Every support, billing, privacy, and domain opt-out
          inquiry is answered directly by our team.
        </p>
      </div>

      {/* Contact Channels Grid */}
      <div className="mt-8 grid gap-4 sm:grid-cols-2">
        {CHANNELS.map((ch) => {
          const Icon = ch.icon;
          return (
            <div
              key={ch.email}
              className="rounded-2xl border border-slate-800 bg-[#0F172A] p-6"
            >
              <div className="flex items-center gap-2.5">
                <Icon className={`h-4 w-4 ${ch.accent}`} />
                <h2 className="text-sm font-semibold text-slate-100">{ch.title}</h2>
              </div>
              <p className="mt-2 text-xs leading-relaxed text-slate-400">{ch.description}</p>
              <a
                href={`mailto:${ch.email}`}
                className="mt-4 inline-flex items-center gap-1.5 font-mono text-xs font-semibold text-cyan-300 underline hover:text-cyan-200"
              >
                {ch.email}
              </a>
            </div>
          );
        })}
      </div>

      {/* Enterprise & Partnerships + Self-Service Links */}
      <div className="mt-6 grid gap-4 sm:grid-cols-2">
        <div className="rounded-2xl border border-slate-800 bg-[#0F172A] p-6">
          <div className="flex items-center gap-2 text-sm font-semibold text-slate-100">
            <Clock className="h-4 w-4 text-emerald-400" />
            <span>Response SLA &amp; Billing Policy</span>
          </div>
          <ul className="mt-3 space-y-2 text-xs text-slate-300">
            <li>• Standard response window: within <strong>24 business hours</strong> (Monday–Friday).</li>
            <li>
              • Paid subscriptions are processed by <strong>Paddle.com</strong> (Merchant of Record)
              with an unconditional{" "}
              <Link href="/terms#refund-policy" className="text-cyan-400 underline">
                {BRAND.legalEntity.refundWindowDays}-day refund policy
              </Link>
              .
            </li>
            <li>
              • Enterprise telemetry &amp; ecosystem partnerships:{" "}
              <a
                href={`mailto:${BRAND.emails.partners}`}
                className="font-mono text-cyan-300 underline hover:text-cyan-200"
              >
                {BRAND.emails.partners}
              </a>
            </li>
          </ul>
        </div>

        <div className="rounded-2xl border border-slate-800 bg-[#0F172A] p-6">
          <div className="flex items-center gap-2 text-sm font-semibold text-slate-100">
            <Building2 className="h-4 w-4 text-cyan-400" />
            <span>Registered Operator &amp; Self-Service</span>
          </div>
          <p className="mt-3 text-xs leading-relaxed text-slate-300">
            <strong>{BRAND.legalEntity.name}</strong>
            <br />
            {BRAND.legalEntity.mailingAddress}
          </p>
          <div className="mt-4 flex flex-wrap gap-2 text-xs">
            <Link
              href="/opt-out"
              className="rounded-lg border border-slate-700 bg-slate-900 px-3 py-1.5 font-medium text-slate-200 hover:border-cyan-500/50 hover:text-cyan-300"
            >
              Self-Service Opt-Out →
            </Link>
            <Link
              href="/login"
              className="rounded-lg border border-slate-700 bg-slate-900 px-3 py-1.5 font-medium text-slate-200 hover:border-cyan-500/50 hover:text-cyan-300"
            >
              Monitor Dashboard →
            </Link>
            <Link
              href="/privacy"
              className="rounded-lg border border-slate-800 px-3 py-1.5 text-slate-400 hover:text-slate-200"
            >
              Privacy Policy
            </Link>
          </div>
        </div>
      </div>
    </div>
  );
}
