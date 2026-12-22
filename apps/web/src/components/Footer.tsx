import Link from "next/link";
import { BRAND, LEGAL_COPY } from "@checkoutlint/shared";
import { ShieldCheck } from "lucide-react";

export function Footer() {
  return (
    <footer className="mt-20 border-t border-slate-800/80 bg-[#070A12]">
      <div className="mx-auto max-w-6xl px-4 py-12 sm:px-6">
        <div className="grid gap-8 md:grid-cols-4">
          <div className="md:col-span-2">
            <div className="flex items-center gap-2 text-slate-100">
              <ShieldCheck className="h-4 w-4 text-cyan-400" />
              <span className="font-semibold tracking-tight">{BRAND.name}</span>
              <span className="font-mono text-xs text-slate-500">Rubric v{BRAND.rubricVersion}</span>
            </div>
            <p className="mt-3 max-w-xl text-xs leading-relaxed text-slate-400">
              {LEGAL_COPY.sitewideFooterDisclaimer}
            </p>
            <p className="mt-3 font-mono text-[11px] text-slate-500">
              100% Passive HTTP GET/HEAD · Zero Tracking Cookies · Zero Pay-to-Play Scoring
            </p>
          </div>

          <div>
            <h3 className="text-xs font-semibold uppercase tracking-wider text-slate-300">
              Utility & Specs
            </h3>
            <ul className="mt-3 space-y-2 text-xs text-slate-400">
              <li>
                <Link href="/" className="hover:text-cyan-400">
                  1-Click Readiness Scanner
                </Link>
              </li>
              <li>
                <Link href="/leaderboard" className="hover:text-cyan-400">
                  Curated Adoption Index
                </Link>
              </li>
              <li>
                <Link href="/reports/state-of-agentic-commerce-2027" className="hover:text-cyan-400">
                  Open Benchmark Dataset (CC-BY-4.0)
                </Link>
              </li>
              <li>
                <Link href="/compare" className="hover:text-cyan-400">
                  Protocol &amp; Platform Comparisons
                </Link>
              </li>
              <li>
                <Link href="/protocols" className="hover:text-cyan-400">
                  Protocol Reference Library
                </Link>
              </li>
              <li>
                <Link href="/fixes" className="hover:text-cyan-400">
                  Copy-Paste Fix Guides
                </Link>
              </li>
              <li>
                <Link href="/badges" className="hover:text-cyan-400">
                  SVG Readiness Badges
                </Link>
              </li>
              <li>
                <Link href="/api-docs" className="hover:text-cyan-400">
                  REST API, CLI & MCP
                </Link>
              </li>
              <li>
                <a
                  href={BRAND.githubUrl}
                  target="_blank"
                  rel="noopener noreferrer"
                  className="hover:text-cyan-400"
                >
                  GitHub Repository (MIT)
                </a>
              </li>
              <li>
                <a
                  href={BRAND.npmUrl}
                  target="_blank"
                  rel="noopener noreferrer"
                  className="hover:text-cyan-400"
                >
                  npm CLI (checkoutlint)
                </a>
              </li>
              <li>
                <Link href="/pricing" className="hover:text-cyan-400">
                  Pricing &amp; Pro Monitoring
                </Link>
              </li>
              <li>
                <Link href="/login" className="hover:text-cyan-400">
                  Monitor Dashboard Login
                </Link>
              </li>
            </ul>
          </div>

          <div>
            <h3 className="text-xs font-semibold uppercase tracking-wider text-slate-300">
              Trust, Ethics &amp; Legal
            </h3>
            <ul className="mt-3 space-y-2 text-xs text-slate-400">
              <li>
                <Link href="/methodology" className="hover:text-cyan-400">
                  Open Methodology (v{BRAND.rubricVersion})
                </Link>
              </li>
              <li>
                <Link href="/bot" className="hover:text-cyan-400">
                  Bot Policy ({BRAND.botName})
                </Link>
              </li>
              <li>
                <Link href="/opt-out" className="hover:text-cyan-400">
                  Domain Opt-Out &amp; Dispute
                </Link>
              </li>
              <li>
                <Link href="/support" className="hover:text-cyan-400">
                  Support &amp; Contact Directory
                </Link>
              </li>
              <li>
                <Link href="/privacy" className="hover:text-cyan-400">
                  Privacy Policy &amp; Data Handling
                </Link>
              </li>
              <li>
                <Link href="/terms" className="hover:text-cyan-400">
                  Terms of Service &amp; Refund Policy
                </Link>
              </li>
              <li>
                <a href="/llms.txt" className="font-mono hover:text-cyan-400">
                  /llms.txt
                </a>
              </li>
            </ul>
          </div>
        </div>

        <div className="mt-8 flex flex-col items-start justify-between gap-2 border-t border-slate-800/70 pt-6 text-[11px] text-slate-500 sm:flex-row sm:items-center">
          <span>
            © {new Date().getUTCFullYear()} {BRAND.legalEntity.name} ({BRAND.name}) · Albuquerque, NM, USA. Independent public protocol readiness telemetry.
          </span>
          <span className="font-mono">
            Contact:{" "}
            <a href={`mailto:${BRAND.emails.contact}`} className="hover:text-cyan-400 underline">
              {BRAND.emails.contact}
            </a>{" "}
            ·{" "}
            <a href={`mailto:${BRAND.emails.legal}`} className="hover:text-cyan-400 underline">
              {BRAND.emails.legal}
            </a>{" "}
            ·{" "}
            <a href={`mailto:${BRAND.emails.abuse}`} className="hover:text-cyan-400 underline">
              {BRAND.emails.abuse}
            </a>
          </span>
        </div>
      </div>
    </footer>
  );
}
