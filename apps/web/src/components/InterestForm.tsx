"use client";

import { useState } from "react";
import Link from "next/link";
import { BRAND } from "@checkoutlint/shared";
import { CheckCircle2, Loader2, Send } from "lucide-react";

export function InterestForm() {
  const [planTier, setPlanTier] = useState<"pro_monitor" | "agency" | "enterprise">("pro_monitor");
  const [workEmail, setWorkEmail] = useState("");
  const [primaryDomain, setPrimaryDomain] = useState("");
  const [notes, setNotes] = useState("");
  const [submitting, setSubmitting] = useState(false);
  const [successMsg, setSuccessMsg] = useState<string | null>(null);
  const [errorMsg, setErrorMsg] = useState<string | null>(null);

  async function handleSubmit(e: React.FormEvent) {
    e.preventDefault();
    setSubmitting(true);
    setSuccessMsg(null);
    setErrorMsg(null);

    try {
      const res = await fetch("/api/v1/interest", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ planTier, workEmail, primaryDomain, notes }),
      });
      const json = (await res.json()) as { ok?: boolean; message?: string };
      if (!res.ok || !json.ok) {
        throw new Error(json.message ?? "Unable to submit request.");
      }
      setSuccessMsg(
        json.message ?? "Early-access request recorded. We will email you shortly."
      );
      setWorkEmail("");
      setPrimaryDomain("");
      setNotes("");
    } catch (err) {
      setErrorMsg(err instanceof Error ? err.message : "Request failed.");
    } finally {
      setSubmitting(false);
    }
  }

  return (
    <form
      onSubmit={(e) => void handleSubmit(e)}
      className="rounded-2xl border border-slate-800 bg-[#0F172A] p-6 sm:p-8"
    >
      <h2 className="text-lg font-semibold text-slate-100">
        Request Pro Monitoring, Agency Access, or Enterprise Dataset Sample
      </h2>
      <p className="mt-1.5 text-xs text-slate-400">
        Need Pro or Agency monitoring right away?{" "}
        <Link href="/login?mode=register" className="text-cyan-400 underline">
          Create a free Monitor Workspace now
        </Link>
        , or leave your work email below for Enterprise telemetry samples and priority onboarding.
        See our{" "}
        <Link href="/privacy" className="text-cyan-400 underline">
          Privacy Policy
        </Link>
        .
      </p>

      <div className="mt-5 grid gap-4 sm:grid-cols-2">
        <div>
          <label htmlFor="interest-tier" className="block text-xs font-medium text-slate-300">
            Plan Tier
          </label>
          <select
            id="interest-tier"
            value={planTier}
            onChange={(e) =>
              setPlanTier(e.target.value as "pro_monitor" | "agency" | "enterprise")
            }
            className="mt-1.5 w-full rounded-xl border border-slate-700 bg-slate-950 px-3.5 py-2.5 text-sm text-slate-100 focus:border-cyan-500 focus:outline-none"
          >
            <option value="pro_monitor">Pro Monitor ($29/mo · 10 domains + Slack alerts)</option>
            <option value="agency">Agency / Platform ($99/mo · 50 domains + PDF + API)</option>
            <option value="enterprise">Enterprise Telemetry ($25K+/yr · Top-100K feed)</option>
          </select>
        </div>

        <div>
          <label htmlFor="interest-email" className="block text-xs font-medium text-slate-300">
            Work Email
          </label>
          <input
            id="interest-email"
            type="email"
            required
            value={workEmail}
            onChange={(e) => setWorkEmail(e.target.value)}
            placeholder="engineering@yourstore.com"
            className="mt-1.5 w-full rounded-xl border border-slate-700 bg-slate-950 px-3.5 py-2.5 font-mono text-sm text-slate-100 placeholder:text-slate-500 focus:border-cyan-500 focus:outline-none"
          />
        </div>

        <div>
          <label htmlFor="interest-domain" className="block text-xs font-medium text-slate-300">
            Primary Storefront Domain (Optional)
          </label>
          <input
            id="interest-domain"
            type="text"
            value={primaryDomain}
            onChange={(e) => setPrimaryDomain(e.target.value)}
            placeholder="yourstore.com"
            className="mt-1.5 w-full rounded-xl border border-slate-700 bg-slate-950 px-3.5 py-2.5 font-mono text-sm text-slate-100 placeholder:text-slate-500 focus:border-cyan-500 focus:outline-none"
          />
        </div>

        <div>
          <label htmlFor="interest-notes" className="block text-xs font-medium text-slate-300">
            Monitoring / Dataset Needs (Optional)
          </label>
          <input
            id="interest-notes"
            type="text"
            value={notes}
            onChange={(e) => setNotes(e.target.value)}
            placeholder="e.g. Daily Apple Pay + UCP Slack alerts across 12 Shopify Plus stores"
            className="mt-1.5 w-full rounded-xl border border-slate-700 bg-slate-950 px-3.5 py-2.5 text-sm text-slate-100 placeholder:text-slate-500 focus:border-cyan-500 focus:outline-none"
          />
        </div>
      </div>

      <div className="mt-5 flex flex-wrap items-center justify-between gap-3">
        <span className="font-mono text-[11px] text-slate-500">
          Direct enterprise inquiries:{" "}
          <a
            href={`mailto:${BRAND.emails.partners}`}
            className="text-cyan-400 underline hover:text-cyan-300"
          >
            {BRAND.emails.partners}
          </a>
        </span>
        <button
          type="submit"
          disabled={submitting}
          className="inline-flex items-center gap-2 rounded-xl bg-cyan-500 px-5 py-2.5 text-xs font-semibold text-slate-950 transition hover:bg-cyan-400 disabled:opacity-50"
        >
          {submitting ? <Loader2 className="h-3.5 w-3.5 animate-spin" /> : <Send className="h-3.5 w-3.5" />}
          <span>Reserve Early Access</span>
        </button>
      </div>

      {successMsg && (
        <div className="mt-4 flex items-center gap-2 rounded-xl border border-emerald-500/40 bg-emerald-500/10 p-3.5 text-xs text-emerald-200">
          <CheckCircle2 className="h-4 w-4 shrink-0 text-emerald-400" />
          <span>{successMsg}</span>
        </div>
      )}

      {errorMsg && (
        <div className="mt-4 rounded-xl border border-amber-500/40 bg-amber-500/10 p-3.5 text-xs text-amber-200">
          {errorMsg}
        </div>
      )}
    </form>
  );
}
