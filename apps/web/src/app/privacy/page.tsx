import type { Metadata } from "next";
import { BRAND } from "@checkoutlint/shared";

export const metadata: Metadata = {
  title: "Privacy Policy & Zero-PII Architecture",
  description: `How ${BRAND.name} operates a cookieless, Zero-PII public protocol readiness utility compliant with GDPR, ePrivacy, CCPA/CPRA, and Morocco Law 09-08.`,
};

export default function PrivacyPage() {
  return (
    <div className="mx-auto max-w-4xl px-4 py-12 sm:px-6">
      <div className="border-b border-slate-800 pb-6">
        <span className="font-mono text-xs uppercase tracking-wider text-cyan-400">
          Privacy-by-Design · Cookieless Free Utility
        </span>
        <h1 className="mt-2 text-3xl font-bold tracking-tight text-slate-50">
          Privacy Policy &amp; Zero-PII Disclosure
        </h1>
        <p className="mt-2 font-mono text-xs text-slate-500">
          Effective Date: December 2026 · Data Controller: {BRAND.legalEntity.name} ({BRAND.legalEntity.jurisdiction})
        </p>
      </div>

      <div className="mt-8 space-y-6 text-sm leading-relaxed text-slate-300">
        <section className="rounded-2xl border border-slate-800 bg-[#0F172A] p-6">
          <h2 className="text-base font-semibold text-slate-100">
            1. Free Public Scanner = Zero Tracking Cookies &amp; Zero Stored PII
          </h2>
          <ul className="mt-3 space-y-2 text-slate-300">
            <li>• <strong>No Tracking Cookies or Ad Pixels:</strong> The free public scanner sets zero advertising, analytics, or session-tracking cookies and deploys zero third-party ad pixels or session replay scripts.</li>
            <li>• <strong>No Raw Requester IP Persistence:</strong> To prevent abuse and enforce fair-use scan quotas, we compute a one-way daily-rotating salted HMAC-SHA256 hash in ephemeral edge memory (TTL &le; 1 hour). Raw IP addresses are never written to databases, analytics, or persistent logs.</li>
            <li>• <strong>Public Technical Metadata Only:</strong> Scans inspect publicly accessible corporate HTTP headers, DNS records, and <code className="font-mono">/.well-known/</code> files. Raw storefront HTML is never persisted.</li>
          </ul>
        </section>

        <section className="rounded-2xl border border-slate-800 bg-[#0F172A] p-6">
          <h2 className="text-base font-semibold text-slate-100">
            2. Infrastructure &amp; Commercial Billing Sub-Processors
          </h2>
          <p className="mt-2 text-slate-300">
            When we offer optional paid monitoring or API subscriptions:
          </p>
          <ul className="mt-3 space-y-2 text-slate-300">
            <li>• <strong>Cloudflare, Inc.:</strong> Edge routing, DDoS protection, Workers compute, D1/KV storage, and cookieless aggregate traffic telemetry.</li>
            <li>• <strong>Paddle (Merchant of Record):</strong> Acts as independent Data Controller for payment card processing, invoicing, and global VAT/sales tax remittance. {BRAND.name} servers never receive or store credit card numbers or CVVs.</li>
          </ul>
        </section>

        <section className="rounded-2xl border border-slate-800 bg-[#0F172A] p-6">
          <h2 className="text-base font-semibold text-slate-100">
            3. Regional Privacy Rights (GDPR, UK GDPR, CCPA/CPRA &amp; Morocco Law 09-08)
          </h2>
          <p className="mt-2">
            {BRAND.name} is operated by <strong>{BRAND.legalEntity.name}</strong> (
            {BRAND.legalEntity.jurisdiction}). <strong>We Do Not Sell or Share Personal Information</strong>{" "}
            for cross-context behavioral advertising. If you correspond with us via corporate email
            (such as <span className="font-mono text-cyan-300">{BRAND.emails.privacy}</span>,{" "}
            <span className="font-mono text-cyan-300">{BRAND.emails.contact}</span>, or{" "}
            <span className="font-mono text-cyan-300">{BRAND.emails.legal}</span>) for opt-out or
            support requests, we retain correspondence solely to fulfill and audit your request and
            honor access, rectification, or deletion requests promptly.
          </p>
        </section>
      </div>
    </div>
  );
}
