import { sanitizeSnippet } from "@checkoutlint/shared";
import type { CheckResult, CrawlerPolicyEntry, DetectedSignals } from "@checkoutlint/shared";
import type { SafeFetchResult } from "../security/safe-fetch.js";
import {
  evaluateCrawlerMatrix,
  parseContentSignalValue,
  type ParsedRobotsTxt,
} from "../parsers/robots-rfc9309.js";
import { buildFixRecommendation } from "../scoring/fix-registry.js";

/**
 * Pillar 3 — AI Bot Reachability, llms.txt & Content Governance (Track B — 50 points total).
 * Strictly separates AI Search/Shopping crawlers (scored) from AI Training opt-out tokens (0 penalty!).
 */

export interface Pillar3Evaluation {
  checks: CheckResult[];
  crawlerMatrix: CrawlerPolicyEntry[];
  reachability: DetectedSignals["reachability"];
  llmsTxtValid: boolean;
  llmsFullTxtPresent: boolean;
  contentSignal: DetectedSignals["protocols"]["contentSignal"];
  tdmRepValid: boolean;
  tdmReservation: 0 | 1 | null;
  rslLicenseUrl: string | null;
  rslXmlValid: boolean;
}

function extractRslLinkHeader(linkHeader: string | undefined): string | null {
  if (!linkHeader) return null;
  const parts = linkHeader.split(",");
  for (const part of parts) {
    if (/rel\s*=\s*"?license"?/i.test(part) && /type\s*=\s*"?application\/rsl\+xml"?/i.test(part)) {
      const m = /<([^>]+)>/.exec(part);
      if (m?.[1] && m[1].startsWith("https://")) return m[1];
    }
  }
  return null;
}

function validateRslXml(res: SafeFetchResult | null): boolean {
  if (!res || res.telemetry.statusCode !== 200) return false;
  const text = res.bodyText;
  return (
    /<rsl\b[^>]*https:\/\/rslstandard\.org\/rsl/i.test(text) &&
    /<content\b/i.test(text) &&
    /<license\b/i.test(text)
  );
}

function validateTdmRepJson(res: SafeFetchResult): { valid: boolean; reservation: 0 | 1 | null; detail: string } {
  if (res.telemetry.statusCode !== 200) {
    return { valid: false, reservation: null, detail: `HTTP ${res.telemetry.statusCode ?? "error"}` };
  }
  const ct = (res.headers["content-type"] ?? "").toLowerCase();
  const trimmed = res.bodyText.trim();
  if (ct.includes("text/html") || /^<!doctype\s+html|^<html\b/i.test(trimmed)) {
    return { valid: false, reservation: null, detail: "Returned HTML instead of W3C JSON array" };
  }
  try {
    const parsed = JSON.parse(trimmed);
    if (!Array.isArray(parsed) || parsed.length === 0) {
      return { valid: false, reservation: null, detail: "Root must be a non-empty JSON array per W3C TDMRep spec" };
    }
    let firstReservation: 0 | 1 | null = null;
    for (const rule of parsed) {
      if (!rule || typeof rule !== "object") {
        return { valid: false, reservation: null, detail: "Array element is not an object" };
      }
      const r = rule as Record<string, unknown>;
      if (typeof r["location"] !== "string" || r["location"].length === 0) {
        return { valid: false, reservation: null, detail: "Rule missing string 'location'" };
      }
      if (r["tdm-reservation"] !== 0 && r["tdm-reservation"] !== 1) {
        return {
          valid: false,
          reservation: null,
          detail: "Rule 'tdm-reservation' must be strict integer 0 or 1 (not string or boolean)",
        };
      }
      if (firstReservation === null) firstReservation = r["tdm-reservation"];
    }
    return { valid: true, reservation: firstReservation, detail: `Valid W3C TDMRep array (${parsed.length} rule(s), reservation=${firstReservation})` };
  } catch {
    return { valid: false, reservation: null, detail: "Malformed JSON" };
  }
}

function validateLlmsTxt(res: SafeFetchResult): { valid: boolean; partial: boolean; detail: string } {
  if (res.telemetry.statusCode !== 200) {
    return { valid: false, partial: false, detail: `HTTP ${res.telemetry.statusCode ?? "error"}` };
  }
  const ct = (res.headers["content-type"] ?? "").toLowerCase();
  const trimmed = res.bodyText.trim();
  if (ct.includes("text/html") || /^<!doctype\s+html|^<html\b/i.test(trimmed)) {
    return { valid: false, partial: false, detail: "Returned HTML instead of Markdown / plain text" };
  }
  const firstLine = trimmed.split(/\r?\n/).find((l) => l.trim().length > 0)?.trim() ?? "";
  const hasH1 = /^#\s+.+/.test(firstLine);
  const hasBlockquote = /^>\s+.+/m.test(trimmed);
  const hasH2 = /^##\s+.+/m.test(trimmed);
  const hasLinks = /-\s+\[[^\]]+\]\(https?:\/\/[^)]+\)/.test(trimmed);

  if (hasH1 && hasBlockquote && hasH2 && hasLinks) {
    return { valid: true, partial: false, detail: "Valid llmstxt.org Markdown (H1, blockquote summary, H2 sections & links)." };
  }
  if (hasH1) {
    return { valid: false, partial: true, detail: "H1 title present, but missing blockquote summary or H2 structured links." };
  }
  return { valid: false, partial: false, detail: "Missing required top-level '# H1' heading." };
}

export function evaluatePillar3Checks(params: {
  hostname: string;
  robotsRes: SafeFetchResult;
  parsedRobots: ParsedRobotsTxt | null;
  httpsRes: SafeFetchResult;
  llmsRes: SafeFetchResult;
  llmsFullRes: SafeFetchResult | null;
  tdmRes: SafeFetchResult;
  rslRes: SafeFetchResult | null;
  tdmMetaReservation: 0 | 1 | null;
}): Pillar3Evaluation {
  const {
    hostname,
    robotsRes,
    parsedRobots,
    httpsRes,
    llmsRes,
    llmsFullRes,
    tdmRes,
    rslRes,
    tdmMetaReservation,
  } = params;

  // --- 1. RFC 9309 AI Search vs Training Crawler Matrix (22 pts) ---
  const robotsStatus = robotsRes.telemetry.statusCode;
  const robotsParseable = robotsStatus === 200 || robotsStatus === 404;
  const crawlerMatrix = evaluateCrawlerMatrix(robotsStatus === 200 ? parsedRobots : null);

  let crawlerScore = robotsParseable ? 4 : 0;
  const blockedSearchBots: string[] = [];
  if (robotsParseable) {
    for (const entry of crawlerMatrix) {
      if (entry.scored) {
        if (entry.rootAllowed) crawlerScore += 3;
        else blockedSearchBots.push(entry.userAgent);
      }
    }
  }

  const searchAndLiveBots = crawlerMatrix.filter(
    (entry) => entry.bucket === "ai_search_shopping" || entry.bucket === "ai_live_user"
  );
  const blockedSearchAndLiveCount = searchAndLiveBots.filter((e) => !e.rootAllowed).length;

  const crawlersCheck: CheckResult = {
    id: "P3_ROBOTS_AI_CRAWLERS",
    pillar: "pillar_3_ai_crawlers_licensing",
    track: "track_b_agentic_readiness",
    title: "AI Search & Shopping Crawler Policy (robots.txt)",
    status: crawlerScore >= 19 ? "pass" : crawlerScore >= 10 ? "warn" : "fail",
    severity: blockedSearchBots.length > 0 ? "medium" : "info",
    score: crawlerScore,
    maxScore: 22,
    summary: !robotsParseable
      ? `robots.txt returned HTTP ${robotsStatus ?? "error"}; crawler directives could not be verified.`
      : blockedSearchAndLiveCount === 0
        ? `All ${searchAndLiveBots.length} primary AI Search & Live Shopping crawlers are permitted (training opt-outs carry 0 penalty).`
        : `robots.txt disallows ${blockedSearchBots.length} scored AI Search crawler${blockedSearchBots.length === 1 ? "" : "s"}: ${blockedSearchBots.join(", ")}.`,
    details:
      "Evaluated strictly via RFC 9309 longest-path matching. Blocking model training crawlers (GPTBot, ClaudeBot, Google-Extended, Applebot-Extended, Meta-ExternalAgent) incurs zero penalty.",
    evidence: [
      { label: "robots.txt Status", value: `HTTP ${robotsStatus ?? "error"}`, url: robotsRes.telemetry.url },
      { label: "Blocked AI Search Bots", value: blockedSearchBots.length > 0 ? blockedSearchBots.join(", ") : "None" },
    ],
    remediation:
      crawlerScore < 22 ? buildFixRecommendation("FIX_ROBOTS_AI_SEARCH_VS_TRAINING", hostname, 22 - crawlerScore) : undefined,
  };

  // --- 2. Live Programmatic Reachability (8 pts) ---
  let reachability: DetectedSignals["reachability"] = "open";
  let reachScore = 8;
  if (httpsRes.telemetry.statusCode === 429) {
    reachability = "rate_limited";
    reachScore = 2;
  } else if (httpsRes.telemetry.wafMitigated) {
    reachability = "waf_challenged";
    reachScore = 2;
  } else if (httpsRes.telemetry.statusCode !== 200) {
    reachability = "blocked_or_error";
    reachScore = 0;
  }

  const reachCheck: CheckResult = {
    id: "P3_LIVE_WAF_REACHABILITY",
    pillar: "pillar_3_ai_crawlers_licensing",
    track: "track_b_agentic_readiness",
    title: "Live Programmatic Agent Reachability",
    status: reachability === "open" ? "pass" : reachability === "blocked_or_error" ? "fail" : "warn",
    severity: "info",
    score: reachScore,
    maxScore: 8,
    summary:
      reachability === "open"
        ? "Public HTTP 200 response returned to passive scanner without challenge interstitials."
        : reachability === "waf_challenged"
          ? "Edge WAF challenge observed on passive request; unauthenticated shopping agents may encounter challenges unless verified."
          : reachability === "rate_limited"
            ? "HTTP 429 rate-limit response observed on root probe."
            : `Root request returned HTTP ${httpsRes.telemetry.statusCode ?? "error"}.`,
    details:
      "Measured using transparent, non-spoofed passive HTTP GET requests with zero WAF bypass attempts.",
    evidence: [
      { label: "HTTP Status", value: String(httpsRes.telemetry.statusCode ?? "error") },
      { label: "WAF Mitigated", value: String(httpsRes.telemetry.wafMitigated) },
    ],
  };

  // --- 3. llms.txt & llms-full.txt (10 pts) ---
  const llmsEval = validateLlmsTxt(llmsRes);
  const llmsFullCt = (llmsFullRes?.headers["content-type"] ?? "").toLowerCase();
  const llmsFullTxtPresent = Boolean(
    llmsFullRes && llmsFullRes.telemetry.statusCode === 200 && !llmsFullCt.includes("text/html")
  );
  const llmsScore = (llmsEval.valid ? 7 : llmsEval.partial ? 4 : 0) + (llmsFullTxtPresent ? 3 : 0);

  const llmsCheck: CheckResult = {
    id: "P3_LLMS_TXT",
    pillar: "pillar_3_ai_crawlers_licensing",
    track: "track_b_agentic_readiness",
    title: "AI Storefront Directory (/llms.txt & /llms-full.txt)",
    status: llmsScore >= 7 ? "pass" : llmsScore > 0 ? "warn" : "info",
    severity: "info",
    score: llmsScore,
    maxScore: 10,
    summary: llmsEval.valid
      ? `Valid /llms.txt observed${llmsFullTxtPresent ? " along with /llms-full.txt" : ""}.`
      : llmsEval.partial
        ? "/llms.txt detected with partial llmstxt.org structure."
        : "No /llms.txt navigation directory observed at scan time.",
    details: llmsEval.detail,
    evidence: [
      { label: "/llms.txt", value: `HTTP ${llmsRes.telemetry.statusCode ?? "error"} — ${llmsEval.detail}`, url: llmsRes.telemetry.url },
      { label: "/llms-full.txt", value: llmsFullTxtPresent ? "HTTP 200 (non-HTML)" : `HTTP ${llmsFullRes?.telemetry.statusCode ?? "not probed"}` },
    ],
    remediation: llmsScore < 7 ? buildFixRecommendation("FIX_LLMS_TXT", hostname, 10 - llmsScore) : undefined,
  };

  // --- 4. Content Governance: Content-Signal, RSL 1.0 & W3C TDMRep (10 pts) ---
  const headerContentSignal = httpsRes.headers["content-signal"] ?? null;
  const combinedSignalRaw = [parsedRobots?.contentSignalRaw, headerContentSignal].filter(Boolean).join(", ") || null;
  const parsedSignal = parseContentSignalValue(combinedSignalRaw);
  const hasContentSignal = parsedSignal.search !== "unset" || parsedSignal.aiInput !== "unset" || parsedSignal.aiTrain !== "unset";

  const tdmEval = validateTdmRepJson(tdmRes);
  const headerTdm = httpsRes.headers["tdm-reservation"] === "1" ? 1 : httpsRes.headers["tdm-reservation"] === "0" ? 0 : null;
  const effectiveTdmReservation = tdmEval.reservation ?? headerTdm ?? tdmMetaReservation;
  const hasValidTdm = tdmEval.valid || headerTdm !== null || tdmMetaReservation !== null;

  const rslLicenseUrl = parsedRobots?.rslLicenseUrls[0] ?? extractRslLinkHeader(httpsRes.headers["link"]) ?? null;
  const rslXmlValid = validateRslXml(rslRes);

  const validStandardsCount =
    (hasContentSignal ? 1 : 0) + (hasValidTdm ? 1 : 0) + (rslXmlValid || Boolean(rslLicenseUrl) ? 1 : 0);
  const govScore = validStandardsCount >= 2 ? 10 : validStandardsCount === 1 ? 7 : 0;

  const govCheck: CheckResult = {
    id: "P3_CONTENT_LICENSING_GOVERNANCE",
    pillar: "pillar_3_ai_crawlers_licensing",
    track: "track_b_agentic_readiness",
    title: "Machine-Readable Content Governance (Content-Signal / TDMRep / RSL 1.0)",
    status: govScore >= 7 ? "pass" : "info",
    severity: "info",
    score: govScore,
    maxScore: 10,
    summary:
      validStandardsCount >= 2
        ? `${validStandardsCount} machine-readable content governance standards detected.`
        : validStandardsCount === 1
          ? "1 machine-readable content governance standard detected."
          : "No Content-Signal, W3C TDMRep, or RSL 1.0 declaration observed.",
    details:
      "Declaring at least one machine-readable content licensing or TDM policy communicates explicit search, AI-input, and training boundaries to compliant crawlers.",
    evidence: [
      { label: "Content-Signal", value: combinedSignalRaw ? sanitizeSnippet(combinedSignalRaw, 120) : "Not present" },
      { label: "W3C TDMRep", value: tdmEval.valid ? tdmEval.detail : hasValidTdm ? `Header/Meta tdm-reservation=${effectiveTdmReservation}` : tdmEval.detail },
      { label: "RSL 1.0", value: rslLicenseUrl ? `${rslLicenseUrl} (${rslXmlValid ? "Valid XML" : "Declared"})` : "Not present" },
    ],
    remediation: govScore === 0 ? buildFixRecommendation("FIX_W3C_TDMREP", hostname, 10) : undefined,
  };

  return {
    checks: [crawlersCheck, reachCheck, llmsCheck, govCheck],
    crawlerMatrix,
    reachability,
    llmsTxtValid: llmsEval.valid,
    llmsFullTxtPresent,
    contentSignal: {
      raw: combinedSignalRaw,
      ...parsedSignal,
    },
    tdmRepValid: tdmEval.valid,
    tdmReservation: effectiveTdmReservation,
    rslLicenseUrl,
    rslXmlValid,
  };
}
