"use client";

import { useEffect, useRef, useState } from "react";
import { useRouter } from "next/navigation";
import { BRAND } from "@checkoutlint/shared";
import type { ScanProgressEvent, ScanResult } from "@checkoutlint/shared";
import {
  AlertCircle,
  ArrowRight,
  CheckCircle2,
  Globe,
  Loader2,
  ShieldCheck,
  Terminal,
} from "lucide-react";

const CURATED_SAMPLES = [
  { domain: "spanx.com", hint: "Shopify · Apple Pay + UCP + llms.txt" },
  { domain: "carawayhome.com", hint: "Shopify · Live UCP + Track A 95" },
  { domain: "beardbrand.com", hint: "Shopify · Apple Pay + Live UCP" },
];

export function ScannerHero() {
  const router = useRouter();
  const [inputUrl, setInputUrl] = useState("");
  const [scanning, setScanning] = useState(false);
  const [activeHost, setActiveHost] = useState<string | null>(null);
  const [events, setEvents] = useState<ScanProgressEvent[]>([]);
  const [elapsedMs, setElapsedMs] = useState(0);
  const [errorMsg, setErrorMsg] = useState<string | null>(null);
  const timerRef = useRef<ReturnType<typeof setInterval> | null>(null);
  const abortRef = useRef<AbortController | null>(null);

  useEffect(() => {
    return () => {
      if (timerRef.current) clearInterval(timerRef.current);
      abortRef.current?.abort();
    };
  }, []);

  async function startScan(rawTarget: string) {
    const cleaned = rawTarget.trim();
    if (!cleaned) {
      setErrorMsg("Enter any storefront domain or HTTPS URL (for example, spanx.com).");
      return;
    }

    abortRef.current?.abort();
    const controller = new AbortController();
    abortRef.current = controller;

    setErrorMsg(null);
    setScanning(true);
    setEvents([]);
    setElapsedMs(0);

    const startedAt = Date.now();
    if (timerRef.current) clearInterval(timerRef.current);
    timerRef.current = setInterval(() => {
      setElapsedMs(Date.now() - startedAt);
    }, 100);

    try {
      const response = await fetch("/api/v1/scan", {
        method: "POST",
        headers: {
          "Content-Type": "application/json",
          Accept: "text/event-stream",
        },
        body: JSON.stringify({ url: cleaned }),
        signal: controller.signal,
      });

      if (!response.ok) {
        const errJson = (await response.json().catch(() => ({}))) as { message?: string };
        throw new Error(errJson.message ?? `Scan request declined (HTTP ${response.status}).`);
      }

      const contentType = response.headers.get("content-type") ?? "";
      if (!contentType.includes("text/event-stream") || !response.body) {
        const json = (await response.json()) as { result: ScanResult };
        router.push(`/report/${encodeURIComponent(json.result.hostname)}`);
        return;
      }

      const reader = response.body.getReader();
      const decoder = new TextDecoder();
      let buffer = "";
      let completedHost: string | null = null;

      while (true) {
        const { done, value } = await reader.read();
        if (done) break;
        buffer += decoder.decode(value, { stream: true });

        const frames = buffer.split("\n\n");
        buffer = frames.pop() ?? "";

        for (const frame of frames) {
          const lines = frame.split("\n");
          let eventName = "message";
          let dataRaw = "";
          for (const line of lines) {
            if (line.startsWith("event:")) eventName = line.slice(6).trim();
            else if (line.startsWith("data:")) dataRaw += line.slice(5).trim();
          }
          if (!dataRaw) continue;

          const parsed = JSON.parse(dataRaw) as Record<string, unknown>;
          if (eventName === "start" && typeof parsed.hostname === "string") {
            setActiveHost(parsed.hostname);
          } else if (eventName === "progress") {
            setEvents((prev) => [...prev, parsed as unknown as ScanProgressEvent]);
          } else if (eventName === "complete") {
            const payload = parsed as { result?: ScanResult };
            if (payload.result?.hostname) {
              completedHost = payload.result.hostname;
            }
          } else if (eventName === "error") {
            throw new Error(
              typeof parsed.message === "string"
                ? parsed.message
                : "Passive scan could not complete for this domain."
            );
          }
        }
      }

      if (timerRef.current) clearInterval(timerRef.current);
      if (completedHost) {
        router.push(`/report/${encodeURIComponent(completedHost)}`);
      } else {
        setScanning(false);
      }
    } catch (err) {
      if (timerRef.current) clearInterval(timerRef.current);
      if (err instanceof DOMException && err.name === "AbortError") {
        return;
      }
      setScanning(false);
      setErrorMsg(err instanceof Error ? err.message : "Unable to complete scan.");
    }
  }

  const latestProbes = events.length > 0 ? events[events.length - 1]!.completedProbes : 0;
  const maxProbes = events.length > 0 ? events[events.length - 1]!.maxProbes : 12;
  const pct = Math.min(100, Math.round((latestProbes / Math.max(1, maxProbes)) * 100));

  return (
    <div className="mx-auto max-w-4xl text-center">
      <div className="inline-flex items-center gap-2 rounded-full border border-cyan-500/30 bg-cyan-500/10 px-3.5 py-1 font-mono text-xs text-cyan-300">
        <Terminal className="h-3.5 w-3.5" />
        <span>MIT Open-Source Linter · Rubric v{BRAND.rubricVersion} · 100% Passive HTTP</span>
      </div>

      <h1 className="mt-6 text-3xl font-bold tracking-tight text-slate-50 sm:text-5xl sm:leading-[1.12]">
        Catch Silent{" "}
        <span className="bg-gradient-to-r from-cyan-400 to-emerald-400 bg-clip-text text-transparent">
          Apple Pay, Payment CSP
        </span>{" "}
        &amp; Checkout Regressions
      </h1>

      <p className="mx-auto mt-4 max-w-2xl text-base leading-relaxed text-slate-400 sm:text-lg">
        One Cloudflare redirect rule or theme deploy can silently disrupt Apple Pay{" "}
        <code className="font-mono text-sm text-slate-300">.well-known</code> or Payment CSP and
        drop Safari express checkout overnight. Audit Apple Pay, CSP, Schema.org, Google UCP, Stripe
        ACP, and AI shopping bots in 3 seconds — zero checkout JS scripts, CI/CD ready.
      </p>

      {/* Giant Speedtest-class 1-Click Input */}
      <form
        onSubmit={(e) => {
          e.preventDefault();
          void startScan(inputUrl);
        }}
        className="mx-auto mt-8 max-w-2xl"
      >
        <div className="flex flex-col gap-2 rounded-2xl border border-slate-700/90 bg-[#0F172A] p-2 shadow-2xl shadow-cyan-950/20 focus-within:border-cyan-500/70 sm:flex-row sm:items-center">
          <div className="flex flex-1 items-center gap-2.5 px-3 py-2">
            <Globe className="h-5 w-5 shrink-0 text-slate-500" />
            <span className="hidden font-mono text-sm text-slate-500 sm:inline">https://</span>
            <input
              type="text"
              value={inputUrl}
              onChange={(e) => setInputUrl(e.target.value)}
              disabled={scanning}
              placeholder="Enter storefront domain (e.g. spanx.com)"
              aria-label="Storefront domain or URL"
              className="w-full bg-transparent font-mono text-sm text-slate-50 placeholder:text-slate-500 focus:outline-none sm:text-base"
              autoComplete="off"
              spellCheck={false}
            />
          </div>
          <button
            type="submit"
            disabled={scanning}
            className="inline-flex shrink-0 items-center justify-center gap-2 rounded-xl bg-cyan-500 px-6 py-3.5 text-sm font-semibold text-slate-950 transition hover:bg-cyan-400 disabled:cursor-not-allowed disabled:opacity-60"
          >
            {scanning ? (
              <>
                <Loader2 className="h-4 w-4 animate-spin" />
                <span>Scanning...</span>
              </>
            ) : (
              <>
                <span>Run Readiness Test</span>
                <ArrowRight className="h-4 w-4" />
              </>
            )}
          </button>
        </div>
      </form>

      {/* 3 Curated 1-Click Samples (NO unmoderated Recent Scans feed!) */}
      <div className="mt-5 flex flex-wrap items-center justify-center gap-2 text-xs">
        <span className="text-slate-500">Try curated sample:</span>
        {CURATED_SAMPLES.map((sample) => (
          <button
            key={sample.domain}
            type="button"
            disabled={scanning}
            onClick={() => {
              setInputUrl(sample.domain);
              void startScan(sample.domain);
            }}
            className="group inline-flex items-center gap-1.5 rounded-lg border border-slate-800 bg-slate-900/80 px-3 py-1.5 font-mono text-xs text-slate-300 transition hover:border-cyan-500/50 hover:text-cyan-300 disabled:opacity-50"
          >
            <span>{sample.domain}</span>
            <span className="hidden text-[10px] font-sans text-slate-500 group-hover:text-slate-400 sm:inline">
              · {sample.hint}
            </span>
          </button>
        ))}
      </div>

      {/* Trust line */}
      <p className="mt-4 flex flex-wrap items-center justify-center gap-x-4 gap-y-1 text-xs text-slate-500">
        <span className="inline-flex items-center gap-1">
          <ShieldCheck className="h-3.5 w-3.5 text-emerald-400" />
          Passive GET/HEAD (&le; 12 probes)
        </span>
        <span>·</span>
        <span>Zero login</span>
        <span>·</span>
        <span>Zero tracking cookies</span>
        <span>·</span>
        <span>Edge WAF Neutrality (N/A, never F)</span>
      </p>

      {/* Error alert */}
      {errorMsg && (
        <div
          role="alert"
          className="mx-auto mt-6 flex max-w-2xl items-start gap-3 rounded-xl border border-amber-500/40 bg-amber-500/10 p-4 text-left text-sm text-amber-200"
        >
          <AlertCircle className="mt-0.5 h-4 w-4 shrink-0 text-amber-400" />
          <div>
            <p className="font-medium">Scan notice</p>
            <p className="mt-0.5 text-xs text-amber-200/80">{errorMsg}</p>
          </div>
        </div>
      )}

      {/* Live 6-Second Streaming Scan Progress Panel */}
      {scanning && (
        <div className="mx-auto mt-8 max-w-2xl rounded-2xl border border-slate-800 bg-[#0F172A] p-5 text-left shadow-xl">
          <div className="flex flex-wrap items-center justify-between gap-2 border-b border-slate-800 pb-3">
            <div className="flex items-center gap-2.5">
              <Loader2 className="h-4 w-4 animate-spin text-cyan-400" />
              <span className="font-mono text-sm font-semibold text-slate-100">
                Scanning {activeHost ?? inputUrl}
              </span>
            </div>
            <span className="font-mono text-xs text-slate-400 tabular-nums">
              {(elapsedMs / 1000).toFixed(1)}s elapsed · {latestProbes}/{maxProbes} probes
            </span>
          </div>

          <p className="mt-2 font-mono text-[11px] text-slate-500">
            Client: {BRAND.botUserAgent} · Zero WAF bypass
          </p>

          <div className="mt-3 h-2 w-full overflow-hidden rounded-full bg-slate-800">
            <div
              className="h-full rounded-full bg-gradient-to-r from-cyan-500 to-emerald-400 transition-all duration-300"
              style={{ width: `${Math.max(12, pct)}%` }}
            />
          </div>

          <ul className="mt-4 space-y-2 font-mono text-xs">
            {events.length === 0 && (
              <li className="flex items-center gap-2 text-slate-400">
                <Loader2 className="h-3.5 w-3.5 animate-spin text-cyan-400" />
                <span>Resolving DNS-over-HTTPS and running SSRF IP validation...</span>
              </li>
            )}
            {events.map((ev, idx) => {
              const isLast = idx === events.length - 1;
              return (
                <li key={`${ev.step}-${idx}`} className="flex items-center justify-between gap-2">
                  <div className="flex items-center gap-2 text-slate-300">
                    {isLast ? (
                      <Loader2 className="h-3.5 w-3.5 shrink-0 animate-spin text-cyan-400" />
                    ) : (
                      <CheckCircle2 className="h-3.5 w-3.5 shrink-0 text-emerald-400" />
                    )}
                    <span className="truncate">{ev.message}</span>
                  </div>
                  <span className="shrink-0 text-[11px] text-slate-500 tabular-nums">
                    {(ev.timestampMs / 1000).toFixed(2)}s
                  </span>
                </li>
              );
            })}
          </ul>
        </div>
      )}
    </div>
  );
}
