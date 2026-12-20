import type { Metadata } from "next";
import Link from "next/link";
import { BRAND, LEGAL_COPY } from "@checkoutlint/shared";

export const metadata: Metadata = {
  title: "Terms of Service, Refund Policy & Acceptable Use",
  description: `Terms of service, 14-day refund policy, acceptable use boundaries, warranty disclaimers, and nominative trademark notice for ${BRAND.name} (${BRAND.legalEntity.name}).`,
};

export default function TermsPage() {
  return (
    <div className="mx-auto max-w-4xl px-4 py-12 sm:px-6">
      <div className="border-b border-slate-800 pb-6">
        <span className="font-mono text-xs uppercase tracking-wider text-cyan-400">
          Terms, Billing &amp; Acceptable Use
        </span>
        <h1 className="mt-2 text-3xl font-bold tracking-tight text-slate-50">
          Terms of Service &amp; Acceptable Use Policy
        </h1>
        <p className="mt-2 font-mono text-xs text-slate-500">
          Effective Date: December 2026 · Operated by {BRAND.legalEntity.name} ({BRAND.legalEntity.mailingAddress})
        </p>
      </div>

      <div className="mt-8 space-y-6 text-sm leading-relaxed text-slate-300">
        <section className="rounded-2xl border border-slate-800 bg-[#0F172A] p-6">
          <h2 className="text-base font-semibold text-slate-100">
            1. Operator &amp; Nature of Automated Technical Observations
          </h2>
          <p className="mt-2">
            {BRAND.name} (<span className="font-mono text-slate-200">{BRAND.domain}</span>) is
            owned and operated by <strong>{BRAND.legalEntity.name}</strong>, a limited liability
            company registered in {BRAND.legalEntity.jurisdiction}, with registered business address
            at <strong>{BRAND.legalEntity.mailingAddress}</strong>.
          </p>
          <p className="mt-3">{LEGAL_COPY.perReportDisclaimer}</p>
        </section>

        <section className="rounded-2xl border border-slate-800 bg-[#0F172A] p-6">
          <h2 className="text-base font-semibold text-slate-100">
            2. Acceptable Use Policy (AUP)
          </h2>
          <p className="mt-2">When using {BRAND.name}, you agree NOT to:</p>
          <ul className="mt-3 space-y-2 text-slate-300">
            <li>• Automate bulk scanning to flood, harass, or degrade any third-party domain or evade per-IP and per-domain rate limits.</li>
            <li>• Attempt to probe private RFC 1918 networks, cloud metadata endpoints, loopback interfaces, or internal hostnames through the scanner.</li>
            <li>• Misrepresent {BRAND.name} grades as official security certifications, PCI-DSS attestations, or endorsements by payment networks or protocol authors.</li>
            <li>• Scrape or resell bulk telemetry datasets without an appropriate commercial license.</li>
          </ul>
        </section>

        <section className="rounded-2xl border border-slate-800 bg-[#0F172A] p-6">
          <h2 className="text-base font-semibold text-slate-100">
            3. Disclaimers &amp; Limitation of Liability
          </h2>
          <p className="mt-2">
            The service, reports, scoring rubric, and copy-paste remediation snippets are provided
            strictly &quot;AS IS&quot; and &quot;AS AVAILABLE&quot; without warranties of any kind,
            express or implied. Review and test every configuration snippet in a staging
            environment prior to production deployment. To the maximum extent permitted by law,
            aggregate liability for free utility usage is limited to zero ($0 USD), and for paid
            subscriptions to fees paid during the preceding 12 months.
          </p>
        </section>

        <section id="refund-policy" className="scroll-mt-24 rounded-2xl border border-slate-800 bg-[#0F172A] p-6">
          <h2 className="text-base font-semibold text-slate-100">
            4. Subscriptions, Paddle Merchant of Record &amp; {BRAND.legalEntity.refundWindowDays}-Day Refund Policy
          </h2>
          <p className="mt-2">
            Public on-demand scanning, remediation guides, CLI tooling, and domain opt-out remain
            free. Paid monitoring, agency, and API plans are billed on a recurring monthly or
            annual cycle. Our order process is conducted by our online reseller{" "}
            <strong>Paddle.com</strong>, which acts as the Merchant of Record for all paid
            orders, customer invoicing, payment processing, and applicable sales tax or VAT
            remittance.
          </p>
          <ul className="mt-3 space-y-2 text-slate-300">
            <li>
              • <strong>Cancellation:</strong> You may cancel any recurring subscription at any time
              prior to the next billing date; access continues through the end of the current paid
              billing period with no further charges.
            </li>
            <li>
              • <strong>Unconditional {BRAND.legalEntity.refundWindowDays}-Day Refund Policy:</strong>{" "}
              In full alignment with Paddle Buyer Terms, paid subscription purchases are eligible
              for a full refund within {BRAND.legalEntity.refundWindowDays} calendar days of
              transaction completion—no questions asked. To request a refund or billing assistance,
              contact Paddle Buyer Support using your order receipt link or email{" "}
              <a
                href={`mailto:${BRAND.emails.contact}`}
                className="font-mono text-cyan-300 underline hover:text-cyan-200"
              >
                {BRAND.emails.contact}
              </a>
              .
            </li>
          </ul>
        </section>

        <section className="rounded-2xl border border-slate-800 bg-[#0F172A] p-6">
          <h2 className="text-base font-semibold text-slate-100">
            5. Trademarks, Governing Law &amp; Domain Owner Rights
          </h2>
          <p className="mt-2">{LEGAL_COPY.sitewideFooterDisclaimer}</p>
          <p className="mt-3">
            These Terms are governed by the laws of the {BRAND.legalEntity.governingLaw}, without
            regard to conflict-of-law principles. Domain owners may request instant free exclusion
            or technical correction at{" "}
            <Link href="/opt-out" className="text-cyan-400 underline">
              /opt-out
            </Link>{" "}
            or by contacting{" "}
            <a
              href={`mailto:${BRAND.emails.legal}`}
              className="font-mono text-cyan-300 underline hover:text-cyan-200"
            >
              {BRAND.emails.legal}
            </a>{" "}
            (general support:{" "}
            <a
              href={`mailto:${BRAND.emails.contact}`}
              className="font-mono text-cyan-300 underline hover:text-cyan-200"
            >
              {BRAND.emails.contact}
            </a>
            , or visit{" "}
            <Link href="/support" className="text-cyan-400 underline">
              /support
            </Link>
            ).
          </p>
        </section>
      </div>
    </div>
  );
}
