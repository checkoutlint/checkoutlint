"use client";

import { useEffect, useRef, useState } from "react";
import Link from "next/link";
import { formatTrackPointsBadge } from "@checkoutlint/shared";
import type { FixPlatform, FixRecommendation, ScanResult } from "@checkoutlint/shared";
import { buildAgentFixPrompt, buildEngineeringTicket } from "@/lib/prompt-generator";
import { Check, Clipboard, Code2, ExternalLink, MessageSquare, Sparkles, X } from "lucide-react";

interface FixDrawerProps {
  scan: ScanResult;
  fix: FixRecommendation | null;
  onClose: () => void;
}

/**
 * Fallback platform-specific snippet synthesizer for cached D1 scans generated before
 * `platformSnippets` was embedded directly into `FixRecommendation`.
 */
function resolvePlatformSnippet(
  fix: FixRecommendation,
  platform: FixPlatform,
  hostname: string
): { language: string; code: string } {
  const embedded = fix.platformSnippets?.[platform];
  if (embedded) {
    return { language: embedded.language, code: embedded.code };
  }

  const host = hostname || "yourdomain.com";
  if (fix.fixId === "FIX_APPLE_PAY_UPLOAD_MISSING") {
    if (platform === "shopify") {
      return {
        language: "text",
        code: `# Shopify Hosted Storefront (${host}):\n# 1. Open Shopify Admin -> Settings -> Payments -> Shopify Payments -> Manage -> Wallets.\n# 2. Enable Apple Pay (Shopify automatically serves /.well-known/apple-developer-merchantid-domain-association).\n# 3. For Hydrogen/headless storefronts, place the extensionless file in public/.well-known/ with HTTP 200.`,
      };
    }
    if (platform === "vercel") {
      return {
        language: "json",
        code: `// Save extensionless file to public/.well-known/apple-developer-merchantid-domain-association\n// vercel.json:\n{\n  "headers": [{\n    "source": "/.well-known/apple-developer-merchantid-domain-association",\n    "headers": [{ "key": "Content-Type", "value": "text/plain; charset=utf-8" }]\n  }]\n}`,
      };
    }
    if (platform === "nginx") {
      return {
        language: "nginx",
        code: `location = /.well-known/apple-developer-merchantid-domain-association {\n    root /var/www/html;\n    default_type text/plain;\n    add_header Cache-Control "public, max-age=3600" always;\n    try_files $uri =404;\n}`,
      };
    }
    if (platform === "cloudflare") {
      return {
        language: "text",
        code: `// Cloudflare Worker / Pages: serve /.well-known/apple-developer-merchantid-domain-association\nif (url.pathname === "/.well-known/apple-developer-merchantid-domain-association") {\n  return new Response(APPLE_PAY_ASSOCIATION_HEX, {\n    status: 200,\n    headers: { "Content-Type": "text/plain; charset=utf-8" }\n  });\n}`,
      };
    }
    return {
      language: "text",
      code: `# 1. Download your Apple Pay domain association file from Stripe Dashboard or Apple Developer Portal.\n# 2. Host the exact EXTENSIONLESS file at:\n#    https://${host}/.well-known/apple-developer-merchantid-domain-association\n# 3. Verify direct HTTP 200 with zero redirects:\ncurl -i --max-redirs 0 https://${host}/.well-known/apple-developer-merchantid-domain-association`,
    };
  }

  if (fix.fixId === "FIX_CF_WAF_APPLE_PAY") {
    if (platform === "shopify") {
      return {
        language: "text",
        code: `# Shopify Storefront (${host}):\n# 1. Confirm Apple Pay is enabled in Shopify Admin -> Settings -> Payments -> Shopify Payments -> Wallets.\n# 2. If proxying via Cloudflare O2O or custom CDN, add a WAF Skip Rule for:\n#    /.well-known/apple-developer-merchantid-domain-association\n# 3. For Hydrogen/headless storefronts, place the extensionless file in public/.well-known/ with HTTP 200.`,
      };
    }
    if (platform === "generic") {
      return {
        language: "text",
        code: `# Generic Origin / CDN Allowlist (${host}):\n# Serve /.well-known/apple-developer-merchantid-domain-association with HTTP 200,\n# Content-Type: text/plain, zero 3xx redirects, and no bot/WAF challenge.\n\n# Verify with curl:\ncurl -i --max-redirs 0 https://${host}/.well-known/apple-developer-merchantid-domain-association`,
      };
    }
  }

  if (fix.fixId === "FIX_NGINX_VERCEL_APPLE_PAY_HEADERS") {
    if (platform === "vercel") {
      return {
        language: "text",
        code: `// next.config.ts (Vercel / Next.js)\nasync headers() {\n  return [{\n    source: "/(.*)",\n    headers: [\n      { key: "Strict-Transport-Security", value: "max-age=31536000; includeSubDomains; preload" },\n      { key: "Permissions-Policy", value: 'payment=(self "https://js.stripe.com" "https://pay.google.com")' }\n    ]\n  }];\n}`,
      };
    }
    if (platform === "generic") {
      return {
        language: "text",
        code: `# Required HTTP response headers on https://${host}/:\nStrict-Transport-Security: max-age=31536000; includeSubDomains; preload\nPermissions-Policy: payment=(self "https://js.stripe.com" "https://pay.google.com")\n\n# Verify:\ncurl -sI https://${host}/ | grep -iE 'strict-transport|permissions-policy|content-security-policy'`,
      };
    }
  }

  if (fix.fixId === "FIX_COMMERCE_JSON_LD" && platform === "shopify") {
    return {
      language: "html",
      code: `{# Shopify Liquid: snippets/commerce-schema.liquid #}\n<script type="application/ld+json">\n{\n  "@context": "https://schema.org",\n  "@type": "OnlineStore",\n  "name": {{ shop.name | json }},\n  "url": {{ shop.url | json }},\n  "hasMerchantReturnPolicy": {\n    "@type": "MerchantReturnPolicy",\n    "applicableCountry": "US",\n    "returnPolicyCategory": "https://schema.org/MerchantReturnFiniteReturnWindow",\n    "merchantReturnDays": 30\n  }\n}\n</script>`,
    };
  }

  if (fix.fixId === "FIX_LLMS_TXT" && platform === "shopify") {
    return {
      language: "text",
      code: `# Shopify Storefront (${host}):\n# Route GET /llms.txt via Cloudflare Worker or Shopify App Proxy to serve\n# Content-Type: text/plain; charset=utf-8 with your H1 brand header, summary,\n# and links to /collections/all, /policies/shipping-policy, and /policies/refund-policy.`,
    };
  }

  if (fix.fixId === "FIX_W3C_TDMREP" && platform === "nginx") {
    return {
      language: "nginx",
      code: `location = /.well-known/tdmrep.json {\n    root /var/www/html;\n    default_type application/json;\n    add_header Cache-Control "public, max-age=86400" always;\n    try_files $uri =404;\n}\nadd_header Content-Signal "search=yes, ai-input=yes, ai-train=no" always;`,
    };
  }

  if (fix.fixId === "FIX_W3C_TDMREP" && platform === "vercel") {
    return {
      language: "text",
      code: `// Save to public/.well-known/tdmrep.json on Vercel / Next.js:\n${fix.codeSnippet}`,
    };
  }

  if (platform === "vercel" && (fix.fixId === "FIX_GOOGLE_UCP_MANIFEST" || fix.fixId === "FIX_STRIPE_OPENAI_ACP_MANIFEST")) {
    const routePath =
      fix.fixId === "FIX_GOOGLE_UCP_MANIFEST"
        ? "app/.well-known/ucp/route.ts"
        : "app/.well-known/acp.json/route.ts";
    return {
      language: "text",
      code: `// ${routePath} (Next.js App Router)\nexport function GET() {\n  return Response.json(${fix.codeSnippet}, {\n    headers: { "Cache-Control": "public, max-age=3600" }\n  });\n}`,
    };
  }

  if (platform === "shopify" && fix.fixId === "FIX_GOOGLE_UCP_MANIFEST") {
    return {
      language: "text",
      code: `# Shopify Storefront (${host}):\n# Native Shopify stores publish /.well-known/ucp automatically via Agentic Storefronts.\n# For headless storefronts, proxy /.well-known/ucp to Shopify or serve static JSON.`,
    };
  }

  return { language: fix.codeLanguage, code: fix.codeSnippet };
}

export function FixDrawer({ scan, fix, onClose }: FixDrawerProps) {
  const [selectedPlatform, setSelectedPlatform] = useState<FixPlatform>(
    fix?.platforms[0] ?? "generic"
  );
  const [copiedKey, setCopiedKey] = useState<string | null>(null);
  const closeBtnRef = useRef<HTMLButtonElement | null>(null);
  const previousFocusRef = useRef<HTMLElement | null>(null);

  useEffect(() => {
    if (!fix) return;
    setSelectedPlatform(fix.platforms[0] ?? "generic");
    previousFocusRef.current = document.activeElement as HTMLElement | null;
    closeBtnRef.current?.focus();

    const handleKeyDown = (event: KeyboardEvent) => {
      if (event.key === "Escape") {
        event.preventDefault();
        onClose();
      }
    };
    window.addEventListener("keydown", handleKeyDown);
    return () => {
      window.removeEventListener("keydown", handleKeyDown);
      previousFocusRef.current?.focus();
    };
  }, [fix, onClose]);

  if (!fix) return null;

  const activePlatform: FixPlatform = fix.platforms.includes(selectedPlatform)
    ? selectedPlatform
    : (fix.platforms[0] ?? "generic");

  const resolved = resolvePlatformSnippet(fix, activePlatform, scan.hostname);
  const pointsLabel = formatTrackPointsBadge(fix.pointsRecoverable, fix.track);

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
    <div
      className="fixed inset-0 z-50 flex justify-end bg-black/70 backdrop-blur-sm"
      onClick={(e) => {
        if (e.target === e.currentTarget) onClose();
      }}
    >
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
              {pointsLabel} · Est. ~{fix.estimatedMinutes} min
            </p>
          </div>
          <button
            ref={closeBtnRef}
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
            <div className="mt-2 flex flex-wrap gap-2" role="tablist" aria-label="Platform snippets">
              {fix.platforms.map((platform) => (
                <button
                  key={platform}
                  type="button"
                  role="tab"
                  aria-selected={activePlatform === platform}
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
                {resolved.language.toUpperCase()} · {activePlatform}
              </span>
              <button
                type="button"
                onClick={() => void copyText("snippet", resolved.code)}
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
              <code>{resolved.code}</code>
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
              target={fix.docUrl.startsWith("https://checkoutlint.dev") ? undefined : "_blank"}
              rel={fix.docUrl.startsWith("https://checkoutlint.dev") ? undefined : "noopener noreferrer"}
              className="inline-flex items-center gap-1.5 text-xs font-medium text-cyan-400 hover:text-cyan-300"
            >
              <span>Read protocol specification &amp; full fix guide</span>
              <ExternalLink className="h-3.5 w-3.5" />
            </a>
          )}
        </div>

        {/* Non-intrusive workflow footer */}
        <div className="border-t border-slate-800 bg-[#070B14] px-6 py-4 text-xs text-slate-400">
          Press <kbd className="rounded border border-slate-700 px-1 py-0.5 font-mono text-[10px]">Esc</kbd> to close. Need automated daily Slack regression alerts?{" "}
          <Link href="/pricing" className="font-medium text-cyan-400 hover:text-cyan-300">
            Start Pro Monitor ($29/mo) →
          </Link>
        </div>
      </div>
    </div>
  );
}
