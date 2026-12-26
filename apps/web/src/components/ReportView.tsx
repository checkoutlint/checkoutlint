"use client";

import { useEffect, useState } from "react";
import Link from "next/link";
import { BRAND, formatGuardrailReason, formatTrackPointsBadge, LEGAL_COPY } from "@checkoutlint/shared";
import type { CheckResult, FixRecommendation, ScanResult } from "@checkoutlint/shared";
import { buildAgentFixPrompt, buildSocialShareCopy } from "@/lib/prompt-generator";
import { buildWhiteLabelAuditHtml } from "@/lib/white-label-pdf";
import { FixDrawer } from "./FixDrawer";
import { getGradePalette, RadialGauge } from "./RadialGauge";
import {
  AlertTriangle,
  Bot,
  Check,
  CheckCircle2,
  ChevronDown,
  ChevronUp,
  Clipboard,
  Code2,
  CreditCard,
  Download,
  FileText,
  Info,
  Loader2,
  RefreshCw,
  Scale,
  Share2,
  ShieldAlert,
  ShieldCheck,
  Sparkles,
  Terminal,
  X,
} from "lucide-react";

interface ReportViewProps {
  initialScan: ScanResult;
  isTier1Curated: boolean;
}

type ActiveTab = "checkout" | "agentic" | "bots" | "telemetry";

function statusPill(status: CheckResult["status"]) {
  switch (status) {
    case "pass":
      return {
        label: "Observed Valid",
        classes: "border-emerald-500/30 bg-emerald-500/10 text-emerald-300",
        Icon: CheckCircle2,
      };
    case "warn":
      return {
        label: "Advisory",
        classes: "border-amber-500/30 bg-amber-500/10 text-amber-300",
        Icon: AlertTriangle,
      };
    case "fail":
      return {
        label: "Gap Observed",
        classes: "border-rose-500/30 bg-rose-500/10 text-rose-300",
        Icon: ShieldAlert,
      };
    case "not_passively_verifiable":
      return {
        label: "Not Passively Verifiable",
        classes: "border-indigo-500/30 bg-indigo-500/10 text-indigo-300",
        Icon: Info,
      };
    default:
      return {
        label: "Informational",
        classes: "border-slate-700 bg-slate-800/80 text-slate-300",
        Icon: Info,
      };
  }
}

export function ReportView({ initialScan, isTier1Curated }: ReportViewProps) {
  const [scan, setScan] = useState<ScanResult>(initialScan);
  const [activeTab, setActiveTab] = useState<ActiveTab>("checkout");
  const [expandedChecks, setExpandedChecks] = useState<Record<string, boolean>>({});
  const [drawerFix, setDrawerFix] = useState<FixRecommendation | null>(null);
  const [rescanning, setRescanning] = useState(false);
  const [rescanMessage, setRescanMessage] = useState<string | null>(null);
  const [showShareModal, setShowShareModal] = useState(false);
  const [ogLoaded, setOgLoaded] = useState(false);
  const [showBadgeModal, setShowBadgeModal] = useState(false);
  const [showPdfPreviewModal, setShowPdfPreviewModal] = useState(false);
  const [previewAgencyName, setPreviewAgencyName] = useState("Your Agency Name");
  const [badgeTrack, setBadgeTrack] = useState<"combined" | "checkout" | "agentic">("combined");
  const [badgeTheme, setBadgeTheme] = useState<"dark" | "light">("dark");
  const [copiedId, setCopiedId] = useState<string | null>(null);

  useEffect(() => {
    if (typeof window !== "undefined" && window.location.hash === "#pdf-preview") {
      setShowPdfPreviewModal(true);
    }
  }, []);

  useEffect(() => {
    if (!showShareModal && !showBadgeModal && !showPdfPreviewModal) return;
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === "Escape") {
        setShowShareModal(false);
        setShowBadgeModal(false);
        setShowPdfPreviewModal(false);
      }
    };
    window.addEventListener("keydown", onKeyDown);
    return () => window.removeEventListener("keydown", onKeyDown);
  }, [showShareModal, showBadgeModal, showPdfPreviewModal]);

  async function copyValue(id: string, text: string) {
    try {
      await navigator.clipboard.writeText(text);
      setCopiedId(id);
      setTimeout(() => setCopiedId(null), 2000);
    } catch {
      // Clipboard unavailable
    }
  }

  async function handleRescan() {
    setRescanning(true);
    setRescanMessage(null);
    try {
      const res = await fetch(`/api/v1/rescan/${encodeURIComponent(scan.hostname)}`, {
        method: "POST",
      });
      const data = (await res.json()) as { result?: ScanResult; message?: string };
      if (!res.ok || !data.result) {
        setRescanMessage(data.message ?? `Re-scan unavailable (HTTP ${res.status}).`);
      } else {
        setScan(data.result);
        setRescanMessage(`Updated live snapshot at ${data.result.scannedAt}.`);
      }
    } catch {
      setRescanMessage("Unable to complete live re-scan right now.");
    } finally {
      setRescanning(false);
    }
  }

  function downloadRawJson() {
    const blob = new Blob([JSON.stringify(scan, null, 2)], { type: "application/json" });
    const url = URL.createObjectURL(blob);
    const a = document.createElement("a");
    a.href = url;
    a.download = `checkoutlint-${scan.hostname}-${scan.scannedAt.slice(0, 10)}.json`;
    a.click();
    URL.revokeObjectURL(url);
  }

  const toggleEvidence = (checkId: string) => {
    setExpandedChecks((prev) => ({ ...prev, [checkId]: !prev[checkId] }));
  };

  const trackAChecks = scan.checks.filter((c) => c.pillar === "pillar_1_live_checkout");
  const pillar2Checks = scan.checks.filter((c) => c.pillar === "pillar_2_agentic_protocols");
  const pillar3Checks = scan.checks.filter((c) => c.pillar === "pillar_3_ai_crawlers_licensing");
  const trackBNotObserved = [...pillar2Checks, ...pillar3Checks].filter(
    (c) => c.status === "info" && c.maxScore > 0 && c.score < c.maxScore
  ).length;
  const guardrailHumanText = formatGuardrailReason(scan.scores.guardrailTriggered);
  const pluralize = (n: number, singular: string, plural: string) =>
    `${n} ${n === 1 ? singular : plural}`;

  const searchBots = scan.crawlerMatrix.filter(
    (c) => c.bucket === "ai_search_shopping" || c.bucket === "ai_live_user"
  );
  const trainingBots = scan.crawlerMatrix.filter((c) => c.bucket === "ai_training_opt_out");

  // Defensive normalization for cached D1 snapshots generated prior to rubric copy & Apple Pay 404 fix split
  const applePayCheckRaw = scan.checks.find((c) => c.id === "P1_APPLE_PAY_DOMAIN");
  const isApplePay404OrMissing = Boolean(
    applePayCheckRaw &&
      applePayCheckRaw.status === "fail" &&
      applePayCheckRaw.evidence.some((e) => /HTTP 404|SPA|HTML/i.test(e.value))
  );

  const TRACK_BY_FIX_ID: Record<string, "track_a_checkout_hygiene" | "track_b_agentic_readiness"> = {
    FIX_APPLE_PAY_UPLOAD_MISSING: "track_a_checkout_hygiene",
    FIX_APPLE_PAY_REDIRECT_PARITY: "track_a_checkout_hygiene",
    FIX_CF_WAF_APPLE_PAY: "track_a_checkout_hygiene",
    FIX_NGINX_VERCEL_APPLE_PAY_HEADERS: "track_a_checkout_hygiene",
    FIX_COMMERCE_JSON_LD: "track_a_checkout_hygiene",
    FIX_GOOGLE_UCP_MANIFEST: "track_b_agentic_readiness",
    FIX_STRIPE_OPENAI_ACP_MANIFEST: "track_b_agentic_readiness",
    FIX_ROBOTS_AI_SEARCH_VS_TRAINING: "track_b_agentic_readiness",
    FIX_W3C_TDMREP: "track_b_agentic_readiness",
    FIX_LLMS_TXT: "track_b_agentic_readiness",
  };

  const normalizeFix = (fix: FixRecommendation): FixRecommendation => {
    if (isApplePay404OrMissing && fix.fixId === "FIX_CF_WAF_APPLE_PAY") {
      return {
        ...fix,
        fixId: "FIX_APPLE_PAY_UPLOAD_MISSING",
        track: "track_a_checkout_hygiene",
        title: "Upload Missing Apple Pay Domain Verification File (/.well-known)",
        impactSummary:
          "Publishes the extensionless Apple Pay domain association file with HTTP 200 OK so Safari and WebKit browsers can render Apple Pay express checkout on your origin.",
        platforms: ["shopify", "vercel", "nginx", "cloudflare", "generic"],
      };
    }
    if (!fix.track && TRACK_BY_FIX_ID[fix.fixId]) {
      return { ...fix, track: TRACK_BY_FIX_ID[fix.fixId] };
    }
    return fix;
  };

  const normalizeCheck = (check: CheckResult): CheckResult => {
    let summary = check.summary;
    if (check.id === "P3_ROBOTS_AI_CRAWLERS" && searchBots.length > 0) {
      summary = summary.replace(/All \d+ primary AI Search/, `All ${searchBots.length} primary AI Search`);
    }
    const remediation = check.remediation ? normalizeFix(check.remediation) : undefined;
    return { ...check, summary, remediation };
  };

  const normalizedChecks = scan.checks.map(normalizeCheck);
  const normalizedTopFixes = scan.topFixes.map(normalizeFix);
  const trackAChecksNorm = normalizedChecks.filter((c) => c.pillar === "pillar_1_live_checkout");
  const pillar2ChecksNorm = normalizedChecks.filter((c) => c.pillar === "pillar_2_agentic_protocols");
  const pillar3ChecksNorm = normalizedChecks.filter((c) => c.pillar === "pillar_3_ai_crawlers_licensing");

  const combinedPalette = getGradePalette(scan.scores.combinedGrade);
  const badgePreviewSrc = `/api/badge/${encodeURIComponent(scan.hostname)}.svg?track=${badgeTrack}&theme=${badgeTheme}`;
  const badgeHtmlSnippet = `<a href="${BRAND.origin}/report/${encodeURIComponent(scan.hostname)}" rel="noopener nofollow" target="_blank" title="View public checkout and agentic protocol telemetry for ${scan.hostname} on ${BRAND.name}">\n  <img src="${BRAND.origin}/api/badge/${encodeURIComponent(scan.hostname)}.svg?track=${badgeTrack}&theme=${badgeTheme}" alt="${scan.hostname} ${BRAND.name} Public Readiness Grade" width="240" height="28" loading="lazy" />\n</a>`;

  const renderCheckCard = (check: CheckResult) => {
    const pill = statusPill(check.status);
    const PillIcon = pill.Icon;
    const isExpanded = Boolean(expandedChecks[check.id]);
    const curlTarget = check.evidence.find((e) => e.url)?.url ?? scan.canonicalUrl;

    return (
      <div
        key={check.id}
        className="rounded-xl border border-slate-800/90 bg-[#0F172A] transition hover:border-slate-700"
      >
        <div className="p-4 sm:p-5">
          <div className="flex flex-col justify-between gap-3 sm:flex-row sm:items-start">
            <div className="space-y-1.5">
              <div className="flex flex-wrap items-center gap-2">
                <span
                  className={`inline-flex items-center gap-1 rounded-md border px-2 py-0.5 font-mono text-[11px] font-medium ${pill.classes}`}
                >
                  <PillIcon className="h-3 w-3" />
                  {pill.label}
                </span>
                <span className="font-mono text-[11px] text-slate-500">{check.id}</span>
              </div>
              <h3 className="text-base font-semibold text-slate-100">{check.title}</h3>
              <p className="text-sm text-slate-400">{check.summary}</p>
            </div>

            <div className="flex shrink-0 items-center gap-3 sm:flex-col sm:items-end">
              <span className="font-mono text-sm font-bold text-slate-200 tabular-nums">
                {check.maxScore > 0 ? `${check.score} / ${check.maxScore}` : "0 pts"}
              </span>
              <div className="flex items-center gap-2">
                <button
                  type="button"
                  onClick={() => toggleEvidence(check.id)}
                  className="inline-flex items-center gap-1 rounded-lg border border-slate-800 bg-slate-900 px-2.5 py-1.5 text-xs font-medium text-slate-300 transition hover:border-slate-700 hover:text-white"
                >
                  <span>{isExpanded ? "Hide Evidence" : "Raw Evidence"}</span>
                  {isExpanded ? (
                    <ChevronUp className="h-3.5 w-3.5" />
                  ) : (
                    <ChevronDown className="h-3.5 w-3.5" />
                  )}
                </button>
                {check.remediation && (
                  <button
                    type="button"
                    onClick={() => setDrawerFix(check.remediation!)}
                    className="inline-flex items-center gap-1 rounded-lg border border-cyan-500/40 bg-cyan-500/10 px-2.5 py-1.5 text-xs font-medium text-cyan-300 transition hover:bg-cyan-500/20"
                  >
                    <Code2 className="h-3.5 w-3.5" />
                    <span>Copy-Paste Fix</span>
                  </button>
                )}
              </div>
            </div>
          </div>
        </div>

        {/* Expandable Raw Evidence Drawer (Milkovich verifiable facts safe harbor) */}
        {isExpanded && (
          <div className="border-t border-slate-800 bg-[#080C17] px-4 py-4 sm:px-5">
            <div className="flex flex-wrap items-center justify-between gap-2">
              <span className="font-mono text-[11px] font-semibold uppercase tracking-wider text-slate-400">
                Observed Technical Evidence (Passive Snapshot)
              </span>
              <span className="font-mono text-[11px] text-slate-500">
                UTC: {scan.scannedAt}
              </span>
            </div>
            <p className="mt-2 text-xs leading-relaxed text-slate-300">{check.details}</p>

            {check.evidence.length > 0 && (
              <dl className="mt-3 grid gap-2 rounded-lg border border-slate-800/80 bg-[#0B1120] p-3 font-mono text-xs">
                {check.evidence.map((ev, idx) => (
                  <div
                    key={`${ev.label}-${idx}`}
                    className="grid gap-1 border-b border-slate-800/50 pb-2 last:border-b-0 last:pb-0 sm:grid-cols-4"
                  >
                    <dt className="text-slate-500">{ev.label}</dt>
                    <dd className="break-all text-slate-200 sm:col-span-3">
                      {ev.value}
                      {ev.url && (
                        <div className="mt-0.5 text-[11px] text-slate-500">{ev.url}</div>
                      )}
                      {ev.snippet && (
                        <pre className="mt-1.5 overflow-x-auto rounded bg-slate-950 p-2 text-[11px] text-slate-400">
                          {ev.snippet}
                        </pre>
                      )}
                    </dd>
                  </div>
                ))}
              </dl>
            )}

            <div className="mt-3 flex flex-wrap items-center justify-between gap-2 rounded-lg border border-slate-800 bg-slate-950 px-3 py-2 font-mono text-[11px] text-slate-400">
              <span className="truncate">curl -i --max-redirs 0 &quot;{curlTarget}&quot;</span>
              <button
                type="button"
                onClick={() =>
                  void copyValue(`curl-${check.id}`, `curl -i --max-redirs 0 "${curlTarget}"`)
                }
                className="inline-flex shrink-0 items-center gap-1 rounded border border-slate-700 px-2 py-0.5 text-slate-300 hover:border-cyan-500/50 hover:text-cyan-300"
              >
                {copiedId === `curl-${check.id}` ? (
                  <>
                    <Check className="h-3 w-3 text-emerald-400" />
                    <span>Copied</span>
                  </>
                ) : (
                  <>
                    <Clipboard className="h-3 w-3" />
                    <span>Copy curl</span>
                  </>
                )}
              </button>
            </div>
          </div>
        )}
      </div>
    );
  };

  return (
    <div className="mx-auto max-w-6xl px-4 py-8 sm:px-6">
      {/* Top Report Header */}
      <div className="rounded-2xl border border-slate-800 bg-[#0F172A] p-5 sm:p-6">
        <div className="flex flex-col justify-between gap-4 lg:flex-row lg:items-center">
          <div>
            <div className="flex flex-wrap items-center gap-2">
              <h1 className="font-mono text-2xl font-bold tracking-tight text-slate-50 sm:text-3xl">
                {scan.hostname}
              </h1>
              <span className="rounded-md border border-slate-700 bg-slate-900 px-2.5 py-0.5 font-mono text-xs capitalize text-slate-300">
                {scan.signals.detectedPlatform.replace("_", " ")}
              </span>
              {scan.signals.cdnOrWaf !== "unknown" && (
                <span className="rounded-md border border-slate-700 bg-slate-900 px-2.5 py-0.5 font-mono text-xs capitalize text-slate-300">
                  Edge: {scan.signals.cdnOrWaf}
                </span>
              )}
              <span className="rounded-md border border-slate-800 bg-slate-950 px-2 py-0.5 font-mono text-[11px] text-slate-400">
                {isTier1Curated ? "Curated Index" : "On-Demand (noindex)"}
              </span>
            </div>
            <p className="mt-2 font-mono text-xs text-slate-400 tabular-nums">
              Observed: {scan.scannedAt} · Rubric v{scan.rubricVersion} · {scan.probes.length} passive
              probes ·{" "}
              <span className="whitespace-nowrap">
                {(scan.totalBytesTransferred / 1024).toFixed(1)} KB
              </span>{" "}
              · <span className="whitespace-nowrap">{(scan.durationMs / 1000).toFixed(2)}s</span>
            </p>
          </div>

          <div className="flex flex-wrap items-center gap-2 lg:flex-nowrap lg:shrink-0">
            <button
              type="button"
              disabled={rescanning}
              onClick={() => void handleRescan()}
              className="inline-flex shrink-0 items-center gap-1.5 whitespace-nowrap rounded-lg border border-cyan-500/40 bg-cyan-500/10 px-3 py-1.5 text-xs font-semibold text-cyan-300 transition hover:bg-cyan-500/20 disabled:opacity-50"
            >
              {rescanning ? (
                <Loader2 className="h-3.5 w-3.5 animate-spin" />
              ) : (
                <RefreshCw className="h-3.5 w-3.5" />
              )}
              <span>Re-scan</span>
            </button>
            <button
              type="button"
              onClick={() => {
                setOgLoaded(false);
                setShowShareModal(true);
              }}
              className="inline-flex shrink-0 items-center gap-1.5 whitespace-nowrap rounded-lg border border-slate-700 bg-slate-900 px-3 py-1.5 text-xs font-medium text-slate-200 transition hover:border-slate-600 hover:text-white"
            >
              <Share2 className="h-3.5 w-3.5" />
              <span>Share</span>
            </button>
            <button
              type="button"
              onClick={() => setShowBadgeModal(true)}
              className="inline-flex shrink-0 items-center gap-1.5 whitespace-nowrap rounded-lg border border-slate-700 bg-slate-900 px-3 py-1.5 text-xs font-medium text-slate-200 transition hover:border-slate-600 hover:text-white"
            >
              <Code2 className="h-3.5 w-3.5" />
              <span>Embed Badge</span>
            </button>
            <Link
              href={`/opt-out?domain=${encodeURIComponent(scan.hostname)}`}
              className="inline-flex shrink-0 items-center gap-1.5 whitespace-nowrap rounded-lg border border-slate-800 px-2.5 py-1.5 text-xs font-medium text-slate-400 transition hover:border-slate-700 hover:text-slate-200"
            >
              <span>Opt-Out</span>
            </Link>
          </div>
        </div>

        {rescanMessage && (
          <div className="mt-4 rounded-lg border border-slate-700 bg-slate-900/90 px-3.5 py-2 font-mono text-xs text-slate-300">
            {rescanMessage}
          </div>
        )}
      </div>

      {/* Non-Storefront / External Checkout Origin Context Banner */}
      {!scan.wafActive &&
        scan.signals.detectedPlatform === "unknown" &&
        scan.signals.detectedWallets.length === 0 &&
        !scan.signals.protocols.applePayDomainVerified &&
        !scan.signals.schemaOrg.hasProduct && (
          <div className="mt-6 flex items-start gap-3 rounded-xl border border-slate-700/80 bg-slate-900/70 px-4 py-3.5 text-xs text-slate-300">
            <Info className="mt-0.5 h-4 w-4 shrink-0 text-cyan-400" />
            <p className="leading-relaxed">
              <strong className="text-slate-100">
                Non-Storefront or Hosted-Subdomain Checkout Context:
              </strong>{" "}
              No consumer storefront platform, client-side wallet SDK, Product JSON-LD, or Apple Pay
              verification file was observed on{" "}
              <code className="font-mono text-slate-200">{scan.hostname}</code>. Track A evaluates
              storefront checkout origins directly—B2B SaaS marketing sites or headless stores that
              delegate checkout to a separate subdomain (e.g.{" "}
              <code className="font-mono text-slate-200">checkout.{scan.hostname}</code> or{" "}
              <code className="font-mono text-slate-200">shop.app</code>) naturally score lower on
              Track A.
            </p>
          </div>
        )}

      {/* Special State: Edge WAF Neutrality (N/A — NEVER red F!) */}
      {scan.wafActive ? (
        <div className="mt-6 rounded-2xl border border-indigo-500/35 bg-indigo-500/5 p-6 sm:p-8">
          <div className="flex flex-col items-start gap-6 md:flex-row md:items-center">
            <RadialGauge grade="N/A" score={null} subtitle="Edge WAF" />
            <div className="space-y-3">
              <div className="inline-flex items-center gap-2 rounded-full border border-indigo-500/35 bg-indigo-500/15 px-3 py-1 font-mono text-xs text-indigo-300">
                <ShieldCheck className="h-3.5 w-3.5" />
                <span>{LEGAL_COPY.wafNeutralityLabel}</span>
              </div>
              <h2 className="text-xl font-bold text-slate-100">
                Grade: N/A — Edge WAF Active (Not Evaluated)
              </h2>
              <p className="max-w-3xl text-sm leading-relaxed text-slate-300">
                {LEGAL_COPY.wafNeutralitySummary}
              </p>
              <ul className="space-y-1.5 text-xs text-slate-400">
                <li>
                  • <strong className="text-slate-200">Why N/A (not F):</strong> Bot protection
                  shields storefronts from automated scraping and does not imply degraded browser
                  checkout performance.
                </li>
                <li>
                  • <strong className="text-slate-200">Agentic Commerce Note:</strong>{" "}
                  Unauthenticated AI shopping crawlers may encounter similar challenges unless
                  verified-bot or RFC 9421 Web Bot Auth rules are configured.
                </li>
              </ul>
              <div className="pt-1">
                <Link
                  href="/fixes/apple-pay-domain-verification-failed"
                  className="inline-flex items-center gap-1.5 rounded-lg border border-indigo-400/40 bg-indigo-500/10 px-3.5 py-2 text-xs font-semibold text-indigo-200 hover:bg-indigo-500/20"
                >
                  <span>View Edge WAF .well-known Allowlist Guide →</span>
                </Link>
              </div>
            </div>
          </div>
        </div>
      ) : (
        /* Dual-Track Scorecard Hero */
        <div className="mt-6 grid gap-4 lg:grid-cols-3">
          {/* Combined Grade */}
          <div className="flex flex-col items-center justify-between rounded-2xl border border-slate-800 bg-[#0F172A] p-6 text-center">
            <span className="font-mono text-xs uppercase tracking-wider text-slate-400">
              Combined Readiness Grade
            </span>
            <div className="my-4">
              <RadialGauge grade={scan.scores.combinedGrade} score={scan.scores.combined} size={148} />
            </div>
            <span
              className={`rounded-full border px-3 py-1 text-xs font-semibold ${combinedPalette.pill}`}
            >
              {scan.scores.readinessLabel}
            </span>
            {guardrailHumanText && (
              <p className="mt-2 text-[11px] text-amber-300">{guardrailHumanText}</p>
            )}
          </div>

          {/* Track A: 65% Weight */}
          <div className="flex flex-col items-center justify-between rounded-2xl border border-slate-800 bg-[#0F172A] p-6 text-center">
            <div>
              <span className="font-mono text-xs uppercase tracking-wider text-cyan-400">
                Track A · 65% Weight
              </span>
              <h2 className="mt-1 text-sm font-semibold text-slate-100">
                Live Checkout &amp; Wallet Hygiene
              </h2>
            </div>
            <div className="my-4">
              <RadialGauge
                grade={scan.scores.trackA.grade}
                score={scan.scores.trackA.score}
                size={132}
              />
            </div>
            <div className="flex flex-wrap items-center justify-center gap-x-2.5 gap-y-1 font-mono text-xs text-slate-400 tabular-nums">
              <span className="text-emerald-400">{scan.scores.trackA.passedCount} passed</span>
              <span>·</span>
              <span className="text-amber-400">
                {pluralize(scan.scores.trackA.warnCount, "advisory", "advisories")}
              </span>
              <span>·</span>
              <span className="text-rose-400">
                {pluralize(scan.scores.trackA.failedCount, "gap", "gaps")}
              </span>
            </div>
          </div>

          {/* Track B: 35% Weight */}
          <div className="flex flex-col items-center justify-between rounded-2xl border border-slate-800 bg-[#0F172A] p-6 text-center">
            <div>
              <span className="font-mono text-xs uppercase tracking-wider text-emerald-400">
                Track B · 35% Weight
              </span>
              <h2 className="mt-1 text-sm font-semibold text-slate-100">
                Agentic Commerce &amp; AI Bots
              </h2>
            </div>
            <div className="my-4">
              <RadialGauge
                grade={scan.scores.trackB.grade}
                score={scan.scores.trackB.score}
                size={132}
              />
            </div>
            <div className="flex flex-wrap items-center justify-center gap-x-2.5 gap-y-1 font-mono text-xs text-slate-400 tabular-nums">
              <span className="text-emerald-400">{scan.scores.trackB.passedCount} passed</span>
              <span>·</span>
              <span className="text-amber-400">
                {pluralize(scan.scores.trackB.warnCount, "advisory", "advisories")}
              </span>
              {scan.scores.trackB.failedCount > 0 ? (
                <>
                  <span>·</span>
                  <span className="text-rose-400">
                    {pluralize(scan.scores.trackB.failedCount, "gap", "gaps")}
                  </span>
                </>
              ) : null}
              {trackBNotObserved > 0 ? (
                <>
                  <span>·</span>
                  <span className="text-slate-400">{trackBNotObserved} not observed</span>
                </>
              ) : scan.scores.trackB.failedCount === 0 ? (
                <>
                  <span>·</span>
                  <span className="text-slate-400">0 gaps</span>
                </>
              ) : null}
            </div>
          </div>
        </div>
      )}

      {/* Out-of-Band Regression Watch & White-Label Agency PDF Preview Bar */}
      <div className="mt-5 flex flex-col justify-between gap-3 rounded-xl border border-slate-800 bg-[#0B1120] px-4 py-3.5 sm:flex-row sm:items-center">
        <div className="min-w-0">
          <p className="text-xs font-semibold text-slate-100">
            Watch <code className="font-mono text-cyan-300">{scan.hostname}</code> every 6 hours
            for silent CDN, redirect &amp; CSP drift
          </p>
          <p className="mt-0.5 text-[11px] text-slate-400">
            No repo access or checkout JS needed · Free 1-domain sandbox · Pro ($29/mo) · Agency
            unbranded PDFs ($99/mo).
          </p>
        </div>
        <div className="flex flex-wrap items-center gap-2 sm:shrink-0">
          <button
            type="button"
            onClick={() => setShowPdfPreviewModal(true)}
            className="inline-flex shrink-0 items-center gap-1.5 whitespace-nowrap rounded-lg border border-indigo-500/40 bg-indigo-500/10 px-3 py-1.5 text-xs font-semibold text-indigo-200 transition hover:bg-indigo-500/20"
          >
            <FileText className="h-3.5 w-3.5" />
            <span>Preview White-Label PDF</span>
          </button>
          <Link
            href="/login?plan=pro"
            className="inline-flex shrink-0 items-center gap-1.5 whitespace-nowrap rounded-lg bg-cyan-500 px-3 py-1.5 text-xs font-semibold text-slate-950 transition hover:bg-cyan-400"
          >
            <span>Watch This Domain →</span>
          </Link>
        </div>
      </div>

      {/* Top Recoverable Improvements + 1-Click Cursor / Claude Prompt */}
      {!scan.wafActive && scan.topFixes.length > 0 && (
        <div className="mt-6 rounded-2xl border border-slate-800 bg-[#0F172A] p-5">
          <div className="flex flex-col justify-between gap-3 border-b border-slate-800 pb-4 sm:flex-row sm:items-center">
            <div>
              <h2 className="text-sm font-semibold uppercase tracking-wider text-slate-200">
                Top Recoverable Improvements
              </h2>
              <p className="mt-0.5 text-xs text-slate-400">
                Ordered by recoverable points and estimated deployment effort. Every fix is free.
              </p>
            </div>
            <button
              type="button"
              onClick={() => void copyValue("all-agent-prompt", buildAgentFixPrompt(scan))}
              className="inline-flex shrink-0 items-center gap-2 rounded-lg bg-cyan-500 px-3.5 py-2 text-xs font-semibold text-slate-950 transition hover:bg-cyan-400"
            >
              {copiedId === "all-agent-prompt" ? (
                <>
                  <Check className="h-3.5 w-3.5" />
                  <span>Full AI Fix Prompt Copied!</span>
                </>
              ) : (
                <>
                  <Sparkles className="h-3.5 w-3.5" />
                  <span>Copy Cursor / Claude Code Prompt</span>
                </>
              )}
            </button>
          </div>

          <div className="mt-4 divide-y divide-slate-800/80">
            {normalizedTopFixes.slice(0, 4).map((fix) => (
              <div
                key={fix.fixId}
                className="flex flex-col justify-between gap-3 py-3 sm:flex-row sm:items-center"
              >
                <div>
                  <p className="text-sm font-medium text-slate-100">{fix.title}</p>
                  <p className="mt-0.5 font-mono text-xs text-emerald-400 tabular-nums">
                    {formatTrackPointsBadge(fix.pointsRecoverable, fix.track)} · ~
                    {fix.estimatedMinutes} min
                  </p>
                </div>
                <button
                  type="button"
                  onClick={() => setDrawerFix(fix)}
                  className="inline-flex shrink-0 items-center gap-1.5 rounded-lg border border-slate-700 bg-slate-900 px-3 py-1.5 text-xs font-medium text-cyan-300 transition hover:border-cyan-500/60"
                >
                  <Code2 className="h-3.5 w-3.5" />
                  <span>View Copy-Paste Fix →</span>
                </button>
              </div>
            ))}
          </div>
        </div>
      )}

      {/* 4-Tab Diagnostic Breakdown */}
      <div className="mt-8">
        <div
          className="flex flex-wrap gap-2 border-b border-slate-800 pb-3"
          role="tablist"
          aria-label="Diagnostic telemetry sections"
        >
          <button
            type="button"
            role="tab"
            aria-selected={activeTab === "checkout"}
            onClick={() => setActiveTab("checkout")}
            className={`inline-flex items-center gap-2 rounded-lg px-4 py-2 text-xs font-semibold transition ${
              activeTab === "checkout"
                ? "bg-cyan-500/15 text-cyan-300 ring-1 ring-cyan-500/40"
                : "text-slate-400 hover:bg-slate-800/70 hover:text-slate-200"
            }`}
          >
            <CreditCard className="h-3.5 w-3.5" />
            <span>Checkout &amp; Wallets ({trackAChecks.length})</span>
          </button>

          <button
            type="button"
            role="tab"
            aria-selected={activeTab === "agentic"}
            onClick={() => setActiveTab("agentic")}
            className={`inline-flex items-center gap-2 rounded-lg px-4 py-2 text-xs font-semibold transition ${
              activeTab === "agentic"
                ? "bg-cyan-500/15 text-cyan-300 ring-1 ring-cyan-500/40"
                : "text-slate-400 hover:bg-slate-800/70 hover:text-slate-200"
            }`}
          >
            <Bot className="h-3.5 w-3.5" />
            <span>Agentic Protocols ({pillar2Checks.length})</span>
          </button>

          <button
            type="button"
            role="tab"
            aria-selected={activeTab === "bots"}
            onClick={() => setActiveTab("bots")}
            className={`inline-flex items-center gap-2 rounded-lg px-4 py-2 text-xs font-semibold transition ${
              activeTab === "bots"
                ? "bg-cyan-500/15 text-cyan-300 ring-1 ring-cyan-500/40"
                : "text-slate-400 hover:bg-slate-800/70 hover:text-slate-200"
            }`}
          >
            <Scale className="h-3.5 w-3.5" />
            <span>AI Bots &amp; Licensing ({pillar3Checks.length})</span>
          </button>

          <button
            type="button"
            role="tab"
            aria-selected={activeTab === "telemetry"}
            onClick={() => setActiveTab("telemetry")}
            className={`inline-flex items-center gap-2 rounded-lg px-4 py-2 text-xs font-semibold transition ${
              activeTab === "telemetry"
                ? "bg-cyan-500/15 text-cyan-300 ring-1 ring-cyan-500/40"
                : "text-slate-400 hover:bg-slate-800/70 hover:text-slate-200"
            }`}
          >
            <Terminal className="h-3.5 w-3.5" />
            <span>Raw Probes ({scan.probes.length})</span>
          </button>
        </div>

        {/* TAB 1: Checkout & Wallets */}
        {activeTab === "checkout" && (
          <div className="mt-5 space-y-3">
            {trackAChecksNorm.length > 0 ? (
              trackAChecksNorm.map(renderCheckCard)
            ) : (
              <p className="rounded-xl border border-slate-800 bg-[#0F172A] p-5 text-sm text-slate-400">
                Track A probes were halted early due to Edge WAF neutrality policy.
              </p>
            )}
          </div>
        )}

        {/* TAB 2: Agentic Commerce Protocols + Honest Scope Boundary Card */}
        {activeTab === "agentic" && (
          <div className="mt-5 space-y-4">
            <div className="space-y-3">{pillar2ChecksNorm.map(renderCheckCard)}</div>

            {/* Honest Scope Boundary Box for Visa TAP & Mastercard Agent Pay */}
            <div className="rounded-xl border border-indigo-500/30 bg-indigo-500/5 p-5">
              <div className="flex flex-wrap items-center justify-between gap-2">
                <div className="flex items-center gap-2 text-sm font-semibold text-indigo-200">
                  <Info className="h-4 w-4 text-indigo-400" />
                  <span>Network-Layer Agent Protocols — Passive Verification Boundary</span>
                </div>
                <span className="rounded-full border border-indigo-500/30 bg-indigo-500/15 px-2.5 py-0.5 font-mono text-[11px] text-indigo-300">
                  Not Passively Verifiable · 0 pts deducted
                </span>
              </div>
              <div className="mt-3 grid gap-3 sm:grid-cols-3">
                {scan.transparencyNotice.nonVerifiableProtocols.map((item) => (
                  <div
                    key={item.protocol}
                    className="rounded-lg border border-slate-800 bg-[#0B1120] p-3.5"
                  >
                    <p className="font-mono text-xs font-semibold text-slate-200">
                      {item.protocol === "visa_tap"
                        ? "Visa Trusted Agent Protocol (TAP)"
                        : item.protocol === "mastercard_agent_pay"
                          ? "Mastercard Agent Pay"
                          : "WebMCP Runtime JS"}
                    </p>
                    <p className="mt-1.5 text-xs leading-relaxed text-slate-400">{item.reason}</p>
                  </div>
                ))}
              </div>
            </div>
          </div>
        )}

        {/* TAB 3: Two-Bucket AI Crawler Matrix & Content Licensing */}
        {activeTab === "bots" && (
          <div className="mt-5 space-y-5">
            {scan.crawlerMatrix.length > 0 && (
              <div className="grid gap-4 lg:grid-cols-2">
                {/* Bucket 1: Scored AI Search & Shopping */}
                <div className="rounded-xl border border-slate-800 bg-[#0F172A] p-5">
                  <div className="flex items-center justify-between gap-2 border-b border-slate-800 pb-3">
                    <div>
                      <h3 className="text-sm font-semibold text-slate-100">
                        AI Search &amp; Live Shopping Bots
                      </h3>
                      <p className="text-xs text-slate-400">
                        Scored in Track B (22 pts) — live product discovery &amp; retrieval
                      </p>
                    </div>
                    <span className="rounded-md border border-cyan-500/30 bg-cyan-500/10 px-2 py-0.5 font-mono text-[11px] text-cyan-300">
                      Scored
                    </span>
                  </div>
                  <ul className="mt-3 divide-y divide-slate-800/70">
                    {searchBots.map((bot) => (
                      <li
                        key={bot.userAgent}
                        className="flex items-center justify-between gap-2 py-2.5 text-xs"
                      >
                        <div>
                          <span className="font-mono font-semibold text-slate-200">
                            {bot.userAgent}
                          </span>
                          <span className="ml-2 text-slate-500">{bot.operator}</span>
                        </div>
                        <span
                          className={`rounded-md border px-2 py-0.5 font-mono text-[11px] ${
                            bot.rootAllowed
                              ? "border-emerald-500/30 bg-emerald-500/10 text-emerald-300"
                              : "border-amber-500/30 bg-amber-500/10 text-amber-300"
                          }`}
                        >
                          {bot.rootAllowed ? "Allowed" : "Disallowed"}
                        </span>
                      </li>
                    ))}
                  </ul>
                </div>

                {/* Bucket 2: Neutral Model Training Bots (0 pts penalty!) */}
                <div className="rounded-xl border border-slate-800 bg-[#0F172A] p-5">
                  <div className="flex items-center justify-between gap-2 border-b border-slate-800 pb-3">
                    <div>
                      <h3 className="text-sm font-semibold text-slate-100">
                        AI Model Training Crawlers
                      </h3>
                      <p className="text-xs text-slate-400">
                        Strictly neutral — blocking training bots incurs 0 pts penalty
                      </p>
                    </div>
                    <span className="rounded-md border border-slate-700 bg-slate-800 px-2 py-0.5 font-mono text-[11px] text-slate-300">
                      0 pts penalty
                    </span>
                  </div>
                  <ul className="mt-3 divide-y divide-slate-800/70">
                    {trainingBots.map((bot) => (
                      <li
                        key={bot.userAgent}
                        className="flex items-center justify-between gap-2 py-2.5 text-xs"
                      >
                        <div>
                          <span className="font-mono font-semibold text-slate-200">
                            {bot.userAgent}
                          </span>
                          <span className="ml-2 text-slate-500">{bot.operator}</span>
                        </div>
                        <span className="rounded-md border border-slate-700 bg-slate-900 px-2 py-0.5 font-mono text-[11px] text-slate-300">
                          {bot.rootAllowed ? "Allowed" : "Training Opt-Out (0 penalty)"}
                        </span>
                      </li>
                    ))}
                  </ul>
                </div>
              </div>
            )}

            <div className="space-y-3">{pillar3ChecksNorm.map(renderCheckCard)}</div>
          </div>
        )}

        {/* TAB 4: Raw HTTP Probe Telemetry */}
        {activeTab === "telemetry" && (
          <div className="mt-5 rounded-xl border border-slate-800 bg-[#0F172A]">
            <div className="flex flex-wrap items-center justify-between gap-2 border-b border-slate-800 px-5 py-3.5">
              <div>
                <h3 className="text-sm font-semibold text-slate-100">
                  Passive Probe Wire Log (&le; 12 HTTP Requests)
                </h3>
                <p className="font-mono text-xs text-slate-400">
                  User-Agent: {scan.transparencyNotice.scannerUserAgent}
                </p>
              </div>
              <button
                type="button"
                onClick={downloadRawJson}
                className="inline-flex items-center gap-1.5 rounded-lg border border-slate-700 bg-slate-900 px-3 py-1.5 text-xs font-medium text-slate-200 hover:border-cyan-500/60 hover:text-cyan-300"
              >
                <Download className="h-3.5 w-3.5" />
                <span>Download Raw JSON</span>
              </button>
            </div>
            <div className="overflow-x-auto">
              <table className="w-full text-left font-mono text-xs">
                <thead className="border-b border-slate-800 bg-slate-950/60 text-[11px] uppercase text-slate-400">
                  <tr>
                    <th className="px-4 py-3">Probe</th>
                    <th className="px-4 py-3">Method</th>
                    <th className="px-4 py-3">Status</th>
                    <th className="px-4 py-3">Hops</th>
                    <th className="px-4 py-3">Bytes</th>
                    <th className="px-4 py-3">Latency</th>
                    <th className="px-4 py-3">URL</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-800/70 text-slate-300 tabular-nums">
                  {scan.probes.map((probe) => (
                    <tr key={probe.id} className="hover:bg-slate-900/50">
                      <td className="whitespace-nowrap px-4 py-2.5 text-slate-200">{probe.id}</td>
                      <td className="px-4 py-2.5 text-slate-400">{probe.method}</td>
                      <td className="px-4 py-2.5">
                        <span
                          className={
                            probe.statusCode === 200
                              ? "text-emerald-400"
                              : probe.statusCode && probe.statusCode >= 300 && probe.statusCode < 400
                                ? "text-amber-400"
                                : "text-slate-400"
                          }
                        >
                          {probe.statusCode ?? "ERR"}
                        </span>
                      </td>
                      <td className="px-4 py-2.5">{probe.redirectHops}</td>
                      <td className="whitespace-nowrap px-4 py-2.5">{(probe.bytesRead / 1024).toFixed(1)} KB</td>
                      <td className="whitespace-nowrap px-4 py-2.5">{probe.durationMs} ms</td>
                      <td className="max-w-xs truncate px-4 py-2.5 text-slate-400" title={probe.url}>
                        {probe.url}
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          </div>
        )}
      </div>

      {/* Mandatory Verbatim Per-Report Legal Disclaimer Block */}
      <div className="mt-10 rounded-xl border border-slate-800/80 bg-[#070B14] p-5 text-xs leading-relaxed text-slate-400">
        <p className="font-semibold text-slate-300">
          Independent Automated Observation — Not an Official Audit or Endorsement
        </p>
        <p className="mt-1.5">{LEGAL_COPY.perReportDisclaimer}</p>
        <p className="mt-2">
          Domain owners may trigger a free re-scan above or submit an instant free domain exclusion
          or technical correction at{" "}
          <Link href="/opt-out" className="text-cyan-400 underline hover:text-cyan-300">
            /opt-out
          </Link>
          .
        </p>
      </div>

      {/* Right-Hand Copy-Paste Fix Drawer */}
      <FixDrawer scan={scan} fix={drawerFix} onClose={() => setDrawerFix(null)} />

      {/* Share Modal */}
      {showShareModal && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/70 p-4 backdrop-blur-sm">
          <div
            role="dialog"
            aria-modal="true"
            aria-label="Share Scorecard"
            className="w-full max-w-lg rounded-2xl border border-slate-800 bg-[#0F172A] p-6 shadow-2xl"
          >
            <div className="flex items-center justify-between">
              <h2 className="text-base font-semibold text-slate-100">Share Scorecard</h2>
              <button
                type="button"
                aria-label="Close share modal"
                onClick={() => setShowShareModal(false)}
                className="rounded-lg border border-slate-800 p-1 text-slate-400 hover:text-white"
              >
                <X className="h-4 w-4" />
              </button>
            </div>
            <p className="mt-2 text-xs text-slate-400">
              Live 1200×630 dark-mode OpenGraph scorecard card and timestamped telemetry text for
              engineering Slack channels, X, or LinkedIn.
            </p>
            <div className="relative mt-3 overflow-hidden rounded-xl border border-slate-800 bg-slate-950">
              {!ogLoaded && (
                <div className="absolute inset-0 flex aspect-[1200/630] items-center justify-center gap-2 bg-slate-950 font-mono text-xs text-slate-400">
                  <Loader2 className="h-4 w-4 animate-spin text-cyan-400" />
                  <span>Rendering 1200×630 OpenGraph scorecard...</span>
                </div>
              )}
              {/* eslint-disable-next-line @next/next/no-img-element */}
              <img
                src={`/api/og/${encodeURIComponent(scan.hostname)}`}
                alt={`${scan.hostname} CheckoutLint web checkout, Apple Pay, Google UCP and Stripe ACP readiness scorecard (${scan.scores.combinedGrade})`}
                title={`${scan.hostname} Public Protocol Readiness Scorecard — ${BRAND.name}`}
                onLoad={() => setOgLoaded(true)}
                onError={() => setOgLoaded(true)}
                className={`aspect-[1200/630] w-full object-cover transition-opacity duration-300 ${
                  ogLoaded ? "opacity-100" : "opacity-0"
                }`}
              />
            </div>
            <textarea
              readOnly
              rows={4}
              value={buildSocialShareCopy(scan)}
              className="mt-3 w-full rounded-xl border border-slate-800 bg-slate-950 p-3 font-mono text-xs text-slate-200 focus:outline-none"
            />
            <div className="mt-4 flex justify-end gap-2">
              <button
                type="button"
                onClick={() => void copyValue("share-copy", buildSocialShareCopy(scan))}
                className="inline-flex items-center gap-1.5 rounded-lg bg-cyan-500 px-4 py-2 text-xs font-semibold text-slate-950 hover:bg-cyan-400"
              >
                {copiedId === "share-copy" ? (
                  <>
                    <Check className="h-3.5 w-3.5" />
                    <span>Copied!</span>
                  </>
                ) : (
                  <>
                    <Clipboard className="h-3.5 w-3.5" />
                    <span>Copy Share Text</span>
                  </>
                )}
              </button>
            </div>
          </div>
        </div>
      )}

      {/* Embeddable SVG Badge Modal (Strictly rel="noopener nofollow") */}
      {showBadgeModal && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/70 p-4 backdrop-blur-sm">
          <div
            role="dialog"
            aria-modal="true"
            aria-label="Embed Live SVG Readiness Badge"
            className="w-full max-w-xl rounded-2xl border border-slate-800 bg-[#0F172A] p-6 shadow-2xl"
          >
            <div className="flex items-center justify-between">
              <h2 className="text-base font-semibold text-slate-100">
                Embed Live SVG Readiness Badge
              </h2>
              <button
                type="button"
                aria-label="Close embed badge modal"
                onClick={() => setShowBadgeModal(false)}
                className="rounded-lg border border-slate-800 p-1 text-slate-400 hover:text-white"
              >
                <X className="h-4 w-4" />
              </button>
            </div>

            <div className="mt-4 flex flex-wrap items-center gap-3">
              <div className="flex rounded-lg border border-slate-800 bg-slate-950 p-1 font-mono text-xs">
                {(["combined", "checkout", "agentic"] as const).map((t) => (
                  <button
                    key={t}
                    type="button"
                    onClick={() => setBadgeTrack(t)}
                    className={`rounded-md px-2.5 py-1 capitalize ${
                      badgeTrack === t ? "bg-cyan-500/20 text-cyan-300" : "text-slate-400"
                    }`}
                  >
                    {t}
                  </button>
                ))}
              </div>
              <div className="flex rounded-lg border border-slate-800 bg-slate-950 p-1 font-mono text-xs">
                {(["dark", "light"] as const).map((th) => (
                  <button
                    key={th}
                    type="button"
                    onClick={() => setBadgeTheme(th)}
                    className={`rounded-md px-2.5 py-1 capitalize ${
                      badgeTheme === th ? "bg-cyan-500/20 text-cyan-300" : "text-slate-400"
                    }`}
                  >
                    {th}
                  </button>
                ))}
              </div>
            </div>

            <div className="mt-4 flex items-center justify-center rounded-xl border border-slate-800 bg-slate-950 p-6">
              {/* eslint-disable-next-line @next/next/no-img-element */}
              <img
                src={badgePreviewSrc}
                alt={`${scan.hostname} CheckoutLint web checkout and agentic commerce readiness badge (${scan.scores.combinedGrade})`}
                title={`${scan.hostname} Live Protocol Readiness Badge`}
                height={28}
              />
            </div>

            <p className="mt-4 text-xs text-slate-400">
              Google-compliant HTML embed snippet (includes{" "}
              <code className="font-mono text-slate-200">rel=&quot;noopener nofollow&quot;</code>):
            </p>
            <pre className="mt-2 overflow-x-auto rounded-xl border border-slate-800 bg-slate-950 p-3 font-mono text-[11px] text-slate-300">
              <code>{badgeHtmlSnippet}</code>
            </pre>
            <div className="mt-4 flex justify-end">
              <button
                type="button"
                onClick={() => void copyValue("badge-html", badgeHtmlSnippet)}
                className="inline-flex items-center gap-1.5 rounded-lg bg-cyan-500 px-4 py-2 text-xs font-semibold text-slate-950 hover:bg-cyan-400"
              >
                {copiedId === "badge-html" ? (
                  <>
                    <Check className="h-3.5 w-3.5" />
                    <span>Copied HTML!</span>
                  </>
                ) : (
                  <>
                    <Clipboard className="h-3.5 w-3.5" />
                    <span>Copy Embed Code</span>
                  </>
                )}
              </button>
            </div>
          </div>
        </div>
      )}

      {/* White-Label Agency Client PDF Live Preview Modal */}
      {showPdfPreviewModal && (
        <div
          className="fixed inset-0 z-50 flex items-center justify-center bg-slate-950/85 p-3 backdrop-blur-sm sm:p-6"
          onClick={() => setShowPdfPreviewModal(false)}
          role="dialog"
          aria-modal="true"
          aria-label="White-Label Client Audit PDF Preview"
        >
          <div
            className="flex h-[90vh] w-full max-w-5xl flex-col overflow-hidden rounded-2xl border border-slate-700 bg-[#0F172A] shadow-2xl"
            onClick={(e) => e.stopPropagation()}
          >
            <div className="flex flex-col justify-between gap-3 border-b border-slate-800 px-5 py-3.5 sm:flex-row sm:items-center sm:flex-nowrap">
              <div className="min-w-0">
                <h3 className="truncate text-sm font-semibold text-slate-100">
                  Live White-Label Client PDF Preview — {scan.hostname}
                </h3>
                <p className="text-[11px] text-slate-400">
                  100% unbranded executive scorecard ready for discovery calls &amp; QBRs. Type
                  your agency name to preview live.
                </p>
              </div>
              <div className="flex shrink-0 items-center gap-2">
                <input
                  type="text"
                  value={previewAgencyName}
                  onChange={(e) => setPreviewAgencyName(e.target.value)}
                  maxLength={60}
                  aria-label="Agency name for PDF preview"
                  placeholder="Your Agency Name"
                  className="w-44 rounded-lg border border-slate-700 bg-slate-950 px-2.5 py-1.5 text-xs text-slate-100 outline-none focus:border-cyan-500"
                />
                <Link
                  href="/login?plan=agency"
                  className="inline-flex shrink-0 items-center whitespace-nowrap rounded-lg bg-indigo-500 px-3 py-1.5 text-xs font-semibold text-white transition hover:bg-indigo-400"
                >
                  Unlock Export ($99/mo) →
                </Link>
                <button
                  type="button"
                  aria-label="Close white-label PDF preview modal"
                  onClick={() => setShowPdfPreviewModal(false)}
                  className="rounded-lg border border-slate-800 p-1.5 text-slate-400 hover:text-white"
                >
                  <X className="h-4 w-4" />
                </button>
              </div>
            </div>

            <div className="flex-1 bg-slate-200 p-2 sm:p-4">
              <iframe
                title={`White-label PDF preview for ${scan.hostname}`}
                sandbox=""
                srcDoc={buildWhiteLabelAuditHtml(
                  scan,
                  previewAgencyName.trim() || "Your Agency Name",
                  { whiteLabel: true, preview: true }
                )}
                className="h-full w-full rounded-lg border border-slate-300 bg-white shadow-inner"
              />
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
