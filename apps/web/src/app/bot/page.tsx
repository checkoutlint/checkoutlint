import type { Metadata } from "next";
import Link from "next/link";
import { BRAND } from "@checkoutlint/shared";

export const metadata: Metadata = {
  title: `Bot & Ethical Scanning Policy (${BRAND.botName})`,
  description: `Official User-Agent identity, passive <= 12 request limit, robots.txt opt-out snippet, and abuse contact for ${BRAND.botName}.`,
};

export default function BotPolicyPage() {
  return (
    <div className="mx-auto max-w-4xl px-4 py-12 sm:px-6">
      <div className="border-b border-slate-800 pb-6">
        <span className="font-mono text-xs uppercase tracking-wider text-cyan-400">
          Transparent Crawler Identity
        </span>
        <h1 className="mt-2 text-3xl font-bold tracking-tight text-slate-50">
          {BRAND.botName} Policy &amp; Ethical Scanning Commitments
        </h1>
        <p className="mt-3 text-sm leading-relaxed text-slate-300">
          {BRAND.name} operates a strictly passive, transparent HTTP protocol inspector designed to
          help merchants and engineers verify checkout and agentic commerce configurations safely.
        </p>
      </div>

      <div className="mt-8 space-y-6">
        <section className="rounded-2xl border border-slate-800 bg-[#0F172A] p-6">
          <h2 className="text-base font-semibold text-slate-100">Official User-Agent String</h2>
          <pre className="mt-3 overflow-x-auto rounded-xl border border-slate-800 bg-slate-950 p-4 font-mono text-xs text-cyan-300">
            <code>{BRAND.botUserAgent}</code>
          </pre>
        </section>

        <section className="rounded-2xl border border-slate-800 bg-[#0F172A] p-6">
          <h2 className="text-base font-semibold text-slate-100">Hard Technical Guardrails</h2>
          <ul className="mt-3 space-y-2 text-sm text-slate-300">
            <li>• <strong>Read-Only HTTP Methods:</strong> Strictly unauthenticated <code className="font-mono">GET</code> and <code className="font-mono">HEAD</code> requests on ports 80 and 443. Zero <code className="font-mono">POST</code>, form submissions, cart mutations, or credential checks.</li>
            <li>• <strong>Strict Request Cap:</strong> Maximum 12 logical public endpoint probes per scan, bounded by tight response-size ceilings and an 8-second on-demand deadline.</li>
            <li>• <strong>Zero WAF / CAPTCHA Bypass:</strong> Upon encountering HTTP 403, 429, 503, or any edge bot challenge, {BRAND.botName} halts remaining probes immediately and assigns neutral <code className="font-mono">N/A</code>.</li>
            <li>• <strong>Global Caching &amp; Throttling:</strong> Results are cached for 24 hours; manual re-scans are capped to 1 per hostname every 10 minutes.</li>
            <li>• <strong>Batch Crawl Politeness:</strong> Curated benchmark refreshes run with concurrency 1 per origin, minimum 500ms spacing, and full RFC 9309 <code className="font-mono">robots.txt</code> compliance.</li>
          </ul>
        </section>

        <section className="rounded-2xl border border-slate-800 bg-[#0F172A] p-6">
          <h2 className="text-base font-semibold text-slate-100">
            How to Opt Out via <code className="font-mono">robots.txt</code>
          </h2>
          <p className="mt-2 text-xs text-slate-400">
            Adding the snippet below immediately prevents both automated benchmark scans and
            on-demand scans of your origin:
          </p>
          <pre className="mt-3 overflow-x-auto rounded-xl border border-slate-800 bg-slate-950 p-4 font-mono text-xs text-emerald-300">
            <code>{`User-agent: ${BRAND.botName}
Disallow: /`}</code>
          </pre>
          <p className="mt-4 text-xs text-slate-400">
            To also purge existing cached snapshots and return <code className="font-mono">HTTP 410 Gone</code>,
            use our instant free{" "}
            <Link href="/opt-out" className="text-cyan-400 underline">
              Domain Opt-Out Portal
            </Link>{" "}
            or email{" "}
            <a
              href={`mailto:${BRAND.emails.abuse}`}
              className="font-mono text-cyan-300 underline hover:text-cyan-200"
            >
              {BRAND.emails.abuse}
            </a>{" "}
            (24-hour SLA).
          </p>
        </section>
      </div>
    </div>
  );
}
