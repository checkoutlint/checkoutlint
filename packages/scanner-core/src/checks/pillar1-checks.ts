import { sanitizeSnippet } from "@checkoutlint/shared";
import type { CheckResult, DetectedSignals } from "@checkoutlint/shared";
import type { SafeFetchResult } from "../security/safe-fetch.js";
import { getSchemaTypes, type HtmlInspectionResult } from "../parsers/html-extract.js";
import {
  cspAllowsOrigin,
  getEffectiveDirective,
  parseCspHeader,
  parsePermissionsPolicyPayment,
} from "../parsers/csp-parser.js";
import { buildFixRecommendation } from "../scoring/fix-registry.js";

/**
 * Pillar 1 — Live Checkout & Digital Wallets (Track A — 100 points total).
 * All copy obeys Legal Spec 01 §2.2 (strictly objective, timestamped observations).
 */

interface ApplePayPayloadEval {
  valid: boolean;
  format: "hex_json" | "raw_or_cms" | "html_spa_fallback" | "invalid";
  detail: string;
}

function validateApplePayPayload(res: SafeFetchResult): ApplePayPayloadEval {
  const ct = (res.headers["content-type"] ?? "").toLowerCase();
  const trimmed = res.bodyText.trim();

  if (ct.includes("text/html") || /^<!doctype\s+html|^<html\b/i.test(trimmed)) {
    return {
      valid: false,
      format: "html_spa_fallback",
      detail: `Returned HTML content (${ct || "unspecified Content-Type"}), typical of an SPA catch-all route rather than an extensionless verification file.`,
    };
  }

  if (trimmed.length < 100 || trimmed.length > 16_384) {
    return {
      valid: false,
      format: "invalid",
      detail: `Payload length (${trimmed.length} bytes) falls outside the expected 100–16,384 byte domain association range.`,
    };
  }

  // Standard Apple/Stripe hex-encoded JSON payload (often begins with 7b22 -> {" )
  if (/^[0-9a-fA-F]+$/.test(trimmed) && trimmed.length % 2 === 0) {
    try {
      const bytes = new Uint8Array(trimmed.length / 2);
      for (let i = 0; i < trimmed.length; i += 2) {
        bytes[i / 2] = parseInt(trimmed.slice(i, i + 2), 16);
      }
      const decoded = new TextDecoder("utf-8", { fatal: false }).decode(bytes);
      const parsed = JSON.parse(decoded) as Record<string, unknown>;
      if (
        parsed &&
        typeof parsed === "object" &&
        ("version" in parsed || "pspId" in parsed || "merchantIdentifier" in parsed || "signature" in parsed || "createdOn" in parsed)
      ) {
        return {
          valid: true,
          format: "hex_json",
          detail: `Verified hex-encoded JSON domain association payload (${trimmed.length} bytes).`,
        };
      }
    } catch {
      // Fall through to raw/CMS check if hex decode wasn't JSON
    }
  }

  // Alternative non-HTML CMS/PKCS7/Base64/ASCII association file
  if (/^[\x20-\x7E\r\n]+$/.test(trimmed)) {
    return {
      valid: true,
      format: "raw_or_cms",
      detail: `Non-HTML ASCII/Base64 domain association file returned (${trimmed.length} bytes; format unverified against JSON schema).`,
    };
  }

  return {
    valid: false,
    format: "invalid",
    detail: "Response body did not match expected Apple Pay domain association structure.",
  };
}

export function evaluateApplePayCheck(
  hostname: string,
  siblingHostname: string | null,
  primaryRes: SafeFetchResult,
  siblingRes: SafeFetchResult | null
): { check: CheckResult; verified: boolean; siblingMismatch: boolean } {
  const pStatus = primaryRes.telemetry.statusCode;
  const sStatus = siblingRes?.telemetry.statusCode ?? null;
  const primaryEval = pStatus === 200 ? validateApplePayPayload(primaryRes) : null;
  const siblingEval = sStatus === 200 && siblingRes ? validateApplePayPayload(siblingRes) : null;

  const evidence = [
    {
      label: `Primary (${hostname})`,
      value: pStatus !== null ? `HTTP ${pStatus}${primaryRes.redirectLocation ? ` -> ${primaryRes.redirectLocation}` : ""}` : primaryRes.telemetry.error ?? "No response",
      url: primaryRes.telemetry.url,
    },
  ];
  if (siblingHostname && siblingRes) {
    evidence.push({
      label: `Sibling (${siblingHostname})`,
      value: sStatus !== null ? `HTTP ${sStatus}${siblingRes.redirectLocation ? ` -> ${siblingRes.redirectLocation}` : ""}` : siblingRes.telemetry.error ?? "No response",
      url: siblingRes.telemetry.url,
    });
  }

  // Case 1: Primary passes directly with HTTP 200 & valid hex-JSON
  if (primaryEval?.valid) {
    const isHexJson = primaryEval.format === "hex_json";
    const siblingMismatch = Boolean(siblingHostname && siblingRes && !siblingEval?.valid);
    const score = isHexJson ? (siblingMismatch ? 22 : 25) : 16;
    const status = isHexJson && !siblingMismatch ? "pass" : "pass";

    return {
      verified: true,
      siblingMismatch,
      check: {
        id: "P1_APPLE_PAY_DOMAIN",
        pillar: "pillar_1_live_checkout",
        track: "track_a_checkout_hygiene",
        title: "Apple Pay Domain Association (/.well-known)",
        status,
        severity: "info",
        score,
        maxScore: 25,
        summary: isHexJson
          ? `Direct HTTP 200 verified hex-JSON association file observed on ${hostname}.`
          : `Direct HTTP 200 non-HTML association file observed on ${hostname}.`,
        details: siblingMismatch && siblingHostname
          ? `${primaryEval.detail} Note: sibling host ${siblingHostname} returned HTTP ${sStatus ?? "error"}; if Apple Pay is rendered directly on ${siblingHostname}, register and serve it without redirects.`
          : primaryEval.detail,
        evidence,
      },
    };
  }

  // Case 2: Primary redirected or missed, but sibling (e.g., www.) serves a valid direct HTTP 200 file
  if (siblingEval?.valid && siblingHostname) {
    const score = 18;
    return {
      verified: true,
      siblingMismatch: true,
      check: {
        id: "P1_APPLE_PAY_DOMAIN",
        pillar: "pillar_1_live_checkout",
        track: "track_a_checkout_hygiene",
        title: "Apple Pay Domain Association (/.well-known)",
        status: "warn",
        severity: "medium",
        score,
        maxScore: 25,
        summary: `Valid association file observed on sibling host ${siblingHostname}, while ${hostname} returned HTTP ${pStatus ?? "error"}.`,
        details:
          "Apple Pay domain verification requires a direct HTTP 200 response with zero redirects on the exact checkout hostname. If checkout runs exclusively on the sibling host, this may be intentional; if checkout runs on the scanned host, Apple verification will reject redirects.",
        evidence,
        remediation: buildFixRecommendation("FIX_APPLE_PAY_REDIRECT_PARITY", hostname, 25 - score),
      },
    };
  }

  // Case 3: Neither primary nor sibling returned a valid association file
  let summary = `No Apple Pay domain association file observed on ${hostname} (HTTP ${pStatus ?? "error"}).`;
  let details =
    `No Apple Pay domain association file observed on primary origin (HTTP ${pStatus ?? "error"}). Normal if express checkout runs exclusively on a hosted checkout subdomain (e.g., checkout.${hostname}, checkout.stripe.com, or shop.app); upload the extensionless file with HTTP 200 and zero 3xx redirects if Apple Pay renders directly on ${hostname}.`;
  let fixTemplate: "FIX_APPLE_PAY_UPLOAD_MISSING" | "FIX_APPLE_PAY_REDIRECT_PARITY" | "FIX_CF_WAF_APPLE_PAY" =
    "FIX_APPLE_PAY_UPLOAD_MISSING";

  if (pStatus && pStatus >= 300 && pStatus < 400) {
    summary = `HTTP ${pStatus} redirect observed on /.well-known/apple-developer-merchantid-domain-association.`;
    details =
      "Apple's verification crawler rejects HTTP 301/302/307/308 redirects on the domain association path. Serve the file directly with HTTP 200 on the checkout origin.";
    fixTemplate = "FIX_APPLE_PAY_REDIRECT_PARITY";
  } else if (primaryEval?.format === "html_spa_fallback") {
    summary = "HTML response observed on Apple Pay domain association path (possible SPA catch-all).";
    details = primaryEval.detail;
    fixTemplate = "FIX_APPLE_PAY_UPLOAD_MISSING";
  } else if (primaryRes.telemetry.wafMitigated || pStatus === 403 || pStatus === 429 || pStatus === 503) {
    summary = "Edge WAF challenge observed on Apple Pay domain association path.";
    details =
      "Automated verification crawlers cannot solve interactive WAF challenges. Add a WAF Skip rule for /.well-known/apple-developer-merchantid-domain-association.";
    fixTemplate = "FIX_CF_WAF_APPLE_PAY";
  }

  return {
    verified: false,
    siblingMismatch: false,
    check: {
      id: "P1_APPLE_PAY_DOMAIN",
      pillar: "pillar_1_live_checkout",
      track: "track_a_checkout_hygiene",
      title: "Apple Pay Domain Association (/.well-known)",
      status: "fail",
      severity: "high",
      score: 0,
      maxScore: 25,
      summary,
      details,
      evidence,
      remediation: buildFixRecommendation(fixTemplate, hostname, 25),
    },
  };
}

export function evaluateTransportCheck(
  hostname: string,
  httpRes: SafeFetchResult,
  httpsRes: SafeFetchResult
): { check: CheckResult; httpsValid: boolean } {
  const httpsStatus = httpsRes.telemetry.statusCode;
  const httpsValid = httpsStatus !== null && httpsStatus >= 200 && httpsStatus < 400 && !httpsRes.telemetry.error;

  let score = 0;
  const notes: string[] = [];

  // 1. TLS validity (8 pts)
  if (httpsValid) {
    score += 8;
    notes.push(`HTTPS responded with HTTP ${httpsStatus} (${httpsRes.telemetry.redirectHops} redirect hops).`);
  } else {
    notes.push(`HTTPS connection did not complete cleanly (${httpsRes.telemetry.error ?? `HTTP ${httpsStatus}`}).`);
  }

  // 2. Clean HTTP -> HTTPS redirect (6 pts)
  const hStatus = httpRes.telemetry.statusCode;
  const loc = httpRes.redirectLocation ?? "";
  if ((hStatus === 301 || hStatus === 308) && loc.toLowerCase().startsWith("https://")) {
    score += 6;
    notes.push(`HTTP port 80 redirects permanently (HTTP ${hStatus}) to HTTPS.`);
  } else if ((hStatus === 302 || hStatus === 307) && loc.toLowerCase().startsWith("https://")) {
    score += 3;
    notes.push(`HTTP port 80 uses temporary redirect (HTTP ${hStatus}); permanent 301/308 is recommended.`);
  } else if (hStatus === null) {
    // Some modern HTTPS-only hosts drop port 80 connections; grant partial credit if HTTPS + HSTS is active
    score += 3;
    notes.push("Plain HTTP port 80 did not respond (HTTPS-only origin behavior).");
  } else {
    notes.push(`Plain HTTP port 80 returned HTTP ${hStatus}${loc ? ` -> ${loc}` : ""}.`);
  }

  // 3. HSTS header (6 pts)
  const hsts = httpsRes.headers["strict-transport-security"] ?? "";
  const maxAgeMatch = /max-age\s*=\s*(\d+)/i.exec(hsts);
  const maxAge = maxAgeMatch ? Number(maxAgeMatch[1]) : 0;
  if (maxAge >= 31_536_000) {
    score += 6;
    notes.push(`HSTS present with max-age=${maxAge} (>= 1 year).`);
  } else if (maxAge > 0) {
    score += 3;
    notes.push(`HSTS present with short max-age=${maxAge} (< 31536000s).`);
  } else {
    notes.push("Strict-Transport-Security (HSTS) header not observed on canonical HTTPS response.");
  }

  const status = !httpsValid ? "fail" : score >= 17 ? "pass" : "warn";

  return {
    httpsValid,
    check: {
      id: "P1_HTTPS_TLS_HSTS",
      pillar: "pillar_1_live_checkout",
      track: "track_a_checkout_hygiene",
      title: "HTTPS Transport, Canonical Redirect & HSTS",
      status,
      severity: !httpsValid ? "critical" : status === "warn" ? "medium" : "info",
      score,
      maxScore: 20,
      summary: httpsValid
        ? `HTTPS active with score ${score}/20 (HSTS ${maxAge >= 31_536_000 ? "enabled" : "partial/absent"}).`
        : `HTTPS transport check did not succeed for ${hostname}.`,
      details: notes.join(" "),
      evidence: [
        { label: "HTTP :80", value: hStatus !== null ? `HTTP ${hStatus}${loc ? ` -> ${loc}` : ""}` : httpRes.telemetry.error ?? "No response", url: httpRes.telemetry.url },
        { label: "HTTPS :443", value: httpsStatus !== null ? `HTTP ${httpsStatus}` : httpsRes.telemetry.error ?? "No response", url: httpsRes.telemetry.finalUrl ?? httpsRes.telemetry.url },
        { label: "HSTS", value: hsts ? sanitizeSnippet(hsts, 120) : "Not present" },
      ],
      remediation: score < 20 ? buildFixRecommendation("FIX_NGINX_VERCEL_APPLE_PAY_HEADERS", hostname, 20 - score) : undefined,
    },
  };
}

export function evaluatePaymentHeadersChecks(
  hostname: string,
  httpsHeaders: Record<string, string>,
  detectedWallets: DetectedSignals["detectedWallets"]
): [CheckResult, CheckResult] {
  // 1. CSP Payment Safety (10 pts)
  const rawCsp = httpsHeaders["content-security-policy"];
  const csp = parseCspHeader(rawCsp);
  let cspScore = 7;
  let cspStatus: CheckResult["status"] = "warn";
  let cspSummary = "No enforced Content-Security-Policy header observed (wallets unaffected; PCI v4.0 hardening advisory).";
  let cspDetails =
    "Enforced CSP is not set on the landing page, so payment SDKs are not restricted by CSP here. Publishing a payment-aware CSP is recommended for PCI DSS v4.0 script-integrity hygiene.";

  if (csp) {
    const scriptSrc = getEffectiveDirective(csp, "script-src");
    const frameSrc = getEffectiveDirective(csp, "frame-src");
    const connectSrc = getEffectiveDirective(csp, "connect-src");
    const workerSrc = getEffectiveDirective(csp, "worker-src");

    const blockers: string[] = [];
    const warnings: string[] = [];

    if (frameSrc && frameSrc.includes("'none'")) {
      blockers.push("frame-src is set to 'none', which blocks 3DS2 challenge iframes and embedded payment widgets");
    }

    if (detectedWallets.includes("stripe")) {
      if (!cspAllowsOrigin(scriptSrc, "https://js.stripe.com")) blockers.push("script-src restricts https://js.stripe.com");
      if (!cspAllowsOrigin(frameSrc, "https://hooks.stripe.com")) blockers.push("frame-src restricts https://hooks.stripe.com (needed for 3DS2)");
      if (!cspAllowsOrigin(connectSrc, "https://api.stripe.com")) blockers.push("connect-src restricts https://api.stripe.com");
      if (!cspAllowsOrigin(workerSrc, "blob:")) warnings.push("worker-src does not list blob: alongside Stripe scripts");
    }
    if (detectedWallets.includes("apple_pay")) {
      if (!cspAllowsOrigin(scriptSrc, "https://applepay.cdn-apple.com")) blockers.push("script-src restricts https://applepay.cdn-apple.com");
    }
    if (detectedWallets.includes("google_pay")) {
      if (!cspAllowsOrigin(scriptSrc, "https://pay.google.com")) blockers.push("script-src restricts https://pay.google.com");
    }

    const hasWildcardSrc =
      Boolean(scriptSrc && scriptSrc.includes("*")) || Boolean(frameSrc && frameSrc.includes("*"));

    if (blockers.length > 0) {
      cspScore = 0;
      cspStatus = "fail";
      cspSummary = `Enforced CSP restricts detected payment origins (${blockers.length} conflict${blockers.length > 1 ? "s" : ""}).`;
      cspDetails = `Observed CSP restrictions: ${blockers.join("; ")}.`;
    } else if (warnings.length > 0) {
      cspScore = 5;
      cspStatus = "warn";
      cspSummary = "Enforced CSP present with minor wallet worker advisory.";
      cspDetails = warnings.join("; ");
    } else if (hasWildcardSrc) {
      cspScore = 7;
      cspStatus = "warn";
      cspSummary = "Permissive wildcard (*) Content-Security-Policy observed on / (tighten for PCI DSS v4.0).";
      cspDetails =
        "Wildcard (*) in script-src or frame-src allows payment SDKs to load without conflicts, but offers limited script-integrity hardening. Scope directives to explicit trusted origins.";
    } else if (detectedWallets.length === 0) {
      cspScore = 10;
      cspStatus = "pass";
      cspSummary = "Baseline Content-Security-Policy observed on / (no wallet SDK loaded on landing HTML).";
      cspDetails =
        "Checked enforced CSP directives on the landing origin (no client-side payment wallet SDK scripts were detected on /; inspect your dedicated /checkout origin directly if hosted separately).";
    } else {
      cspScore = 10;
      cspStatus = "pass";
      cspSummary = "Enforced Content-Security-Policy observed with no payment-origin conflicts.";
      cspDetails = `Checked enforced CSP directives against detected wallet integrations (${detectedWallets.join(", ")}).`;
    }
  }

  const cspCheck: CheckResult = {
    id: "P1_CSP_PAYMENT_SAFETY",
    pillar: "pillar_1_live_checkout",
    track: "track_a_checkout_hygiene",
    title: "Payment-Safe Content Security Policy (CSP)",
    status: cspStatus,
    severity: cspStatus === "fail" ? "high" : cspStatus === "warn" ? "low" : "info",
    score: cspScore,
    maxScore: 10,
    summary: cspSummary,
    details: cspDetails,
    evidence: [
      { label: "CSP Header", value: rawCsp ? sanitizeSnippet(rawCsp, 220) : "Not present" },
      { label: "Detected Wallets", value: detectedWallets.length > 0 ? detectedWallets.join(", ") : "None detected on landing HTML" },
    ],
    remediation: cspScore < 10 ? buildFixRecommendation("FIX_NGINX_VERCEL_APPLE_PAY_HEADERS", hostname, 10 - cspScore) : undefined,
  };

  // 2. Permissions-Policy: payment (10 pts)
  const rawPerm = httpsHeaders["permissions-policy"];
  const perm = parsePermissionsPolicyPayment(rawPerm);
  const permScore = perm.state === "explicit_allow" ? 10 : perm.state === "implicit_default" ? 8 : 0;
  const permStatus: CheckResult["status"] = perm.state === "explicit_blocked" ? "fail" : "pass";

  const permCheck: CheckResult = {
    id: "P1_PERMISSIONS_POLICY_PAYMENT",
    pillar: "pillar_1_live_checkout",
    track: "track_a_checkout_hygiene",
    title: "Permissions-Policy Payment Directive",
    status: permStatus,
    severity: perm.state === "explicit_blocked" ? "critical" : "info",
    score: permScore,
    maxScore: 10,
    summary:
      perm.state === "explicit_blocked"
        ? "Permissions-Policy explicitly restricts payment=()."
        : perm.state === "explicit_allow"
          ? `Permissions-Policy explicitly permits payment (${perm.rawDirective}).`
          : "Permissions-Policy omits payment directive (browser default permits same-origin payment).",
    details:
      perm.state === "explicit_blocked"
        ? "The observed header sets payment=(), which prevents browsers from invoking the Payment Request API, Apple Pay JS, and Google Pay on this origin."
        : "Same-origin payment invocation is permitted. Explicitly listing trusted cross-origin PSP iframe origins is recommended if using embedded checkout iframes.",
    evidence: [
      { label: "Permissions-Policy", value: rawPerm ? sanitizeSnippet(rawPerm, 200) : "Not present" },
    ],
    remediation: permScore < 10 ? buildFixRecommendation("FIX_NGINX_VERCEL_APPLE_PAY_HEADERS", hostname, 10 - permScore) : undefined,
  };

  return [cspCheck, permCheck];
}

export function evaluateSchemaCheck(
  hostname: string,
  htmlInfo: HtmlInspectionResult
): { check: CheckResult; pageType: "product" | "storefront"; schemaOrg: DetectedSignals["schemaOrg"] } {
  let hasOrganization = false;
  let hasWebSite = false;
  let hasProduct = false;
  let hasOffer = false;
  let hasPriceAndCurrency = false;
  let hasAvailability = false;
  let hasMerchantReturnPolicy = false;
  let hasOfferShippingDetails = false;

  const inspectOffer = (offerObj: unknown): void => {
    if (!offerObj || typeof offerObj !== "object") return;
    if (Array.isArray(offerObj)) {
      for (const item of offerObj) inspectOffer(item);
      return;
    }
    const o = offerObj as Record<string, unknown>;
    hasOffer = true;
    const hasPrice = o["price"] !== undefined || o["lowPrice"] !== undefined || o["highPrice"] !== undefined;
    const hasCurr = typeof o["priceCurrency"] === "string" && /^[A-Z]{3}$/i.test(o["priceCurrency"]);
    if (hasPrice && hasCurr) hasPriceAndCurrency = true;
    if (typeof o["availability"] === "string" && o["availability"].length > 0) hasAvailability = true;
    if (o["hasMerchantReturnPolicy"]) hasMerchantReturnPolicy = true;
    if (o["shippingDetails"]) hasOfferShippingDetails = true;
  };

  for (const node of htmlInfo.jsonLdNodes) {
    const types = getSchemaTypes(node);
    if (types.some((t) => ["Organization", "OnlineStore", "Store", "Brand", "LocalBusiness"].includes(t))) {
      hasOrganization = true;
      if (node["hasMerchantReturnPolicy"]) hasMerchantReturnPolicy = true;
    }
    if (types.includes("WebSite")) hasWebSite = true;
    if (types.some((t) => t === "Product" || t === "ProductGroup")) {
      hasProduct = true;
      if (node["offers"]) inspectOffer(node["offers"]);
    }
    if (types.some((t) => t === "Offer" || t === "AggregateOffer")) {
      inspectOffer(node);
    }
    if (types.includes("MerchantReturnPolicy")) hasMerchantReturnPolicy = true;
    if (types.includes("OfferShippingDetails")) hasOfferShippingDetails = true;
  }

  const pageType: "product" | "storefront" = hasProduct ? "product" : "storefront";
  let score = 0;

  if (pageType === "product") {
    if (hasProduct) score += 7;
    if (hasOffer && hasPriceAndCurrency && hasAvailability) score += 8;
    else if (hasOffer) score += 4;
    if (hasMerchantReturnPolicy) score += 5;
    if (hasOfferShippingDetails) score += 5;
  } else {
    if (hasOrganization && hasWebSite) score += 12;
    else if (hasOrganization || hasWebSite) score += 8;
    if (hasMerchantReturnPolicy || hasOffer || hasOfferShippingDetails) score += 8;
    if (htmlInfo.hasCanonicalLink && htmlInfo.hasOgTitleAndImage) score += 5;
    else if (htmlInfo.hasCanonicalLink || htmlInfo.hasOgTitleAndImage) score += 3;
  }

  const status: CheckResult["status"] = score >= 18 ? "pass" : score >= 10 ? "warn" : "fail";

  return {
    pageType,
    schemaOrg: {
      hasOrganization,
      hasProduct,
      hasOffer,
      hasPriceAndCurrency,
      hasAvailability,
      hasMerchantReturnPolicy,
      hasOfferShippingDetails,
    },
    check: {
      id: "P1_STRUCTURED_COMMERCE_SCHEMA",
      pillar: "pillar_1_live_checkout",
      track: "track_a_checkout_hygiene",
      title: "Structured Commerce Schema (JSON-LD)",
      status,
      severity: status === "fail" ? "medium" : "info",
      score,
      maxScore: 25,
      summary:
        pageType === "product"
          ? `Product page JSON-LD evaluated (${score}/25): Offer=${hasPriceAndCurrency ? "yes" : "partial"}, Returns=${hasMerchantReturnPolicy ? "yes" : "absent"}, Shipping=${hasOfferShippingDetails ? "yes" : "absent"}.`
          : `Storefront JSON-LD evaluated (${score}/25): Organization/WebSite=${hasOrganization || hasWebSite ? "yes" : "absent"}, Canonical/OG=${htmlInfo.hasCanonicalLink && htmlInfo.hasOgTitleAndImage ? "yes" : "partial"}.`,
      details:
        "Machine-readable Schema.org JSON-LD (Product, Offer, MerchantReturnPolicy, OfferShippingDetails, Organization) supplies deterministic pricing and policy metadata to search engines and shopping agents.",
      evidence: [
        { label: "Page Classification", value: pageType },
        { label: "JSON-LD Nodes Found", value: String(htmlInfo.jsonLdNodes.length) },
        { label: "Return / Shipping Policy", value: `Returns: ${hasMerchantReturnPolicy ? "detected" : "absent"} · Shipping: ${hasOfferShippingDetails ? "detected" : "absent"}` },
      ],
      remediation: score < 20 ? buildFixRecommendation("FIX_COMMERCE_JSON_LD", hostname, 25 - score) : undefined,
    },
  };
}

export function evaluateSsrHealthCheck(
  httpsRes: SafeFetchResult,
  htmlInfo: HtmlInspectionResult
): CheckResult {
  const statusOk = httpsRes.telemetry.statusCode === 200;
  let score = 0;
  if (statusOk) score += 5;

  if (statusOk && htmlInfo.visibleWordCount >= 150 && htmlInfo.textToHtmlRatio >= 0.05) {
    score += 5;
  } else if (statusOk && !htmlInfo.emptySpaShellDetected && htmlInfo.visibleWordCount >= 50) {
    score += 3;
  }

  const status: CheckResult["status"] = score >= 10 ? "pass" : score >= 5 ? "warn" : "fail";

  return {
    id: "P1_STOREFRONT_SSR_HEALTH",
    pillar: "pillar_1_live_checkout",
    track: "track_a_checkout_hygiene",
    title: "Storefront Reachability & SSR Parseability",
    status,
    severity: status === "fail" ? "high" : "info",
    score,
    maxScore: 10,
    summary: !statusOk
      ? `Canonical HTML request returned HTTP ${httpsRes.telemetry.statusCode ?? "error"}.`
      : htmlInfo.emptySpaShellDetected
        ? `Client-rendered shell observed (${htmlInfo.visibleWordCount} visible words in initial HTML).`
        : `Server-rendered HTML observed (${htmlInfo.visibleWordCount} visible words, ${(htmlInfo.textToHtmlRatio * 100).toFixed(1)}% text-to-HTML ratio).`,
    details:
      "Initial HTML responses containing readable server-rendered text allow crawlers and lightweight AI shopping agents to parse product details without executing headless JavaScript.",
    evidence: [
      { label: "Visible Words", value: String(htmlInfo.visibleWordCount) },
      { label: "Text-to-HTML Ratio", value: `${(htmlInfo.textToHtmlRatio * 100).toFixed(2)}% (${httpsRes.telemetry.bytesRead} bytes sampled)` },
    ],
  };
}
