"use client";

import { Suspense, useCallback, useEffect, useState } from "react";
import Link from "next/link";
import { useRouter, useSearchParams } from "next/navigation";
import { PADDLE_BILLING, type BillingInterval, type PaidMonitorPlanTier } from "@checkoutlint/shared";
import { openPaddlePlanCheckout } from "@/lib/paddle-client";
import {
  Activity,
  ArrowRight,
  Bell,
  CheckCircle2,
  CreditCard,
  ExternalLink,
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
  }, [loadWorkspace]);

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
              value={cadence}
              onChange={(e) => setCadence(e.target.value as "daily" | "6h")}
              disabled={atLimit || submitting}
              className="w-full rounded-lg border border-zinc-700 bg-zinc-950 px-3 py-2 text-sm text-white outline-none focus:border-indigo-500 disabled:opacity-50"
            >
              <option value="daily">Daily</option>
              <option value="6h" disabled={user.planTier === "free_sandbox"}>
                6 Hours {user.planTier === "free_sandbox" ? "(Pro)" : ""}
              </option>
            </select>
          </div>

          <div className="md:col-span-4">
            <label htmlFor="add-webhook" className="mb-1 block text-[11px] font-medium text-zinc-400">
              Slack or JSON Webhook URL <span className="text-zinc-500">(optional)</span>
            </label>
            <input
              id="add-webhook"
              type="url"
              disabled={atLimit || submitting}
              value={webhookUrl}
              onChange={(e) => setWebhookUrl(e.target.value)}
              placeholder="https://hooks.slack.com/services/..."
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
        <div className="border-b border-zinc-800 px-5 py-4 flex items-center justify-between">
          <div className="flex items-center gap-2 text-sm font-semibold text-white">
            <Activity className="h-4 w-4 text-indigo-400" />
            Active Watchlist ({domains.length})
          </div>
          <span className="text-xs text-zinc-500">Passive read-only probes · Neutral Edge WAF guard</span>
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
            {domains.map((item) => (
              <div
                key={item.id}
                className="flex flex-col gap-4 px-5 py-4 lg:flex-row lg:items-center lg:justify-between"
              >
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
                      {item.cadence === "6h" ? "Every 6h" : "Daily"}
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
            ))}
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
