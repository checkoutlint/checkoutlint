import type { Metadata } from "next";
import Link from "next/link";
import { BRAND } from "@checkoutlint/shared";

export const metadata: Metadata = {
  title: "Privacy Policy & Data Handling",
  description: `How ${BRAND.name} operates a cookieless, Zero-PII public protocol readiness scanner and handles optional Pro Monitor accounts and waitlist submissions compliant with GDPR, UK GDPR, ePrivacy, CCPA/CPRA, and Morocco Law 09-08.`,
};

export default function PrivacyPage() {
  return (
    <div className="mx-auto max-w-4xl px-4 py-12 sm:px-6">
      <div className="border-b border-slate-800 pb-6">
        <span className="font-mono text-xs uppercase tracking-wider text-cyan-400">
          Privacy-by-Design · Cookieless Public Scanner
        </span>
        <h1 className="mt-2 text-3xl font-bold tracking-tight text-slate-50">
          Privacy Policy &amp; Data Handling Disclosure
        </h1>
        <p className="mt-2 font-mono text-xs text-slate-500">
          Effective Date: December 2026 · Data Controller: {BRAND.legalEntity.name} ({BRAND.legalEntity.mailingAddress})
        </p>
      </div>

      <div className="mt-8 space-y-6 text-sm leading-relaxed text-slate-300">
        <section className="rounded-2xl border border-slate-800 bg-[#0F172A] p-6">
          <h2 className="text-base font-semibold text-slate-100">
            1. Free Public Scanner = Zero Tracking Cookies &amp; Zero Stored PII
          </h2>
          <ul className="mt-3 space-y-2 text-slate-300">
            <li>
              • <strong>No Tracking Cookies or Ad Pixels:</strong> All public pages (
              <code className="font-mono">/</code>, <code className="font-mono">/leaderboard</code>,{" "}
              <code className="font-mono">/report/*</code>, documentation, and badges) emit zero
              advertising, analytics, or session-tracking cookies and deploy zero third-party ad
              pixels or session replay scripts.
            </li>
            <li>
              • <strong>No Raw Requester IP Persistence:</strong> To prevent abuse and enforce
              fair-use scan quotas, we compute a one-way daily-rotating salted HMAC-SHA256 hash in
              ephemeral edge memory (TTL &le; 1 hour). Raw IP addresses are never written to
              databases, analytics, or persistent logs.
            </li>
            <li>
              • <strong>Public Technical Metadata Only:</strong> Scans inspect publicly accessible
              corporate HTTP headers, DNS records, and <code className="font-mono">/.well-known/</code>{" "}
              files. Raw storefront HTML is never persisted.
            </li>
          </ul>
        </section>

        <section className="rounded-2xl border border-slate-800 bg-[#0F172A] p-6">
          <h2 className="text-base font-semibold text-slate-100">
            2. Optional Account, Monitoring Workspace &amp; Waitlist Data
          </h2>
          <p className="mt-2 text-slate-300">
            Only when you voluntarily create a{" "}
            <Link href="/login" className="text-cyan-400 underline">
              Pro Monitor account
            </Link>{" "}
            or submit an optional Enterprise / Early-Access inquiry on{" "}
            <Link href="/pricing" className="text-cyan-400 underline">
              /pricing
            </Link>{" "}
            do we collect and store the minimal business contact data you provide:
          </p>
          <ul className="mt-3 space-y-2 text-slate-300">
            <li>
              • <strong>Monitor Account Records:</strong> Your work email address, a salted
              PBKDF2-SHA256 password hash (plaintext passwords are never stored), your chosen
              monitored domains, and any optional Slack or JSON alert webhook URLs (encrypted at
              rest using AES-256-GCM inside Cloudflare D1).
            </li>
            <li>
              • <strong>Strictly Necessary Session Cookie:</strong> Signing in to{" "}
              <code className="font-mono">/app</code> sets a single strictly necessary{" "}
              <code className="font-mono">HttpOnly; Secure; SameSite=Lax</code> session cookie (
              <code className="font-mono">cl_session</code>) solely to authenticate your workspace.
              Signing out immediately clears the cookie.
            </li>
            <li>
              • <strong>Enterprise / Waitlist Inquiries:</strong> Work email, requested plan tier,
              and optional domain count submitted via our pricing form are stored in Cloudflare D1
              solely to respond to your inquiry. We never sell, rent, or share emails with third-party
              brokers.
            </li>
            <li>
              • <strong>Retention &amp; Deletion:</strong> Account and waitlist records are retained
              only while your workspace or inquiry remains active and are permanently deleted upon
              request within 72 hours via{" "}
              <a
                href={`mailto:${BRAND.emails.privacy}`}
                className="font-mono text-cyan-300 underline hover:text-cyan-200"
              >
                {BRAND.emails.privacy}
              </a>
              .
            </li>
          </ul>
        </section>

        <section className="rounded-2xl border border-slate-800 bg-[#0F172A] p-6">
          <h2 className="text-base font-semibold text-slate-100">
            3. Infrastructure &amp; Commercial Billing Sub-Processors
          </h2>
          <ul className="mt-3 space-y-2 text-slate-300">
            <li>
              • <strong>Cloudflare, Inc.:</strong> Edge routing, DDoS protection, Workers compute,
              D1/KV storage, and cookieless aggregate traffic telemetry.
            </li>
            <li>
              • <strong>Paddle.com (Merchant of Record):</strong> Acts as independent Data Controller
              for paid subscription billing, payment card processing, invoicing, and global VAT/sales
              tax remittance. {BRAND.name} servers never receive or store credit card numbers or CVVs.
            </li>
          </ul>
        </section>

        <section className="rounded-2xl border border-slate-800 bg-[#0F172A] p-6">
          <h2 className="text-base font-semibold text-slate-100">
            4. Regional Privacy Rights &amp; Data Controller Contact
          </h2>
          <p className="mt-2">
            {BRAND.name} is operated by <strong>{BRAND.legalEntity.name}</strong>,{" "}
            {BRAND.legalEntity.mailingAddress}. <strong>We Do Not Sell or Share Personal Information</strong>{" "}
            for cross-context behavioral advertising under CCPA/CPRA, GDPR, UK GDPR, or Morocco Law
            09-08.
          </p>
          <p className="mt-3">
            To exercise rights of access, rectification, portability, or deletion—or for domain
            opt-out assistance—contact{" "}
            <a
              href={`mailto:${BRAND.emails.privacy}`}
              className="font-mono text-cyan-300 underline hover:text-cyan-200"
            >
              {BRAND.emails.privacy}
            </a>
            ,{" "}
            <a
              href={`mailto:${BRAND.emails.contact}`}
              className="font-mono text-cyan-300 underline hover:text-cyan-200"
            >
              {BRAND.emails.contact}
            </a>
            , or{" "}
            <a
              href={`mailto:${BRAND.emails.legal}`}
              className="font-mono text-cyan-300 underline hover:text-cyan-200"
            >
              {BRAND.emails.legal}
            </a>
            , or visit our{" "}
            <Link href="/support" className="text-cyan-400 underline">
              Support Center
            </Link>
            .
          </p>
        </section>
      </div>
    </div>
  );
}
