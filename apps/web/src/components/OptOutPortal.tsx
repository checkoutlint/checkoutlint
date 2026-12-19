"use client";

import { useState } from "react";
import { BRAND } from "@checkoutlint/shared";
import { Check, CheckCircle2, Clipboard, Loader2, ShieldOff } from "lucide-react";

interface InitiateResponse {
  requestId: string;
  domain: string;
  etldPlusOne: string;
  scope: "exact" | "wildcard_subdomains";
  method: "dns_txt" | "well_known_file";
  tokenValue: string;
  expiresAt: string;
  instructions: string;
}

export function OptOutPortal({ defaultDomain = "" }: { defaultDomain?: string }) {
  const [domain, setDomain] = useState(defaultDomain);
  const [scope, setScope] = useState<"exact" | "wildcard_subdomains">("exact");
  const [method, setMethod] = useState<"dns_txt" | "well_known_file">("dns_txt");
  const [loading, setLoading] = useState(false);
  const [challenge, setChallenge] = useState<InitiateResponse | null>(null);
  const [verifyMsg, setVerifyMsg] = useState<string | null>(null);
  const [verified, setVerified] = useState(false);
  const [errorMsg, setErrorMsg] = useState<string | null>(null);
  const [copied, setCopied] = useState(false);

  async function handleInitiate(e: React.FormEvent) {
    e.preventDefault();
    setLoading(true);
    setErrorMsg(null);
    setVerifyMsg(null);
    setVerified(false);

    try {
      const res = await fetch("/api/v1/opt-out/initiate", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ domain, scope, method }),
      });
      const json = (await res.json()) as InitiateResponse & { message?: string };
      if (!res.ok) {
        throw new Error(json.message ?? "Unable to generate opt-out challenge.");
      }
      setChallenge(json);
    } catch (err) {
      setErrorMsg(err instanceof Error ? err.message : "Failed to initiate opt-out.");
    } finally {
      setLoading(false);
    }
  }

  async function handleVerify() {
    if (!challenge) return;
    setLoading(true);
    setErrorMsg(null);
    setVerifyMsg(null);

    try {
      const res = await fetch("/api/v1/opt-out/verify", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ requestId: challenge.requestId }),
      });
      const json = (await res.json()) as { verified?: boolean; message?: string };
      if (!res.ok || !json.verified) {
        setErrorMsg(json.message ?? "Token not detected yet.");
      } else {
        setVerified(true);
        setVerifyMsg(json.message ?? "Domain verified and opted out.");
      }
    } catch {
      setErrorMsg("Verification check failed. Please retry.");
    } finally {
      setLoading(false);
    }
  }

  async function copyToken(value: string) {
    try {
      await navigator.clipboard.writeText(value);
      setCopied(true);
      setTimeout(() => setCopied(false), 2000);
    } catch {
      // Ignore
    }
  }

  return (
    <div className="space-y-6">
      <form
        onSubmit={(e) => void handleInitiate(e)}
        className="rounded-2xl border border-slate-800 bg-[#0F172A] p-6"
      >
        <div className="flex items-center gap-2 text-sm font-semibold text-slate-100">
          <ShieldOff className="h-4 w-4 text-cyan-400" />
          <span>Step 1 — Generate Domain Control Challenge (100% Free &amp; Zero-PII)</span>
        </div>
        <p className="mt-1.5 text-xs text-slate-400">
          No account or personal email required. Prove domain control via a DNS TXT record or a{" "}
          <code className="font-mono text-slate-300">{BRAND.optOutWellKnownPath}</code> file to
          immediately purge cached snapshots and return HTTP 410 Gone.
        </p>

        <div className="mt-5 grid gap-4 sm:grid-cols-2">
          <div className="sm:col-span-2">
            <label htmlFor="optout-domain" className="block text-xs font-medium text-slate-300">
              Domain Name
            </label>
            <input
              id="optout-domain"
              type="text"
              required
              value={domain}
              onChange={(e) => setDomain(e.target.value)}
              placeholder="yourstore.com"
              className="mt-1.5 w-full rounded-xl border border-slate-700 bg-slate-950 px-3.5 py-2.5 font-mono text-sm text-slate-100 placeholder:text-slate-500 focus:border-cyan-500 focus:outline-none"
            />
          </div>

          <div>
            <label className="block text-xs font-medium text-slate-300">Exclusion Scope</label>
            <select
              value={scope}
              onChange={(e) => setScope(e.target.value as "exact" | "wildcard_subdomains")}
              className="mt-1.5 w-full rounded-xl border border-slate-700 bg-slate-950 px-3 py-2.5 text-xs text-slate-200 focus:border-cyan-500 focus:outline-none"
            >
              <option value="exact">Exact hostname only</option>
              <option value="wildcard_subdomains">Registrable root &amp; all subdomains</option>
            </select>
          </div>

          <div>
            <label className="block text-xs font-medium text-slate-300">Verification Method</label>
            <select
              value={method}
              onChange={(e) => setMethod(e.target.value as "dns_txt" | "well_known_file")}
              className="mt-1.5 w-full rounded-xl border border-slate-700 bg-slate-950 px-3 py-2.5 text-xs text-slate-200 focus:border-cyan-500 focus:outline-none"
            >
              <option value="dns_txt">DNS TXT Record (Recommended)</option>
              <option value="well_known_file">HTTPS {BRAND.optOutWellKnownPath}</option>
            </select>
          </div>
        </div>

        <button
          type="submit"
          disabled={loading}
          className="mt-5 inline-flex items-center gap-2 rounded-xl bg-cyan-500 px-5 py-2.5 text-xs font-semibold text-slate-950 transition hover:bg-cyan-400 disabled:opacity-50"
        >
          {loading && <Loader2 className="h-3.5 w-3.5 animate-spin" />}
          <span>Generate Verification Token</span>
        </button>
      </form>

      {challenge && (
        <div className="rounded-2xl border border-cyan-500/35 bg-cyan-500/5 p-6">
          <h3 className="text-sm font-semibold text-cyan-200">
            Step 2 — Publish Verification Token &amp; Confirm
          </h3>
          <p className="mt-1.5 text-xs text-slate-300">{challenge.instructions}</p>

          <div className="mt-3 flex items-center justify-between gap-2 rounded-xl border border-slate-800 bg-slate-950 px-4 py-3 font-mono text-xs text-cyan-300">
            <span className="break-all">{challenge.tokenValue}</span>
            <button
              type="button"
              onClick={() => void copyToken(challenge.tokenValue)}
              className="inline-flex shrink-0 items-center gap-1 rounded-md border border-slate-700 px-2.5 py-1 text-slate-200 hover:border-cyan-500"
            >
              {copied ? <Check className="h-3.5 w-3.5 text-emerald-400" /> : <Clipboard className="h-3.5 w-3.5" />}
              <span>{copied ? "Copied" : "Copy"}</span>
            </button>
          </div>

          <p className="mt-2 font-mono text-[11px] text-slate-500">
            Token expires: {challenge.expiresAt}
          </p>

          <button
            type="button"
            disabled={loading || verified}
            onClick={() => void handleVerify()}
            className="mt-4 inline-flex items-center gap-2 rounded-xl border border-emerald-500/50 bg-emerald-500/15 px-5 py-2.5 text-xs font-semibold text-emerald-300 transition hover:bg-emerald-500/25 disabled:opacity-50"
          >
            {loading && <Loader2 className="h-3.5 w-3.5 animate-spin" />}
            <span>Verify &amp; Permanently Opt Out</span>
          </button>
        </div>
      )}

      {verified && verifyMsg && (
        <div className="flex items-start gap-3 rounded-xl border border-emerald-500/40 bg-emerald-500/10 p-4 text-xs text-emerald-200">
          <CheckCircle2 className="mt-0.5 h-4 w-4 shrink-0 text-emerald-400" />
          <span>{verifyMsg}</span>
        </div>
      )}

      {errorMsg && (
        <div className="rounded-xl border border-amber-500/40 bg-amber-500/10 p-4 text-xs text-amber-200">
          {errorMsg}
        </div>
      )}
    </div>
  );
}
