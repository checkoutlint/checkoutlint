"use client";

import { useState } from "react";
import Link from "next/link";
import type { FixRecommendation, ScanResult } from "@checkoutlint/shared";
import { buildAgentFixPrompt, buildEngineeringTicket } from "@/lib/prompt-generator";
import { Check, Clipboard, Code2, ExternalLink, MessageSquare, Sparkles, X } from "lucide-react";

interface FixDrawerProps {
  scan: ScanResult;
  fix: FixRecommendation | null;
  onClose: () => void;
}

export function FixDrawer({ scan, fix, onClose }: FixDrawerProps) {
  const [selectedPlatform, setSelectedPlatform] = useState<string>(
    fix?.platforms[0] ?? "generic"
  );
  const [copiedKey, setCopiedKey] = useState<string | null>(null);

  if (!fix) return null;

  const activePlatform = fix.platforms.includes(selectedPlatform as FixRecommendation["platforms"][number])
    ? selectedPlatform
    : (fix.platforms[0] ?? "generic");

  async function copyText(key: string, value: string) {
    try {
      await navigator.clipboard.writeText(value);
      setCopiedKey(key);
      setTimeout(() => setCopiedKey(null), 2000);
    } catch {
      // Fallback ignored in restricted contexts
    }
  }

  return (
    <div className="fixed inset-0 z-50 flex justify-end bg-black/70 backdrop-blur-sm">
      <div
        className="flex h-full w-full max-w-xl flex-col border-l border-slate-800 bg-[#0B1120] shadow-2xl"
        role="dialog"
        aria-modal="true"
        aria-label={`Remediation guide: ${fix.title}`}
      >
        {/* Header */}
        <div className="flex items-start justify-between gap-4 border-b border-slate-800 px-6 py-5">
          <div>
            <div className="flex items-center gap-2 font-mono text-xs text-cyan-400">
              <Code2 className="h-3.5 w-3.5" />
              <span>Copy-Paste Remediation · Free Forever</span>
            </div>
            <h2 className="mt-1.5 text-lg font-semibold text-slate-50">{fix.title}</h2>
            <p className="mt-1 font-mono text-xs text-emerald-400 tabular-nums">
              +{fix.pointsRecoverable} recoverable pts · Est. ~{fix.estimatedMinutes} min
            </p>
          </div>
          <button
            type="button"
            onClick={onClose}
            aria-label="Close remediation drawer"
            className="rounded-lg border border-slate-800 p-1.5 text-slate-400 transition hover:border-slate-700 hover:text-white"
          >
            <X className="h-4 w-4" />
          </button>
        </div>

        {/* Scrollable body */}
        <div className="flex-1 space-y-6 overflow-y-auto px-6 py-5">
          <p className="text-sm leading-relaxed text-slate-300">{fix.impactSummary}</p>

          {/* Platform selector pills */}
          <div>
            <p className="text-xs font-medium uppercase tracking-wider text-slate-400">
              Applicable Platforms
            </p>
            <div className="mt-2 flex flex-wrap gap-2">
              {fix.platforms.map((platform) => (
                <button
                  key={platform}
                  type="button"
                  onClick={() => setSelectedPlatform(platform)}
                  className={`rounded-lg border px-3 py-1 font-mono text-xs capitalize transition ${
                    activePlatform === platform
                      ? "border-cyan-500/60 bg-cyan-500/15 text-cyan-300"
                      : "border-slate-800 bg-slate-900 text-slate-400 hover:border-slate-700 hover:text-slate-200"
                  }`}
                >
                  {platform}
                </button>
              ))}
            </div>
          </div>

          {/* Code snippet */}
          <div className="overflow-hidden rounded-xl border border-slate-800 bg-[#070B14]">
            <div className="flex items-center justify-between border-b border-slate-800 px-4 py-2.5">
              <span className="font-mono text-xs text-slate-400">
                {fix.codeLanguage.toUpperCase()} · {activePlatform}
              </span>
              <button
                type="button"
                onClick={() => void copyText("snippet", fix.codeSnippet)}
                className="inline-flex items-center gap-1.5 rounded-md border border-slate-700 bg-slate-900 px-2.5 py-1 text-xs font-medium text-slate-200 transition hover:border-cyan-500/60 hover:text-cyan-300"
              >
                {copiedKey === "snippet" ? (
                  <>
                    <Check className="h-3.5 w-3.5 text-emerald-400" />
                    <span>Copied</span>
                  </>
                ) : (
                  <>
                    <Clipboard className="h-3.5 w-3.5" />
                    <span>Copy Snippet</span>
                  </>
                )}
              </button>
            </div>
            <pre className="overflow-x-auto p-4 font-mono text-xs leading-relaxed text-slate-200">
              <code>{fix.codeSnippet}</code>
            </pre>
          </div>

          {/* AI Coding Agent & Engineering Ticket Shortcuts */}
          <div className="rounded-xl border border-cyan-500/25 bg-cyan-500/5 p-4">
            <p className="text-xs font-semibold uppercase tracking-wider text-cyan-300">
              AI Coding Agent &amp; Team Shortcuts
            </p>
            <p className="mt-1 text-xs text-slate-400">
              Paste straight into Cursor, Claude Code, or Gemini CLI with exact UTC telemetry from{" "}
              <span className="font-mono text-slate-200">{scan.hostname}</span>.
            </p>
            <div className="mt-3 flex flex-col gap-2 sm:flex-row">
              <button
                type="button"
                onClick={() => void copyText("agent", buildAgentFixPrompt(scan, fix))}
                className="inline-flex flex-1 items-center justify-center gap-2 rounded-lg bg-cyan-500 px-3.5 py-2.5 text-xs font-semibold text-slate-950 transition hover:bg-cyan-400"
              >
                {copiedKey === "agent" ? (
                  <>
                    <Check className="h-3.5 w-3.5" />
                    <span>Prompt Copied!</span>
                  </>
                ) : (
                  <>
                    <Sparkles className="h-3.5 w-3.5" />
                    <span>Copy Cursor / Claude Code Prompt</span>
                  </>
                )}
              </button>
              <button
                type="button"
                onClick={() => void copyText("ticket", buildEngineeringTicket(scan, fix))}
                className="inline-flex items-center justify-center gap-2 rounded-lg border border-slate-700 bg-slate-900 px-3.5 py-2.5 text-xs font-medium text-slate-200 transition hover:border-slate-600 hover:text-white"
              >
                {copiedKey === "ticket" ? (
                  <>
                    <Check className="h-3.5 w-3.5 text-emerald-400" />
                    <span>Copied</span>
                  </>
                ) : (
                  <>
                    <MessageSquare className="h-3.5 w-3.5" />
                    <span>Copy Slack / Jira Ticket</span>
                  </>
                )}
              </button>
            </div>
          </div>

          {fix.docUrl && (
            <a
              href={fix.docUrl}
              target="_blank"
              rel="noopener noreferrer"
              className="inline-flex items-center gap-1.5 text-xs font-medium text-cyan-400 hover:text-cyan-300"
            >
              <span>Read protocol specification documentation</span>
              <ExternalLink className="h-3.5 w-3.5" />
            </a>
          )}
        </div>

        {/* Non-intrusive workflow footer */}
        <div className="border-t border-slate-800 bg-[#070B14] px-6 py-4 text-xs text-slate-400">
          After deploying, click <strong className="text-slate-200">Re-scan Now</strong> on the
          report header to verify immediately for free. Need automated daily Slack regression
          alerts?{" "}
          <Link href="/pricing" className="font-medium text-cyan-400 hover:text-cyan-300">
            Enable Daily Slack Alerts ($29/mo) →
          </Link>
        </div>
      </div>
    </div>
  );
}
