import type { DisplayGrade, ScanResult } from "@checkoutlint/shared";
import type { LeaderboardEntry } from "./curated-store";

export interface CfFetcher {
  fetch(input: RequestInfo | URL, init?: RequestInit): Promise<Response>;
}

interface WorkerDomainRow {
  domain: string;
  platform_tag: string;
  category_slug: string | null;
  latest_track_a_score: number | null;
  latest_track_b_score: number | null;
  latest_combined_score: number | null;
  latest_grade: string | null;
  latest_waf_active: number;
  has_apple_pay: number;
  has_ucp: number;
  has_acp: number;
  has_a2a: number;
  has_llms_txt: number;
  allows_ai_search_bots: number;
  last_scanned_at: string | null;
}

function scoreToGrade(score: number | null): DisplayGrade {
  if (score === null) return "N/A";
  if (score >= 95) return "A+";
  if (score >= 90) return "A";
  if (score >= 85) return "A-";
  if (score >= 80) return "B+";
  if (score >= 75) return "B";
  if (score >= 70) return "B-";
  if (score >= 65) return "C+";
  if (score >= 60) return "C";
  if (score >= 55) return "C-";
  if (score >= 50) return "D+";
  if (score >= 40) return "D";
  return "F";
}

export interface LiveBenchmarkStats {
  curatedTotal: number;
  evaluatedCount: number;
  wafActiveCount: number;
  wafActivePct: number;
  avgCombined: number;
  avgTrackA: number;
  avgTrackB: number;
  applePayValidCount: number;
  applePayPct: number;
  ucpValidCount: number;
  ucpPct: number;
  acpValidCount: number;
  acpPct: number;
  ucpOrAcpValidCount?: number;
  ucpOrAcpPct?: number;
  llmsTxtValidCount: number;
  llmsTxtPct: number;
  aiSearchAllowedCount: number;
  aiSearchPct: number;
}

export async function fetchLiveStatsFromScanner(): Promise<LiveBenchmarkStats | null> {
  const svc = await getScannerService();
  if (!svc) return null;
  try {
    const res = await svc.fetch("https://scanner.internal/api/v1/stats");
    if (!res.ok) return null;
    const data = (await res.json()) as { stats?: LiveBenchmarkStats };
    return data.stats ?? null;
  } catch {
    return null;
  }
}

export interface LeaderboardQueryOptions {
  platform?: string;
  category?: string;
  protocol?: string;
  limit?: number;
}

export async function fetchLiveLeaderboardFromScanner(
  options: LeaderboardQueryOptions = {}
): Promise<LeaderboardEntry[] | null> {
  const svc = await getScannerService();
  if (!svc) return null;

  try {
    const params = new URLSearchParams();
    params.set("limit", String(options.limit ?? 500));
    if (options.platform) params.set("platform", options.platform);
    if (options.category) params.set("category", options.category);
    if (options.protocol) params.set("protocol", options.protocol);

    const res = await svc.fetch(`https://scanner.internal/api/v1/leaderboard?${params.toString()}`);
    if (!res.ok) return null;
    const data = (await res.json()) as { items?: WorkerDomainRow[] };
    if (!data.items || data.items.length === 0) return null;

    return data.items.map((row) => {
      const waf = row.latest_waf_active === 1;
      const validPlatform = [
        "shopify",
        "woocommerce",
        "magento",
        "bigcommerce",
        "stripe_custom",
        "unknown",
      ].includes(row.platform_tag)
        ? (row.platform_tag as LeaderboardEntry["platform"])
        : "unknown";
      return {
        domain: row.domain,
        platform: validPlatform,
        category: row.category_slug
          ? row.category_slug.replaceAll("-", " ")
          : "Curated Storefront",
        categorySlug: row.category_slug ?? "general-retail",
        cdnOrWaf: "edge",
        trackAScore: waf ? null : row.latest_track_a_score,
        trackAGrade: waf ? "N/A" : scoreToGrade(row.latest_track_a_score),
        trackBScore: waf ? null : row.latest_track_b_score,
        trackBGrade: waf ? "N/A" : scoreToGrade(row.latest_track_b_score),
        combinedScore: waf ? null : row.latest_combined_score,
        combinedGrade: (waf ? "N/A" : (row.latest_grade ?? "N/A")) as DisplayGrade,
        wafActive: waf,
        hasApplePay: row.has_apple_pay === 1,
        hasUcp: row.has_ucp === 1,
        hasAcp: row.has_acp === 1,
        hasA2a: row.has_a2a === 1,
        hasLlmsTxt: row.has_llms_txt === 1,
        allowsAiSearchBots: row.allows_ai_search_bots === 1,
        lastScannedAt: row.last_scanned_at ?? new Date().toISOString(),
      };
    });
  } catch {
    return null;
  }
}

/**
 * Zero-hop Cloudflare Service Binding bridge (`SCANNER_SERVICE` -> `checkoutlint-scanner`).
 * Automatically returns `null` during local Node.js `next dev` / `next build`,
 * falling back seamlessly to in-process `@checkoutlint/scanner-core`.
 */
export async function getScannerService(): Promise<CfFetcher | null> {
  try {
    // @ts-expect-error cloudflare:workers is provided at runtime by Cloudflare workerd
    const mod = (await import("cloudflare:workers")) as {
      env?: { SCANNER_SERVICE?: CfFetcher };
    };
    return mod.env?.SCANNER_SERVICE ?? null;
  } catch {
    return null;
  }
}

export async function proxyToScanner(
  pathWithQuery: string,
  init?: RequestInit
): Promise<Response | null> {
  const svc = await getScannerService();
  if (!svc) return null;
  const cleanPath = pathWithQuery.startsWith("/") ? pathWithQuery : `/${pathWithQuery}`;
  return svc.fetch(`https://scanner.internal${cleanPath}`, init);
}

export async function fetchOrRunReportFromScanner(
  hostname: string,
  clientIp?: string | null
): Promise<{ scan: ScanResult | null; optedOut: boolean; error: string | null } | null> {
  const svc = await getScannerService();
  if (!svc) return null;

  // 1. Try cached D1/KV report first
  const cachedRes = await svc.fetch(
    `https://scanner.internal/api/v1/report/${encodeURIComponent(hostname)}`,
    { method: "GET" }
  );
  if (cachedRes.status === 410) {
    return {
      scan: null,
      optedOut: true,
      error: "This domain has opted out of CheckoutLint public reporting.",
    };
  }
  if (cachedRes.ok) {
    const json = (await cachedRes.json()) as { result?: ScanResult };
    if (json.result) {
      return { scan: json.result, optedOut: false, error: null };
    }
  }

  // 2. Otherwise trigger live edge scan via checkoutlint-scanner (forwarding caller IP so direct hits never collide on 0.0.0.0)
  const scanHeaders: Record<string, string> = {
    "Content-Type": "application/json",
    Accept: "application/json",
  };
  if (clientIp) {
    scanHeaders["CF-Connecting-IP"] = clientIp;
  }

  const scanRes = await svc.fetch("https://scanner.internal/api/v1/scan", {
    method: "POST",
    headers: scanHeaders,
    body: JSON.stringify({ url: hostname }),
  });

  if (scanRes.status === 410) {
    return {
      scan: null,
      optedOut: true,
      error: "This domain has opted out of CheckoutLint public reporting.",
    };
  }

  const scanJson = (await scanRes.json().catch(() => ({}))) as {
    result?: ScanResult;
    message?: string;
  };
  if (scanRes.ok && scanJson.result) {
    return { scan: scanJson.result, optedOut: false, error: null };
  }

  return {
    scan: null,
    optedOut: false,
    error: scanJson.message ?? `Passive edge scan declined (HTTP ${scanRes.status}).`,
  };
}
