import type { DetectedSignals } from "@checkoutlint/shared";

/**
 * Zero-dependency HTML inspector for SSR health, JSON-LD Commerce Schema extraction,
 * platform/wallet detection, canonical/OG tags, TDM meta, and passive WebMCP hints.
 */

export interface HtmlInspectionResult {
  visibleWordCount: number;
  textToHtmlRatio: number;
  emptySpaShellDetected: boolean;
  detectedPlatform: DetectedSignals["detectedPlatform"];
  detectedWallets: DetectedSignals["detectedWallets"];
  jsonLdNodes: Array<Record<string, unknown>>;
  hasCanonicalLink: boolean;
  hasOgTitleAndImage: boolean;
  tdmMetaReservation: 0 | 1 | null;
  webMcpHintDetected: boolean;
}

function flattenJsonLd(input: unknown, acc: Array<Record<string, unknown>>): void {
  if (!input) return;
  if (Array.isArray(input)) {
    for (const item of input) flattenJsonLd(item, acc);
    return;
  }
  if (typeof input === "object") {
    const obj = input as Record<string, unknown>;
    if (Array.isArray(obj["@graph"])) {
      flattenJsonLd(obj["@graph"], acc);
    }
    if (obj["@type"]) {
      acc.push(obj);
    }
  }
}

export function getSchemaTypes(node: Record<string, unknown>): string[] {
  const raw = node["@type"];
  if (typeof raw === "string") return [raw.replace(/^https?:\/\/schema\.org\//i, "")];
  if (Array.isArray(raw)) {
    return raw
      .filter((t): t is string => typeof t === "string")
      .map((t) => t.replace(/^https?:\/\/schema\.org\//i, ""));
  }
  return [];
}

export function inspectHtml(html: string, headers: Record<string, string>): HtmlInspectionResult {
  const lower = html.toLowerCase();

  // 1. Extract JSON-LD blocks
  const jsonLdNodes: Array<Record<string, unknown>> = [];
  const ldRegex = /<script\b[^>]*type\s*=\s*["']application\/ld\+json["'][^>]*>([\s\S]*?)<\/script>/gi;
  let match: RegExpExecArray | null;
  while ((match = ldRegex.exec(html)) !== null) {
    const raw = match[1]?.trim();
    if (!raw || raw.length > 100_000) continue;
    try {
      const parsed = JSON.parse(raw);
      flattenJsonLd(parsed, jsonLdNodes);
    } catch {
      // Ignore malformed JSON-LD blocks gracefully
    }
  }

  // 2. Strip non-visible blocks & compute SSR visible content metrics
  const stripped = html
    .replace(/<!--[\s\S]*?-->/g, " ")
    .replace(/<(script|style|noscript|svg|template)\b[^>]*>[\s\S]*?<\/\1>/gi, " ")
    .replace(/<[^>]+>/g, " ")
    .replace(/&[a-z#0-9]+;/gi, " ")
    .replace(/\s+/g, " ")
    .trim();

  const words = stripped ? stripped.split(" ").filter((w) => w.length > 1) : [];
  const visibleWordCount = words.length;
  const rawBytes = html.length;
  const textToHtmlRatio = rawBytes > 0 ? Number((stripped.length / rawBytes).toFixed(4)) : 0;

  const hasEmptyMount = /<div\b[^>]*id\s*=\s*["'](?:root|app|__next|__nuxt)["'][^>]*>\s*<\/div>/i.test(html);
  const emptySpaShellDetected = visibleWordCount < 50 && (hasEmptyMount || rawBytes > 200);

  // 3. Platform fingerprinting (strict technical markers only — never plain marketing word mentions!)
  let detectedPlatform: DetectedSignals["detectedPlatform"] = "unknown";
  if (
    headers["x-shopify-stage"] ||
    headers["x-shopid"] ||
    lower.includes("cdn.shopify.com") ||
    lower.includes("shopify.theme") ||
    lower.includes("shopify-payment-button")
  ) {
    detectedPlatform = "shopify";
  } else if (
    lower.includes("wp-content/plugins/woocommerce") ||
    lower.includes("woocommerce-no-js") ||
    lower.includes("wc-add-to-cart") ||
    /meta[^>]+name=["']generator["'][^>]+woocommerce/i.test(html)
  ) {
    detectedPlatform = "woocommerce";
  } else if (headers["x-magento-vary"] || lower.includes("mage/cookies") || lower.includes("x-magento-init")) {
    detectedPlatform = "magento";
  } else if (headers["x-bc-storefront-type"] || lower.includes("cdn11.bigcommerce.com")) {
    detectedPlatform = "bigcommerce";
  } else if (lower.includes("js.stripe.com") || lower.includes("checkout.stripe.com")) {
    detectedPlatform = "stripe_custom";
  }

  // 4. Detected wallet/PSP scripts
  const detectedWallets: DetectedSignals["detectedWallets"] = [];
  if (lower.includes("js.stripe.com") || lower.includes("checkout.stripe.com")) detectedWallets.push("stripe");
  if (lower.includes("applepay.cdn-apple.com") || lower.includes("applepaysession")) detectedWallets.push("apple_pay");
  if (lower.includes("pay.google.com")) detectedWallets.push("google_pay");
  if (lower.includes("shop.app/pay") || lower.includes("shopify-payment-button")) detectedWallets.push("shop_pay");
  if (lower.includes("paypal.com/sdk/js")) detectedWallets.push("paypal");

  // 5. Canonical & OpenGraph tags
  const hasCanonicalLink = /<link\b[^>]*rel\s*=\s*["']canonical["'][^>]*>/i.test(html);
  const hasOgTitle = /<meta\b[^>]*property\s*=\s*["']og:title["'][^>]*>/i.test(html);
  const hasOgImage = /<meta\b[^>]*property\s*=\s*["']og:image["'][^>]*>/i.test(html);

  // 6. W3C TDMRep HTML meta tag
  let tdmMetaReservation: 0 | 1 | null = null;
  const tdmMeta = /<meta\b[^>]*name\s*=\s*["']tdm-reservation["'][^>]*content\s*=\s*["']([01])["'][^>]*>/i.exec(html);
  if (tdmMeta?.[1] === "1") tdmMetaReservation = 1;
  if (tdmMeta?.[1] === "0") tdmMetaReservation = 0;

  // 7. Passive WebMCP HTML hints
  const webMcpHintDetected =
    /\btoolname\s*=/i.test(html) ||
    /\btooldescription\s*=/i.test(html) ||
    /modelContext\.registerTool\s*\(/i.test(html);

  return {
    visibleWordCount,
    textToHtmlRatio,
    emptySpaShellDetected,
    detectedPlatform,
    detectedWallets,
    jsonLdNodes,
    hasCanonicalLink,
    hasOgTitleAndImage: hasOgTitle && hasOgImage,
    tdmMetaReservation,
    webMcpHintDetected,
  };
}
