"use client";

import { Suspense, useCallback, useEffect, useState } from "react";
import Link from "next/link";
import { useRouter, useSearchParams } from "next/navigation";
import { PADDLE_BILLING, type BillingInterval, type PaidMonitorPlanTier, type ScanResult } from "@checkoutlint/shared";
import { openPaddlePlanCheckout } from "@/lib/paddle-client";
import { openWhiteLabelAuditReport } from "@/lib/white-label-pdf";
import {
  Activity,
  ArrowRight,
  Bell,
  Building2,
  CheckCircle2,
  Clock,
  CreditCard,
  ExternalLink,
  FileText,
  Lock,
  LogOut,
  Plus,
  RefreshCw,
  Send,
  ShieldCheck,
  Sparkles,
  Trash2,
} from "lucide-react";

interface MonitorUser {
  id: string;
  email: string;
  planTier: string;
  domainLimit: number;
  createdAt?: string;
}

interface MonitoredDomain {
  id: string;
  domain: string;
  cadence: string;
  alertChannel: string;
  hasAlertWebhook: boolean;
  lastCombinedScore: number | null;
  lastTrackAScore: number | null;
  lastTrackBScore: number | null;
  lastGrade: string;
  lastWafActive: boolean;
  lastApplePay: boolean;
  lastUcp: boolean;
  lastDiffSummary: string | null;
  lastCheckedAt: string | null;
  createdAt: string;
}

interface DomainHistoryPoint {
  id: string;
  scanMode: string;
  rubricVersion: string;
  combinedScore: number | null;
  trackAScore: number | null;
  trackBScore: number | null;
  grade: string;
  wafActive: boolean;
  scoreDelta: number | null;
  scannedAt: string;
}

function formatPlanName(tier: string): string {
  switch (tier) {
    case "pro_monitor":
      return "Pro Monitor";
    case "agency":
      return "Agency";
    case "agency_scale":
      return "Enterprise";
    default:
      return "Free Sandbox";
  }
}

function gradeBadgeClass(grade: string, wafActive: boolean): string {
  if (wafActive || grade === "N/A") {
    return "border-zinc-700 bg-zinc-800/80 text-zinc-300";
  }
  if (grade.startsWith("A")) return "border-emerald-500/40 bg-emerald-500/15 text-emerald-300";
  if (grade.startsWith("B")) return "border-sky-500/40 bg-sky-500/15 text-sky-300";
  if (grade.startsWith("C")) return "border-amber-500/40 bg-amber-500/15 text-amber-300";
  return "border-rose-500/40 bg-rose-500/15 text-rose-300";
}

function MonitorAppInner() {
  const router = useRouter();
  const searchParams = useSearchParams();
  const initialPlanParam = searchParams.get("plan");
  const initialIntervalParam: BillingInterval =
    searchParams.get("interval") === "annual" ? "annual" : "monthly";
  const upgradedFlag = searchParams.get("upgraded") === "1";

  const [loading, setLoading] = useState(true);
  const [user, setUser] = useState<MonitorUser | null>(null);
  const [domains, setDomains] = useState<MonitoredDomain[]>([]);

  const [showUpgradePanel, setShowUpgradePanel] = useState(
    initialPlanParam === "pro" || initialPlanParam === "agency"
  );
  const [billingInterval, setBillingInterval] = useState<BillingInterval>(initialIntervalParam);
  const [checkoutBusy, setCheckoutBusy] = useState<PaidMonitorPlanTier | null>(null);

  const [domainInput, setDomainInput] = useState("");
  const [cadence, setCadence] = useState<"daily" | "6h">("daily");
  const [webhookUrl, setWebhookUrl] = useState("");
  const [submitting, setSubmitting] = useState(false);
  const [checkingId, setCheckingId] = useState<string | null>(null);
  const [testingId, setTestingId] = useState<string | null>(null);
  const [deletingId, setDeletingId] = useState<string | null>(null);
  const [expandedHistoryId, setExpandedHistoryId] = useState<string | null>(null);
  const [historyLoadingId, setHistoryLoadingId] = useState<string | null>(null);
  const [exportingPdfId, setExportingPdfId] = useState<string | null>(null);
  const [agencyBrandName, setAgencyBrandName] = useState<string>("");
  const [historyByDomainId, setHistoryByDomainId] = useState<
    Record<string, { history: DomainHistoryPoint[]; latestScan: ScanResult | null }>
  >({});
  const [notice, setNotice] = useState<{ kind: "ok" | "err"; text: string } | null>(
    upgradedFlag
      ? {
          kind: "ok",
          text: "Subscription checkout completed! Your workspace domain quota updates automatically as soon as Paddle confirms activation.",
        }
      : null
  );

  const loadWorkspace = useCallback(async () => {
    setLoading(true);
    try {
      const res = await fetch("/api/v1/app/me", { cache: "no-store" });
      if (res.status === 401) {
        setUser(null);
        setDomains([]);
        setLoading(false);
        return;
      }
      const data = (await res.json()) as {
        authenticated?: boolean;
        user?: MonitorUser;
        domains?: MonitoredDomain[];
      };
      if (res.ok && data.authenticated && data.user) {
        setUser(data.user);
        setDomains(data.domains ?? []);
      } else {
        setUser(null);
      }
    } catch {
      setUser(null);
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    void loadWorkspace();
    try {
      const saved = window.localStorage.getItem("checkoutlint_agency_brand");
      if (saved) setAgencyBrandName(saved);
    } catch {
      // ignore storage restrictions
    }
  }, [loadWorkspace]);

  const handleAgencyBrandChange = (val: string) => {
    setAgencyBrandName(val);
    try {
      window.localStorage.setItem("checkoutlint_agency_brand", val);
    } catch {
      // ignore
    }
  };

  const fetchDomainHistory = async (domainId: string) => {
    const res = await fetch(`/api/v1/app/domains/${encodeURIComponent(domainId)}/history`, {
      cache: "no-store",
    });
    const data = (await res.json().catch(() => ({}))) as {
      ok?: boolean;
      history?: DomainHistoryPoint[];
      latestScan?: ScanResult | null;
      message?: string;
    };
    if (!res.ok || !data.ok) {
      throw new Error(data.message ?? "Unable to load scan history.");
    }
    const bundle = {
      history: data.history ?? [],
      latestScan: data.latestScan ?? null,
    };
    setHistoryByDomainId((prev) => ({ ...prev, [domainId]: bundle }));
    return bundle;
  };

  const handleToggleHistory = async (item: MonitoredDomain) => {
    if (expandedHistoryId === item.id) {
      setExpandedHistoryId(null);
      return;
    }
    setExpandedHistoryId(item.id);
    setHistoryLoadingId(item.id);
    try {
      await fetchDomainHistory(item.id);
    } catch (err) {
      setNotice({
        kind: "err",
        text: err instanceof Error ? err.message : "Could not load history timeline.",
      });
    } finally {
      setHistoryLoadingId(null);
    }
  };

  const handleExportClientPdf = async (item: MonitoredDomain) => {
    setExportingPdfId(item.id);
    setNotice(null);
    try {
      const cached = historyByDomainId[item.id];
      const bundle = cached?.latestScan ? cached : await fetchDomainHistory(item.id);
      if (!bundle.latestScan) {
        setNotice({
          kind: "err",
          text: `No full snapshot available yet for ${item.domain}. Click "Check Now" first.`,
        });
        return;
      }
      const isAgencyTier = user?.planTier === "agency" || user?.planTier === "agency_scale";
      const opened = openWhiteLabelAuditReport(
        bundle.latestScan,
        isAgencyTier ? agencyBrandName : undefined,
        { whiteLabel: isAgencyTier }
      );
      if (!opened) {
        setNotice({
          kind: "err",
          text: "Browser blocked the audit print tab. Allow pop-ups for checkoutlint.dev to save the Client PDF.",
        });
      }
    } catch (err) {
      setNotice({
        kind: "err",
        text: err instanceof Error ? err.message : "Could not export client audit PDF.",
      });
    } finally {
      setExportingPdfId(null);
    }
  };

  const handleLaunchPaddleCheckout = async (plan: PaidMonitorPlanTier) => {
    if (!user) return;
    setCheckoutBusy(plan);
    setNotice(null);
    try {
      await openPaddlePlanCheckout({
        plan,
        interval: billingInterval,
        userId: user.id,
        email: user.email,
        onCompleted: () => {
          setNotice({
            kind: "ok",
            text: "Paddle checkout completed! Refreshing your upgraded workspace quota...",
          });
          setShowUpgradePanel(false);
          setTimeout(() => {
            void loadWorkspace();
          }, 1500);
        },
      });
    } catch (err) {
      setNotice({
        kind: "err",
        text:
          err instanceof Error
            ? err.message
            : "Could not open Paddle Checkout overlay. Try again or contact contact@checkoutlint.dev.",
      });
    } finally {
      setCheckoutBusy(null);
    }
  };

  const handleAddDomain = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!domainInput.trim()) return;
    setSubmitting(true);
    setNotice(null);
    try {
      const res = await fetch("/api/v1/app/domains", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          domain: domainInput.trim(),
          cadence,
          alertWebhookUrl: webhookUrl.trim() || undefined,
        }),
      });
      const data = (await res.json().catch(() => ({}))) as {
        ok?: boolean;
        domain?: MonitoredDomain;
        message?: string;
      };
      if (!res.ok || !data.ok) {
        setNotice({ kind: "err", text: data.message ?? "Could not add domain." });
        return;
      }
      setDomainInput("");
      setWebhookUrl("");
      setNotice({
        kind: "ok",
        text: `Added ${data.domain?.domain ?? "domain"} and recorded baseline passive scan.`,
      });
      await loadWorkspace();
    } catch {
      setNotice({ kind: "err", text: "Network error while adding monitored domain." });
    } finally {
      setSubmitting(false);
    }
  };

  const handleCheckNow = async (item: MonitoredDomain) => {
    setCheckingId(item.id);
    setNotice(null);
    try {
      const res = await fetch(`/api/v1/app/domains/${encodeURIComponent(item.id)}/check`, {
        method: "POST",
      });
      const data = (await res.json().catch(() => ({}))) as {
        ok?: boolean;
        regressionsCount?: number;
        alertDelivered?: boolean;
        domain?: MonitoredDomain;
        message?: string;
      };
      if (!res.ok || !data.ok) {
        setNotice({ kind: "err", text: data.message ?? "Live check failed." });
        return;
      }
      setDomains((prev) => prev.map((d) => (d.id === item.id && data.domain ? data.domain : d)));
      setNotice({
        kind: "ok",
        text: data.domain?.lastDiffSummary ?? `Checked ${item.domain}.`,
      });
    } catch {
      setNotice({ kind: "err", text: "Network error while checking domain." });
    } finally {
      setCheckingId(null);
    }
  };

  const handleTestAlert = async (item: MonitoredDomain) => {
    setTestingId(item.id);
    setNotice(null);
    try {
      const res = await fetch(`/api/v1/app/domains/${encodeURIComponent(item.id)}/test-alert`, {
        method: "POST",
      });
      const data = (await res.json().catch(() => ({}))) as { ok?: boolean; message?: string };
      setNotice({
        kind: data.ok ? "ok" : "err",
        text: data.message ?? (data.ok ? "Test alert delivered." : "Test alert delivery failed."),
      });
    } catch {
      setNotice({ kind: "err", text: "Network error while dispatching test alert." });
    } finally {
      setTestingId(null);
    }
  };

  const handleDeleteDomain = async (item: MonitoredDomain) => {
    setDeletingId(item.id);
    setNotice(null);
    try {
      const res = await fetch(`/api/v1/app/domains/${encodeURIComponent(item.id)}`, {
        method: "DELETE",
      });
      if (res.ok) {
        setDomains((prev) => prev.filter((d) => d.id !== item.id));
        setNotice({ kind: "ok", text: `Removed ${item.domain} from monitoring.` });
      }
    } finally {
      setDeletingId(null);
    }
  };

  const handleSignOut = async () => {
    await fetch("/api/v1/auth/logout", { method: "POST" });
    setUser(null);
    setDomains([]);
    router.push("/login");
  };

  if (loading) {
    return (
      <div className="mx-auto max-w-5xl px-4 py-16 text-center text-sm text-zinc-400">
        Loading CheckoutLint Monitor Workspace...
      </div>
    );
  }

  if (!user) {
    return (
      <div className="mx-auto max-w-4xl px-4 py-14 sm:px-6 lg:px-8">
        <div className="rounded-2xl border border-zinc-800 bg-zinc-900/70 p-8 text-center sm:p-12">
          <div className="mx-auto mb-4 flex h-12 w-12 items-center justify-center rounded-xl border border-indigo-500/30 bg-indigo-500/15 text-indigo-300">
            <Bell className="h-6 w-6" />
          </div>
          <h1 className="text-2xl font-bold text-white sm:text-3xl">
            CheckoutLint Pro Monitor Workspace
          </h1>
          <p className="mx-auto mt-3 max-w-xl text-sm leading-relaxed text-zinc-400">
            Sign in or create a free workspace to monitor storefronts for Apple Pay domain verification
            regressions, Google UCP / Stripe ACP manifest changes, and AI search-crawler policy shifts
            with encrypted Slack and JSON webhook alerts.
          </p>
          <div className="mt-7 flex flex-wrap items-center justify-center gap-3">
            <Link
              href="/login?mode=register"
              className="inline-flex items-center gap-2 rounded-xl bg-indigo-600 px-5 py-3 text-sm font-semibold text-white hover:bg-indigo-500"
            >
              Create Free Workspace
              <ArrowRight className="h-4 w-4" />
            </Link>
            <Link
              href="/login"
              className="inline-flex items-center gap-2 rounded-xl border border-zinc-700 bg-zinc-950 px-5 py-3 text-sm font-semibold text-zinc-200 hover:bg-zinc-900"
            >
              Sign In
            </Link>
            <Link
              href="/pricing"
              className="inline-flex items-center gap-2 rounded-xl border border-zinc-800 px-4 py-3 text-sm text-zinc-400 hover:text-white"
            >
              View Plans &amp; Limits
            </Link>
          </div>
        </div>
      </div>
    );
  }

  const atLimit = domains.length >= user.domainLimit;
  const isFreePlan = user.planTier === "free_sandbox";
  const isAgencyPlan = user.planTier === "agency" || user.planTier === "agency_scale";
  const proProd = PADDLE_BILLING.products.pro_monitor;
  const agencyProd = PADDLE_BILLING.products.agency;

  return (
    <div className="mx-auto max-w-6xl space-y-8 px-4 py-10 sm:px-6 lg:px-8">
      {/* Workspace Header */}
      <div className="flex flex-wrap items-center justify-between gap-4 rounded-2xl border border-zinc-800 bg-zinc-900/70 p-5 sm:p-6">
        <div className="space-y-1">
          <div className="flex flex-wrap items-center gap-2">
            <span className="inline-flex items-center gap-1.5 rounded-full border border-indigo-500/30 bg-indigo-500/15 px-2.5 py-0.5 text-xs font-semibold text-indigo-300">
              <ShieldCheck className="h-3.5 w-3.5" />
              {formatPlanName(user.planTier)}
            </span>
            <span className="text-xs text-zinc-400">{user.email}</span>
          </div>
          <h1 className="text-2xl font-bold text-white">Monitored Storefronts</h1>
          <p className="text-xs text-zinc-400">
            Using <strong className="text-zinc-200">{domains.length}</strong> of{" "}
            <strong className="text-zinc-200">{user.domainLimit}</strong> monitored domains on your plan.
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-2.5">
          {user.planTier !== "agency" && user.planTier !== "agency_scale" && (
            <button
              type="button"
              onClick={() => setShowUpgradePanel((prev) => !prev)}
              className="inline-flex items-center gap-1.5 rounded-lg bg-cyan-500 px-3.5 py-2 text-xs font-semibold text-slate-950 hover:bg-cyan-400"
            >
              <Sparkles className="h-3.5 w-3.5" />
              {showUpgradePanel ? "Hide Upgrade Plans" : "Upgrade Plan"}
            </button>
          )}
          <button
            type="button"
            onClick={handleSignOut}
            className="inline-flex items-center gap-1.5 rounded-lg border border-zinc-700 bg-zinc-950 px-3.5 py-2 text-xs font-medium text-zinc-300 hover:bg-zinc-900 hover:text-white"
          >
            <LogOut className="h-3.5 w-3.5" />
            Sign Out
          </button>
        </div>
      </div>

      {notice && (
        <div
          className={`flex items-center gap-2 rounded-xl border px-4 py-3 text-xs ${
            notice.kind === "ok"
              ? "border-emerald-500/30 bg-emerald-500/10 text-emerald-200"
              : "border-rose-500/30 bg-rose-500/10 text-rose-200"
          }`}
        >
          <CheckCircle2 className="h-4 w-4 shrink-0" />
          <span>{notice.text}</span>
        </div>
      )}

      {/* Self-Serve Paddle Billing Upgrade Drawer */}
      {showUpgradePanel && (
        <div className="rounded-2xl border border-cyan-500/30 bg-[#0F172A] p-5 sm:p-6">
          <div className="flex flex-wrap items-center justify-between gap-3">
            <div>
              <div className="flex items-center gap-2 text-sm font-semibold text-white">
                <CreditCard className="h-4 w-4 text-cyan-400" />
                <span>Upgrade Workspace via Paddle Billing</span>
              </div>
              <p className="mt-1 text-xs text-slate-400">
                Instant plan unlock for <strong className="text-slate-200">{user.email}</strong> ·
                Cancel anytime · Unconditional 14-day refund policy.
              </p>
            </div>

            <div
              role="group"
              aria-label="Upgrade billing interval"
              className="inline-flex items-center rounded-xl border border-slate-800 bg-slate-950 p-1"
            >
              <button
                type="button"
                onClick={() => setBillingInterval("monthly")}
                className={`rounded-lg px-3 py-1.5 text-xs font-semibold transition ${
                  billingInterval === "monthly"
                    ? "bg-cyan-500 text-slate-950"
                    : "text-slate-400 hover:text-slate-200"
                }`}
              >
                Monthly
              </button>
              <button
                type="button"
                onClick={() => setBillingInterval("annual")}
                className={`rounded-lg px-3 py-1.5 text-xs font-semibold transition ${
                  billingInterval === "annual"
                    ? "bg-cyan-500 text-slate-950"
                    : "text-slate-400 hover:text-slate-200"
                }`}
              >
                Annual (2 mo free)
              </button>
            </div>
          </div>

          <div className="mt-5 grid gap-4 md:grid-cols-2">
            <div
              className={`rounded-xl border p-5 ${
                initialPlanParam === "pro"
                  ? "border-cyan-500/60 bg-cyan-500/10"
                  : "border-slate-800 bg-slate-950/70"
              }`}
            >
              <div className="flex items-baseline justify-between">
                <h2 className="text-base font-bold text-white">{proProd.name}</h2>
                <span className="font-mono text-xl font-bold text-cyan-300">
                  {billingInterval === "annual" ? `$${proProd.annualUsd}/yr` : `$${proProd.monthlyUsd}/mo`}
                </span>
              </div>
              <p className="mt-1.5 text-xs text-slate-400">
                Up to <strong>10 monitored domains</strong> · Daily &amp; 6-hour watchdog cadence ·
                Encrypted Slack &amp; JSON webhook regression alerts.
              </p>
              <button
                type="button"
                disabled={checkoutBusy !== null || user.planTier === "pro_monitor"}
                onClick={() => void handleLaunchPaddleCheckout("pro_monitor")}
                className="mt-4 inline-flex w-full items-center justify-center gap-2 rounded-xl bg-cyan-500 px-4 py-2.5 text-xs font-semibold text-slate-950 hover:bg-cyan-400 disabled:opacity-50"
              >
                {checkoutBusy === "pro_monitor"
                  ? "Opening Paddle Checkout..."
                  : user.planTier === "pro_monitor"
                    ? "Current Active Plan"
                    : `Upgrade to Pro (${billingInterval === "annual" ? "$290/yr" : "$29/mo"}) →`}
              </button>
            </div>

            <div
              className={`rounded-xl border p-5 ${
                initialPlanParam === "agency"
                  ? "border-cyan-500/60 bg-cyan-500/10"
                  : "border-slate-800 bg-slate-950/70"
              }`}
            >
              <div className="flex items-baseline justify-between">
                <h2 className="text-base font-bold text-white">{agencyProd.name}</h2>
                <span className="font-mono text-xl font-bold text-emerald-300">
                  {billingInterval === "annual"
                    ? `$${agencyProd.annualUsd}/yr`
                    : `$${agencyProd.monthlyUsd}/mo`}
                </span>
              </div>
              <p className="mt-1.5 text-xs text-slate-400">
                Up to <strong>50 client domains</strong> · 6-hour regression watchdog cadence ·
                Priority engineering support &amp; extended diff history.
              </p>
              <button
                type="button"
                disabled={checkoutBusy !== null || user.planTier === "agency"}
                onClick={() => void handleLaunchPaddleCheckout("agency")}
                className="mt-4 inline-flex w-full items-center justify-center gap-2 rounded-xl border border-emerald-500/40 bg-emerald-500/15 px-4 py-2.5 text-xs font-semibold text-emerald-200 hover:bg-emerald-500/25 disabled:opacity-50"
              >
                {checkoutBusy === "agency"
                  ? "Opening Paddle Checkout..."
                  : user.planTier === "agency"
                    ? "Current Active Plan"
                    : `Upgrade to Agency (${billingInterval === "annual" ? "$990/yr" : "$99/mo"}) →`}
              </button>
            </div>
          </div>
        </div>
      )}

      {/* Add Domain Form */}
      <form
        onSubmit={handleAddDomain}
        className="rounded-2xl border border-zinc-800 bg-zinc-900/60 p-5 sm:p-6"
      >
        <div className="mb-4 flex flex-wrap items-center justify-between gap-2">
          <div>
            <h2 className="text-sm font-semibold text-white">Add Storefront to Watchlist</h2>
            <p className="text-xs text-zinc-400">
              Runs an immediate passive baseline check and schedules automatic regression diffs.
            </p>
          </div>
          <span className="inline-flex items-center gap-1 text-[11px] text-zinc-500">
            <Lock className="h-3 w-3 text-emerald-400" />
            Webhooks encrypted via AES-256-GCM
          </span>
        </div>

        <div className="grid gap-3 md:grid-cols-12">
          <div className="md:col-span-4">
            <label htmlFor="add-domain" className="mb-1 block text-[11px] font-medium text-zinc-400">
              Storefront Domain
            </label>
            <input
              id="add-domain"
              type="text"
              required
              disabled={atLimit || submitting}
              value={domainInput}
              onChange={(e) => setDomainInput(e.target.value)}
              placeholder="spanx.com"
              className="w-full rounded-lg border border-zinc-700 bg-zinc-950 px-3 py-2 text-sm text-white placeholder-zinc-500 outline-none focus:border-indigo-500 disabled:opacity-50"
            />
          </div>

          <div className="md:col-span-2">
            <label htmlFor="add-cadence" className="mb-1 block text-[11px] font-medium text-zinc-400">
              Cadence
            </label>
            <select
              id="add-cadence"
              value={isFreePlan ? "daily" : cadence}
              onChange={(e) => setCadence(e.target.value as "daily" | "6h")}
              disabled={atLimit || submitting || isFreePlan}
              className="w-full rounded-lg border border-zinc-700 bg-zinc-950 px-3 py-2 text-sm text-white outline-none focus:border-indigo-500 disabled:opacity-50"
            >
              {isFreePlan ? (
                <option value="daily">Manual only (Free)</option>
              ) : (
                <>
                  <option value="daily">Daily (Automated)</option>
                  <option value="6h">Every 6 Hours</option>
                </>
              )}
            </select>
          </div>

          <div className="md:col-span-4">
            <label htmlFor="add-webhook" className="mb-1 block text-[11px] font-medium text-zinc-400">
              Slack or JSON Webhook URL{" "}
              {isFreePlan ? (
                <button
                  type="button"
                  onClick={() => setShowUpgradePanel(true)}
                  className="text-cyan-400 underline hover:text-cyan-300"
                >
                  (Pro / Agency)
                </button>
              ) : (
                <span className="text-zinc-500">(optional)</span>
              )}
            </label>
            <input
              id="add-webhook"
              type="url"
              disabled={atLimit || submitting || isFreePlan}
              value={isFreePlan ? "" : webhookUrl}
              onChange={(e) => setWebhookUrl(e.target.value)}
              placeholder={
                isFreePlan
                  ? "Upgrade to Pro ($29/mo) for automated Slack & webhook alerts"
                  : "https://hooks.slack.com/services/..."
              }
              className="w-full rounded-lg border border-zinc-700 bg-zinc-950 px-3 py-2 text-sm text-white placeholder-zinc-500 outline-none focus:border-indigo-500 disabled:opacity-50"
            />
          </div>

          <div className="flex items-end md:col-span-2">
            <button
              type="submit"
              disabled={atLimit || submitting}
              className="inline-flex w-full items-center justify-center gap-1.5 rounded-lg bg-indigo-600 px-3.5 py-2 text-sm font-semibold text-white hover:bg-indigo-500 disabled:cursor-not-allowed disabled:opacity-50"
            >
              <Plus className="h-4 w-4" />
              {submitting ? "Scanning..." : "Monitor"}
            </button>
          </div>
        </div>

        {atLimit && (
          <p className="mt-3 text-xs text-amber-300">
            You have reached the {user.domainLimit}-domain limit for {formatPlanName(user.planTier)}.{" "}
            <button
              type="button"
              onClick={() => setShowUpgradePanel(true)}
              className="underline hover:text-amber-200"
            >
              Upgrade to Pro Monitor (10 domains) or Agency (50 domains)
            </button>{" "}
            or remove an existing domain below.
          </p>
        )}
      </form>

      {/* Monitored Domains List */}
      <div className="rounded-2xl border border-zinc-800 bg-zinc-900/60 overflow-hidden">
        <div className="border-b border-zinc-800 px-5 py-4 flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
          <div className="flex items-center gap-2 text-sm font-semibold text-white">
            <Activity className="h-4 w-4 text-indigo-400" />
            Active Watchlist ({domains.length})
          </div>
          <div className="flex flex-wrap items-center gap-2">
            <label
              htmlFor="agency-brand-input"
              className="inline-flex items-center gap-1.5 text-[11px] text-zinc-400"
            >
              <Building2 className="h-3.5 w-3.5 text-cyan-400" />
              <span>White-Label PDF Brand:</span>
            </label>
            {isAgencyPlan ? (
              <input
                id="agency-brand-input"
                type="text"
                maxLength={60}
                value={agencyBrandName}
                onChange={(e) => handleAgencyBrandChange(e.target.value)}
                placeholder="Your Agency Name (Unbranded PDF)"
                className="w-60 rounded-lg border border-zinc-700 bg-zinc-950 px-2.5 py-1 text-xs text-white placeholder-zinc-500 outline-none focus:border-cyan-500"
              />
            ) : (
              <button
                type="button"
                onClick={() => setShowUpgradePanel(true)}
                className="rounded-lg border border-zinc-700 bg-zinc-950 px-2.5 py-1 text-[11px] text-cyan-300 hover:border-cyan-500/60"
              >
                Unbranded Agency PDFs ($99/mo) →
              </button>
            )}
          </div>
        </div>

        {domains.length === 0 ? (
          <div className="px-6 py-12 text-center">
            <p className="text-sm font-medium text-zinc-300">No storefronts monitored yet.</p>
            <p className="mt-1 text-xs text-zinc-500">
              Add your first domain above (e.g. <code className="text-zinc-300">spanx.com</code>) to record a
              baseline score and enable live regression checks.
            </p>
          </div>
        ) : (
          <div className="divide-y divide-zinc-800/80">
            {domains.map((item) => {
              const historyBundle = historyByDomainId[item.id];
              const isExpanded = expandedHistoryId === item.id;
              return (
                <div key={item.id} className="px-5 py-4">
                  <div className="flex flex-col gap-4 lg:flex-row lg:items-center lg:justify-between">
                    <div className="min-w-0 space-y-1.5">
                      <div className="flex flex-wrap items-center gap-2.5">
                        <span
                          className={`inline-flex items-center rounded-md border px-2 py-0.5 font-mono text-xs font-bold ${gradeBadgeClass(
                            item.lastGrade,
                            item.lastWafActive
                          )}`}
                        >
                          {item.lastWafActive ? "N/A" : item.lastGrade}
                        </span>
                        <Link
                          href={`/report/${encodeURIComponent(item.domain)}`}
                          className="font-mono text-sm font-semibold text-white hover:text-indigo-300"
                        >
                          {item.domain}
                        </Link>
                        <span className="rounded-full border border-zinc-800 bg-zinc-950 px-2 py-0.5 text-[11px] text-zinc-400">
                          {item.cadence === "manual" || isFreePlan
                            ? "Manual only"
                            : item.cadence === "6h"
                              ? "Every 6h"
                              : "Daily"}
                        </span>
                        <span
                          className={`rounded-full px-2 py-0.5 text-[11px] ${
                            item.lastApplePay
                              ? "bg-emerald-500/15 text-emerald-300"
                              : "bg-zinc-800 text-zinc-400"
                          }`}
                        >
                          Apple Pay: {item.lastApplePay ? "Verified" : "Not Verified"}
                        </span>
                        <span
                          className={`rounded-full px-2 py-0.5 text-[11px] ${
                            item.lastUcp
                              ? "bg-indigo-500/15 text-indigo-300"
                              : "bg-zinc-800 text-zinc-400"
                          }`}
                        >
                          UCP: {item.lastUcp ? "Observed" : "Not Observed"}
                        </span>
                      </div>

                      <p className="text-xs text-zinc-400">
                        {item.lastDiffSummary ?? "Baseline recorded"}
                        {!item.lastWafActive && item.lastCombinedScore !== null && (
                          <span className="ml-2 font-mono text-zinc-500">
                            (Combined {item.lastCombinedScore} · Track A {item.lastTrackAScore ?? "—"} · Track B{" "}
                            {item.lastTrackBScore ?? "—"})
                          </span>
                        )}
                      </p>
                      {item.lastCheckedAt && (
                        <p className="text-[11px] text-zinc-500">
                          Last checked {new Date(item.lastCheckedAt).toUTCString()}
                          {item.hasAlertWebhook ? ` · Alerts via ${item.alertChannel}` : " · No alert webhook set"}
                        </p>
                      )}
                    </div>

                    <div className="flex flex-wrap items-center gap-2 shrink-0">
                      <button
                        type="button"
                        disabled={checkingId === item.id}
                        onClick={() => void handleCheckNow(item)}
                        className="inline-flex items-center gap-1.5 rounded-lg border border-zinc-700 bg-zinc-950 px-3 py-1.5 text-xs font-medium text-zinc-200 hover:bg-zinc-800 disabled:opacity-50"
                      >
                        <RefreshCw className={`h-3.5 w-3.5 ${checkingId === item.id ? "animate-spin" : ""}`} />
                        {checkingId === item.id ? "Checking..." : "Check Now"}
                      </button>

                      <button
                        type="button"
                        onClick={() => void handleToggleHistory(item)}
                        className={`inline-flex items-center gap-1.5 rounded-lg border px-3 py-1.5 text-xs font-medium transition ${
                          isExpanded
                            ? "border-cyan-500/50 bg-cyan-500/15 text-cyan-200"
                            : "border-zinc-700 bg-zinc-950 text-zinc-200 hover:bg-zinc-800"
                        }`}
                      >
                        <Clock className="h-3.5 w-3.5" />
                        History
                      </button>

                      <button
                        type="button"
                        disabled={exportingPdfId === item.id}
                        onClick={() => void handleExportClientPdf(item)}
                        className="inline-flex items-center gap-1.5 rounded-lg border border-emerald-500/30 bg-emerald-500/10 px-3 py-1.5 text-xs font-medium text-emerald-200 hover:bg-emerald-500/20 disabled:opacity-50"
                      >
                        <FileText className="h-3.5 w-3.5" />
                        {exportingPdfId === item.id
                          ? "Preparing..."
                          : isAgencyPlan
                            ? "White-Label PDF"
                            : "Audit PDF"}
                      </button>

                      {item.hasAlertWebhook && (
                        <button
                          type="button"
                          disabled={testingId === item.id}
                          onClick={() => void handleTestAlert(item)}
                          className="inline-flex items-center gap-1.5 rounded-lg border border-indigo-500/30 bg-indigo-500/10 px-3 py-1.5 text-xs font-medium text-indigo-200 hover:bg-indigo-500/20 disabled:opacity-50"
                        >
                          <Send className="h-3.5 w-3.5" />
                          {testingId === item.id ? "Sending..." : "Test Alert"}
                        </button>
                      )}

                      <Link
                        href={`/report/${encodeURIComponent(item.domain)}`}
                        className="inline-flex items-center gap-1 rounded-lg border border-zinc-800 px-3 py-1.5 text-xs text-zinc-300 hover:border-zinc-700 hover:text-white"
                      >
                        Report
                        <ExternalLink className="h-3 w-3" />
                      </Link>

                      <button
                        type="button"
                        disabled={deletingId === item.id}
                        onClick={() => void handleDeleteDomain(item)}
                        aria-label={`Remove ${item.domain}`}
                        className="inline-flex items-center rounded-lg border border-zinc-800 p-1.5 text-zinc-400 hover:border-rose-500/40 hover:bg-rose-500/10 hover:text-rose-300 disabled:opacity-50"
                      >
                        <Trash2 className="h-3.5 w-3.5" />
                      </button>
                    </div>
                  </div>

                  {/* Expandable Longitudinal Score History & Diff Timeline */}
                  {isExpanded && (
                    <div className="mt-4 rounded-xl border border-zinc-800 bg-zinc-950/80 p-4">
                      <div className="flex flex-wrap items-center justify-between gap-2 pb-3 border-b border-zinc-800">
                        <span className="font-mono text-xs font-semibold text-cyan-300">
                          Longitudinal Score History &amp; Diffs — {item.domain}
                        </span>
                        <span className="text-[11px] text-zinc-500">
                          Showing latest {historyBundle?.history.length ?? 0} recorded passive snapshots
                        </span>
                      </div>

                      {historyLoadingId === item.id ? (
                        <p className="py-4 text-xs text-zinc-400">Loading historical snapshots...</p>
                      ) : !historyBundle || historyBundle.history.length === 0 ? (
                        <p className="py-4 text-xs text-zinc-400">
                          No historical snapshots stored yet. Run &quot;Check Now&quot; to record a baseline point.
                        </p>
                      ) : (
                        <div className="mt-3 space-y-3">
                          {/* Mini Score Trend Sparkbar */}
                          <div className="flex items-end gap-1.5 h-16 px-2 py-2 rounded-lg border border-zinc-800/70 bg-zinc-900/60">
                            {[...historyBundle.history]
                              .slice(0, 20)
                              .reverse()
                              .map((pt) => {
                                const h = pt.wafActive || pt.combinedScore === null ? 15 : Math.max(12, pt.combinedScore);
                                const barColor =
                                  pt.wafActive || pt.combinedScore === null
                                    ? "bg-zinc-600"
                                    : pt.combinedScore >= 80
                                      ? "bg-emerald-400"
                                      : pt.combinedScore >= 60
                                        ? "bg-cyan-400"
                                        : "bg-amber-400";
                                return (
                                  <div
                                    key={pt.id}
                                    title={`${pt.scannedAt.slice(0, 16).replace("T", " ")} UTC — ${pt.grade} (${pt.combinedScore ?? "N/A"}/100)`}
                                    className="flex-1 flex flex-col items-center justify-end h-full"
                                  >
                                    <div
                                      className={`w-full max-w-[18px] rounded-t ${barColor}`}
                                      style={{ height: `${h}%` }}
                                    />
                                  </div>
                                );
                              })}
                          </div>

                          <div className="overflow-x-auto">
                            <table className="w-full text-left font-mono text-[11px]">
                              <thead className="text-zinc-500 border-b border-zinc-800">
                                <tr>
                                  <th className="py-1.5 pr-3">Observed UTC</th>
                                  <th className="py-1.5 pr-3">Grade</th>
                                  <th className="py-1.5 pr-3">Combined</th>
                                  <th className="py-1.5 pr-3">Track A</th>
                                  <th className="py-1.5 pr-3">Track B</th>
                                  <th className="py-1.5 pr-3">Diff</th>
                                  <th className="py-1.5">Source</th>
                                </tr>
                              </thead>
                              <tbody className="divide-y divide-zinc-800/60 text-zinc-300">
                                {historyBundle.history.slice(0, 12).map((pt) => (
                                  <tr key={pt.id}>
                                    <td className="py-1.5 pr-3 text-zinc-400">
                                      {pt.scannedAt.slice(0, 19).replace("T", " ")}
                                    </td>
                                    <td className="py-1.5 pr-3 font-semibold">{pt.grade}</td>
                                    <td className="py-1.5 pr-3">{pt.combinedScore ?? "N/A"}</td>
                                    <td className="py-1.5 pr-3">{pt.trackAScore ?? "N/A"}</td>
                                    <td className="py-1.5 pr-3">{pt.trackBScore ?? "N/A"}</td>
                                    <td className="py-1.5 pr-3">
                                      {pt.scoreDelta === null ? (
                                        <span className="text-zinc-500">—</span>
                                      ) : pt.scoreDelta > 0 ? (
                                        <span className="text-emerald-400">+{pt.scoreDelta}</span>
                                      ) : pt.scoreDelta < 0 ? (
                                        <span className="text-rose-400">{pt.scoreDelta}</span>
                                      ) : (
                                        <span className="text-zinc-500">0</span>
                                      )}
                                    </td>
                                    <td className="py-1.5 text-zinc-500">{pt.scanMode}</td>
                                  </tr>
                                ))}
                              </tbody>
                            </table>
                          </div>
                        </div>
                      )}
                    </div>
                  )}
                </div>
              );
            })}
          </div>
        )}
      </div>
    </div>
  );
}

export default function MonitorAppPage() {
  return (
    <Suspense
      fallback={
        <div className="mx-auto max-w-5xl px-4 py-16 text-center text-sm text-zinc-400">
          Loading CheckoutLint Monitor Workspace...
        </div>
      }
    >
      <MonitorAppInner />
    </Suspense>
  );
}
