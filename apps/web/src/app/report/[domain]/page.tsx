import type { Metadata } from "next";
import { headers } from "next/headers";
import Link from "next/link";
import { normalizeTarget, runDomainScan } from "@checkoutlint/scanner-core";
import { BRAND } from "@checkoutlint/shared";
import type { ScanResult } from "@checkoutlint/shared";
import { fetchOrRunReportFromScanner } from "@/lib/cf-bridge";
import {
  getCachedScan,
  isCuratedTier1Domain,
  isOptedOutLocal,
  setCachedScan,
} from "@/lib/curated-store";
import { ReportView } from "@/components/ReportView";
import { AlertCircle, ArrowLeft } from "lucide-react";

export const dynamic = "force-dynamic";

async function loadOrScanDomain(rawDomain: string): Promise<{
  hostname: string;
  scan: ScanResult | null;
  optedOut: boolean;
  error: string | null;
}> {
  let target;
  try {
    target = normalizeTarget(decodeURIComponent(rawDomain));
  } catch (err) {
    return {
      hostname: rawDomain,
      scan: null,
      optedOut: false,
      error: err instanceof Error ? err.message : "Invalid domain name.",
    };
  }

  // On Cloudflare Workers, read/execute via zero-hop SCANNER_SERVICE (D1 + 24h KV cache)
  const reqHeaders = await headers();
  const clientIp =
    reqHeaders.get("cf-connecting-ip") ??
    reqHeaders.get("x-forwarded-for")?.split(",")[0]?.trim() ??
    null;
  const cfResult = await fetchOrRunReportFromScanner(target.canonicalHost, clientIp);
  if (cfResult) {
    return { hostname: target.canonicalHost, ...cfResult };
  }

  if (isOptedOutLocal(target.canonicalHost, target.etldPlusOne)) {
    return {
      hostname: target.canonicalHost,
      scan: null,
      optedOut: true,
      error: "This domain has opted out of CheckoutLint public reporting.",
    };
  }

  const cached = getCachedScan(target.canonicalHost);
  if (cached) {
    return { hostname: target.canonicalHost, scan: cached, optedOut: false, error: null };
  }

  try {
    const result = await runDomainScan(target.canonicalHost, {
      mode: "on_demand",
      optOutChecker: async (h, r) => isOptedOutLocal(h, r),
    });
    setCachedScan(result);
    return { hostname: target.canonicalHost, scan: result, optedOut: false, error: null };
  } catch (err) {
    return {
      hostname: target.canonicalHost,
      scan: null,
      optedOut: false,
      error: err instanceof Error ? err.message : "Unable to scan target domain.",
    };
  }
}

export async function generateMetadata({
  params,
}: {
  params: Promise<{ domain: string }>;
}): Promise<Metadata> {
  const { domain: rawDomain } = await params;
  let canonical = decodeURIComponent(rawDomain).toLowerCase();
  try {
    canonical = normalizeTarget(canonical).canonicalHost;
  } catch {
    return {
      title: "Invalid Domain",
      robots: { index: false, follow: false },
    };
  }

  if (isOptedOutLocal(canonical)) {
    return {
      title: `Report Unavailable`,
      robots: { index: false, follow: false },
    };
  }

  const cached = getCachedScan(canonical);
  const signalCount = cached ? cached.checks.length + cached.crawlerMatrix.length : 0;

  // 5-Gate Tier-1 SEO Crawl-Budget Shield (Spec 03 §1.2)
  const isIndexable =
    isCuratedTier1Domain(canonical) &&
    !isOptedOutLocal(canonical) &&
    (!cached || (!cached.wafActive && signalCount >= 15));

  const gradeText = cached ? cached.scores.combinedGrade : "Live Audit";
  const title = isIndexable
    ? `${canonical} Checkout & Agentic Readiness (${gradeText}) — Apple Pay, UCP & ACP`
    : `${canonical} Live Readiness Report`;

  const description = cached
    ? `Public endpoint telemetry for ${canonical}: Grade ${cached.scores.combinedGrade} (Rubric v${cached.rubricVersion}). Passive checks across Apple Pay .well-known, Checkout CSP, Schema.org, Google UCP, Stripe ACP, A2A v1.0, and AI bots.`
    : `On-demand passive checkout, wallet, and agentic commerce protocol readiness report for ${canonical}.`;

  return {
    title,
    description,
    alternates: {
      canonical: `${BRAND.origin}/report/${encodeURIComponent(canonical)}`,
    },
    robots: isIndexable
      ? {
          index: true,
          follow: true,
          googleBot: {
            index: true,
            follow: true,
            "max-image-preview": "large",
            "max-snippet": -1,
          },
        }
      : {
          index: false,
          follow: true,
        },
    openGraph: {
      title,
      description,
      url: `${BRAND.origin}/report/${encodeURIComponent(canonical)}`,
      siteName: BRAND.name,
      type: "article",
      images: [
        {
          url: `${BRAND.origin}/api/og/${encodeURIComponent(canonical)}`,
          width: 1200,
          height: 630,
          alt: `${canonical} ${BRAND.name} Public Protocol Readiness Scorecard (${gradeText})`,
        },
      ],
    },
    twitter: {
      card: "summary_large_image",
      title,
      description,
      images: [`${BRAND.origin}/api/og/${encodeURIComponent(canonical)}`],
    },
  };
}

export default async function DomainReportPage({
  params,
}: {
  params: Promise<{ domain: string }>;
}) {
  const { domain: rawDomain } = await params;
  const { hostname, scan, optedOut, error } = await loadOrScanDomain(rawDomain);

  if (optedOut) {
    return (
      <div className="mx-auto max-w-2xl px-4 py-20 text-center sm:px-6">
        <div className="rounded-2xl border border-slate-800 bg-[#0F172A] p-8">
          <h1 className="font-mono text-xl font-bold text-slate-100">{hostname}</h1>
          <p className="mt-3 text-sm text-slate-400">
            This domain has opted out of public reporting via verified domain control (HTTP 410).
          </p>
          <Link
            href="/"
            className="mt-6 inline-flex items-center gap-1.5 rounded-xl border border-slate-700 px-4 py-2 text-xs font-medium text-slate-200 hover:border-cyan-500"
          >
            <ArrowLeft className="h-3.5 w-3.5" />
            <span>Back to Scanner</span>
          </Link>
        </div>
      </div>
    );
  }

  if (!scan) {
    return (
      <div className="mx-auto max-w-2xl px-4 py-20 sm:px-6">
        <div className="rounded-2xl border border-amber-500/35 bg-amber-500/5 p-8">
          <div className="flex items-center gap-2 text-amber-300">
            <AlertCircle className="h-5 w-5" />
            <h1 className="font-mono text-lg font-bold">Scan Notice for {hostname}</h1>
          </div>
          <p className="mt-3 text-sm leading-relaxed text-slate-300">
            {error ?? "Unable to complete passive public endpoint inspection for this domain."}
          </p>
          <p className="mt-2 text-xs text-slate-400">
            Per our ethical scanning policy, CheckoutLint respects explicit{" "}
            <code className="font-mono">robots.txt</code> directives, private-network SSRF
            boundaries, and domain opt-out rules without bypass attempts.
          </p>
          <div className="mt-6 flex gap-3">
            <Link
              href="/"
              className="inline-flex items-center gap-1.5 rounded-xl bg-cyan-500 px-4 py-2 text-xs font-semibold text-slate-950 hover:bg-cyan-400"
            >
              <ArrowLeft className="h-3.5 w-3.5" />
              <span>Scan Another Domain</span>
            </Link>
            <Link
              href="/bot"
              className="inline-flex items-center gap-1.5 rounded-xl border border-slate-700 px-4 py-2 text-xs font-medium text-slate-200 hover:border-slate-600"
            >
              <span>Read Bot Policy</span>
            </Link>
          </div>
        </div>
      </div>
    );
  }

  const isTier1 = isCuratedTier1Domain(scan.hostname);
  return <ReportView initialScan={scan} isTier1Curated={isTier1} />;
}
