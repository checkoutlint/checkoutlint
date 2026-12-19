/**
 * Edge WAF & Challenge Interstitial Detector (Legal Spec 01 §2.2 + Protocol Spec 02 §2 P3).
 * Ensures origins presenting edge WAF challenges receive neutral "N/A — Edge WAF Active",
 * never an unfair "F" letter grade.
 */

export interface WafDetectionResult {
  isWafChallenge: boolean;
  isRateLimited: boolean;
  vendor: "cloudflare" | "akamai" | "datadome" | "perimeterx" | "cloudfront" | "vercel" | "fastly" | "unknown";
  signal: string | null;
}

export function detectCdnOrWafVendor(
  headers: Record<string, string>
): "cloudflare" | "fastly" | "akamai" | "cloudfront" | "vercel" | "unknown" {
  const server = (headers["server"] ?? "").toLowerCase();
  if (server.includes("cloudflare") || headers["cf-ray"]) return "cloudflare";
  if (headers["x-vercel-id"] || server.includes("vercel")) return "vercel";
  if (headers["x-amz-cf-id"] || server.includes("cloudfront")) return "cloudfront";
  if (headers["x-served-by"]?.toLowerCase().includes("cache-") || headers["fastly-debug-digest"]) return "fastly";
  if (headers["x-akamai-transformed"] || server.includes("akamai") || headers["akamai-grn"]) return "akamai";
  return "unknown";
}

export function detectEdgeWaf(
  statusCode: number | null,
  headers: Record<string, string>,
  bodyText: string
): WafDetectionResult {
  const cdn = detectCdnOrWafVendor(headers);
  const sample = bodyText.slice(0, 8192).toLowerCase();

  if (statusCode === 429) {
    return {
      isWafChallenge: true,
      isRateLimited: true,
      vendor: cdn,
      signal: `HTTP 429 Too Many Requests${headers["retry-after"] ? ` (Retry-After: ${headers["retry-after"]})` : ""}`,
    };
  }

  // Cloudflare Managed Challenge / Turnstile interstitial
  if (
    headers["cf-mitigated"]?.toLowerCase().includes("challenge") ||
    sample.includes("__cf_chl_opt") ||
    sample.includes("cdn-cgi/challenge-platform") ||
    (statusCode === 403 && sample.includes("just a moment...") && cdn === "cloudflare")
  ) {
    return {
      isWafChallenge: true,
      isRateLimited: false,
      vendor: "cloudflare",
      signal: headers["cf-mitigated"] ? `cf-mitigated: ${headers["cf-mitigated"]}` : "Cloudflare challenge interstitial",
    };
  }

  // DataDome
  if (headers["x-datadome"] || sample.includes("geo.captcha-delivery.com")) {
    return {
      isWafChallenge: true,
      isRateLimited: false,
      vendor: "datadome",
      signal: "DataDome bot challenge",
    };
  }

  // PerimeterX / HUMAN
  if (sample.includes("px-captcha") || sample.includes("perimeterx")) {
    return {
      isWafChallenge: true,
      isRateLimited: false,
      vendor: "perimeterx",
      signal: "PerimeterX / HUMAN bot challenge",
    };
  }

  // Akamai Bot Manager / Generic 403 or 503 edge mitigation
  if (
    (statusCode === 403 || statusCode === 503) &&
    (cdn === "akamai" || sample.includes("access denied") || sample.includes("akamai") || sample.includes("verify you are human"))
  ) {
    return {
      isWafChallenge: true,
      isRateLimited: false,
      vendor: cdn === "unknown" ? "akamai" : cdn,
      signal: `HTTP ${statusCode} edge security response`,
    };
  }

  // Generic HTTP 403 / 503 on root probe triggers Edge WAF Neutrality per Legal Spec 01 §2.2
  if (statusCode === 403 || statusCode === 503) {
    return {
      isWafChallenge: true,
      isRateLimited: false,
      vendor: cdn,
      signal: `HTTP ${statusCode} origin access policy`,
    };
  }

  return {
    isWafChallenge: false,
    isRateLimited: false,
    vendor: cdn,
    signal: null,
  };
}
