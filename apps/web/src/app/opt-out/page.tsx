import type { Metadata } from "next";
import { BRAND } from "@checkoutlint/shared";
import { OptOutPortal } from "@/components/OptOutPortal";

export const metadata: Metadata = {
  title: "Domain Owner Opt-Out, De-Index & Dispute Portal",
  description: `Free self-service DNS TXT and .well-known domain exclusion (HTTP 410 Gone) and technical dispute resolution for ${BRAND.name}.`,
};

export default async function OptOutPage({
  searchParams,
}: {
  searchParams: Promise<{ domain?: string }>;
}) {
  const sp = await searchParams;
  const defaultDomain = typeof sp.domain === "string" ? sp.domain : "";

  return (
    <div className="mx-auto max-w-3xl px-4 py-12 sm:px-6">
      <div className="border-b border-slate-800 pb-6">
        <span className="font-mono text-xs uppercase tracking-wider text-cyan-400">
          100% Free Forever · Zero Account Required
        </span>
        <h1 className="mt-2 text-3xl font-bold tracking-tight text-slate-50">
          Domain Opt-Out &amp; Technical Dispute Portal
        </h1>
        <p className="mt-3 text-sm leading-relaxed text-slate-300">
          Domain owners can permanently exclude their hostname (or registrable root and all
          subdomains) from {BRAND.name} at any time. Verified opt-outs immediately purge cached
          telemetry, remove the domain from curated indexes, and serve{" "}
          <code className="font-mono text-slate-200">HTTP 410 Gone</code> with{" "}
          <code className="font-mono text-slate-200">X-Robots-Tag: noindex, nofollow</code>.
        </p>
      </div>

      <div className="mt-8">
        <OptOutPortal defaultDomain={defaultDomain} />
      </div>

      <div className="mt-8 rounded-2xl border border-slate-800 bg-[#0F172A] p-6 text-xs leading-relaxed text-slate-400">
        <h2 className="text-sm font-semibold text-slate-200">
          Human Verification &amp; Technical False-Positive Disputes (24-Hour SLA)
        </h2>
        <p className="mt-2">
          If you cannot add a DNS TXT record or wish to flag a subdomain checkout architecture or
          parser edge case, email{" "}
          <a
            href={`mailto:${BRAND.emails.legal}`}
            className="font-mono text-cyan-300 underline hover:text-cyan-200"
          >
            {BRAND.emails.legal}
          </a>{" "}
          or{" "}
          <a
            href={`mailto:${BRAND.emails.abuse}`}
            className="font-mono text-cyan-300 underline hover:text-cyan-200"
          >
            {BRAND.emails.abuse}
          </a>{" "}
          from a role-based email on the target domain (e.g., <code className="font-mono">security@</code>,{" "}
          <code className="font-mono">engineering@</code>, or{" "}
          <code className="font-mono">legal@</code>). All opt-outs, technical disputes, and
          re-scans are strictly free.
        </p>
      </div>
    </div>
  );
}
