"use client";

import { Suspense, useState } from "react";
import Link from "next/link";
import { useRouter, useSearchParams } from "next/navigation";
import { ArrowRight, Bell, CheckCircle2, Lock, ShieldCheck } from "lucide-react";

const PLAN_LABELS: Record<string, string> = {
  pro: "Pro Monitor ($29/mo · up to 10 domains)",
  agency: "Agency ($99/mo · up to 50 domains)",
  free: "Free Sandbox (1 manual monitored domain)",
};

function LoginFormInner() {
  const router = useRouter();
  const searchParams = useSearchParams();
  const initialMode = searchParams.get("mode") === "register" || Boolean(searchParams.get("plan"))
    ? "register"
    : "login";
  const requestedPlan = searchParams.get("plan") ?? "";
  const requestedInterval = searchParams.get("interval") === "annual" ? "annual" : "monthly";

  const [mode, setMode] = useState<"login" | "register">(initialMode);
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setError(null);
    setLoading(true);
    try {
      const endpoint = mode === "register" ? "/api/v1/auth/register" : "/api/v1/auth/login";
      const res = await fetch(endpoint, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ email: email.trim(), password }),
      });
      const data = (await res.json().catch(() => ({}))) as { ok?: boolean; message?: string };
      if (!res.ok || !data.ok) {
        setError(data.message ?? "Authentication failed. Check your credentials and try again.");
        setLoading(false);
        return;
      }
      const nextPath =
        requestedPlan === "pro" || requestedPlan === "agency"
          ? `/app?plan=${encodeURIComponent(requestedPlan)}&interval=${encodeURIComponent(requestedInterval)}`
          : "/app";
      router.push(nextPath);
      router.refresh();
    } catch {
      setError("Network error while contacting authentication service.");
      setLoading(false);
    }
  };

  return (
    <div className="mx-auto max-w-5xl px-4 py-12 sm:px-6 lg:px-8">
      <div className="grid gap-10 lg:grid-cols-12 lg:items-start">
        <div className="lg:col-span-6 space-y-5">
          <div className="inline-flex items-center gap-2 rounded-full border border-indigo-500/30 bg-indigo-500/10 px-3 py-1 text-xs font-semibold text-indigo-300">
            <Bell className="h-3.5 w-3.5" />
            Pro Monitor Workspace
          </div>
          <h1 className="text-3xl font-bold tracking-tight text-white sm:text-4xl">
            Catch Safari Apple Pay &amp; protocol regressions before revenue drops.
          </h1>
          <p className="text-sm leading-relaxed text-zinc-400">
            Zero checkout JS scripts and zero GitHub repo access required. Monitor storefronts on an
            automated daily or 6-hour passive edge schedule, inspect longitudinal score diffs, and
            route encrypted Slack or JSON webhook alerts whenever Apple Pay verification, Payment
            CSP, Google UCP, Stripe ACP, or live AI search-crawler policies shift unexpectedly.
          </p>

          {requestedPlan && PLAN_LABELS[requestedPlan] && (
            <div className="rounded-xl border border-emerald-500/30 bg-emerald-500/10 p-4 text-xs text-emerald-200">
              <strong className="text-emerald-300">Selected plan:</strong> {PLAN_LABELS[requestedPlan]}.
              Create your workspace now and activate instant live checkout via Paddle Billing inside{" "}
              <code className="text-emerald-100">/app</code>.
            </div>
          )}

          <ul className="space-y-3 text-sm text-zinc-300">
            <li className="flex items-start gap-2.5">
              <CheckCircle2 className="mt-0.5 h-4 w-4 shrink-0 text-emerald-400" />
              <span>Instant Free Sandbox workspace — test 1 storefront at $0 with manual Check Now diffs.</span>
            </li>
            <li className="flex items-start gap-2.5">
              <CheckCircle2 className="mt-0.5 h-4 w-4 shrink-0 text-emerald-400" />
              <span>Alert webhooks (Slack &amp; JSON) encrypted at rest using AES-256-GCM in Cloudflare D1.</span>
            </li>
            <li className="flex items-start gap-2.5">
              <CheckCircle2 className="mt-0.5 h-4 w-4 shrink-0 text-emerald-400" />
              <span>Neutral Edge WAF handling — transient bot challenges never trigger false regression pages.</span>
            </li>
          </ul>

          <div className="rounded-xl border border-zinc-800 bg-zinc-900/50 p-4 text-xs text-zinc-400">
            <div className="flex items-center gap-2 font-semibold text-zinc-200">
              <Lock className="h-3.5 w-3.5 text-indigo-400" />
              Strict Session Cookie Scope
            </div>
            <p className="mt-1.5 leading-relaxed">
              The public CheckoutLint scanner remains 100% cookieless. Signing in here sets a single{" "}
              <code className="text-zinc-200">HttpOnly; Secure; SameSite=Lax</code> session cookie solely to
              authenticate your <code className="text-zinc-200">/app</code> workspace. See our{" "}
              <Link href="/privacy" className="text-indigo-400 hover:underline">
                Privacy Policy
              </Link>{" "}
              and{" "}
              <Link href="/terms" className="text-indigo-400 hover:underline">
                Terms of Service
              </Link>
              .
            </p>
          </div>
        </div>

        <div className="lg:col-span-6">
          <div className="rounded-2xl border border-zinc-800 bg-zinc-900/80 p-6 shadow-2xl sm:p-8">
            <div className="grid grid-cols-2 rounded-xl border border-zinc-800 bg-zinc-950 p-1">
              <button
                type="button"
                onClick={() => {
                  setMode("login");
                  setError(null);
                }}
                className={`rounded-lg py-2 text-xs font-semibold transition-colors ${
                  mode === "login"
                    ? "bg-indigo-600 text-white"
                    : "text-zinc-400 hover:text-zinc-200"
                }`}
              >
                Sign In
              </button>
              <button
                type="button"
                onClick={() => {
                  setMode("register");
                  setError(null);
                }}
                className={`rounded-lg py-2 text-xs font-semibold transition-colors ${
                  mode === "register"
                    ? "bg-indigo-600 text-white"
                    : "text-zinc-400 hover:text-zinc-200"
                }`}
              >
                Create Free Account
              </button>
            </div>

            <form onSubmit={handleSubmit} className="mt-6 space-y-4">
              <div>
                <label htmlFor="monitor-email" className="block text-xs font-medium text-zinc-300">
                  Work Email
                </label>
                <input
                  id="monitor-email"
                  type="email"
                  required
                  autoComplete="email"
                  value={email}
                  onChange={(e) => setEmail(e.target.value)}
                  placeholder="eng@yourstore.com"
                  className="mt-1.5 w-full rounded-xl border border-zinc-700 bg-zinc-950 px-3.5 py-2.5 text-sm text-white placeholder-zinc-500 outline-none focus:border-indigo-500"
                />
              </div>

              <div>
                <label htmlFor="monitor-password" className="block text-xs font-medium text-zinc-300">
                  Password {mode === "register" && <span className="text-zinc-500">(min 8 characters)</span>}
                </label>
                <input
                  id="monitor-password"
                  type="password"
                  required
                  minLength={8}
                  autoComplete={mode === "register" ? "new-password" : "current-password"}
                  value={password}
                  onChange={(e) => setPassword(e.target.value)}
                  placeholder="••••••••••••"
                  className="mt-1.5 w-full rounded-xl border border-zinc-700 bg-zinc-950 px-3.5 py-2.5 text-sm text-white placeholder-zinc-500 outline-none focus:border-indigo-500"
                />
              </div>

              {error && (
                <div className="rounded-lg border border-rose-500/30 bg-rose-500/10 px-3.5 py-2.5 text-xs text-rose-200">
                  {error}
                </div>
              )}

              <button
                type="submit"
                disabled={loading}
                className="inline-flex w-full items-center justify-center gap-2 rounded-xl bg-indigo-600 px-4 py-3 text-sm font-semibold text-white transition-colors hover:bg-indigo-500 disabled:opacity-50"
              >
                {loading
                  ? mode === "register"
                    ? "Creating workspace..."
                    : "Signing in..."
                  : mode === "register"
                    ? "Create Free Monitoring Workspace"
                    : "Sign In to Monitor Dashboard"}
                <ArrowRight className="h-4 w-4" />
              </button>
            </form>

            <div className="mt-6 flex items-center justify-between border-t border-zinc-800 pt-4 text-xs text-zinc-500">
              <span className="inline-flex items-center gap-1.5">
                <ShieldCheck className="h-3.5 w-3.5 text-emerald-400" />
                PBKDF2-SHA256 hashed credentials
              </span>
              <Link href="/pricing" className="text-indigo-400 hover:underline">
                Compare Plans →
              </Link>
            </div>
          </div>
        </div>
      </div>
    </div>
  );
}

export default function LoginPage() {
  return (
    <Suspense
      fallback={
        <div className="mx-auto max-w-md px-4 py-16 text-center text-sm text-zinc-400">
          Loading Pro Monitor authentication...
        </div>
      }
    >
      <LoginFormInner />
    </Suspense>
  );
}
