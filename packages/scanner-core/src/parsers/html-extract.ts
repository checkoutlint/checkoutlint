import type { DetectedSignals } from "@checkoutlint/shared";

/**
 * Zero-dependency, linear-time O(n) HTML inspector for SSR health, JSON-LD Commerce Schema,
 * platform/wallet detection, canonical/OG tags, TDM meta, and passive WebMCP hints.
 *
 * Engineered to stay strictly <2ms CPU on Cloudflare Workers even on 500 KB+ storefront pages
 * by avoiding catastrophic-backtracking regexes over large inline scripts/SVGs.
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

const SKIP_TAGS = new Set(["script", "style", "noscript", "svg", "template"]);
const TEXT_SCAN_CAP = 180_000;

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

/**
 * Linear O(n) extraction of <script type="application/ld+json"> blocks without backtracking regexes.
 */
function extractJsonLdNodesFast(html: string, lower: string): Array<Record<string, unknown>> {
  const nodes: Array<Record<string, unknown>> = [];
  let cursor = 0;
  let blocks = 0;

  while (cursor < lower.length && blocks < 32) {
    const startTag = lower.indexOf("<script", cursor);
    if (startTag === -1) break;
    const tagEnd = lower.indexOf(">", startTag + 7);
    if (tagEnd === -1) break;
    const closeTag = lower.indexOf("</script", tagEnd + 1);
    if (closeTag === -1) break;

    const openAttr = lower.slice(startTag + 7, tagEnd);
    if (openAttr.includes("application/ld+json")) {
      blocks += 1;
      const raw = html.slice(tagEnd + 1, closeTag).trim();
      if (raw.length > 0 && raw.length <= 100_000) {
        try {
          flattenJsonLd(JSON.parse(raw), nodes);
        } catch {
          // Ignore malformed JSON-LD blocks gracefully
        }
      }
    }
    cursor = closeTag + 9;
  }

  return nodes;
}

/**
 * Linear O(n) visible-text extractor that skips HTML comments and non-visible container tags
 * (<script>, <style>, <noscript>, <svg>, <template>) in a single pass with zero regex backtracking.
 */
function extractVisibleTextFast(sample: string, sampleLower: string): { visibleChars: number; wordCount: number } {
  const len = sample.length;
  let i = 0;
  let visibleChars = 0;
  let wordCount = 0;
  let curWordLen = 0;
  let lastWasSpace = true;

  const pushSpace = () => {
    if (curWordLen > 1) wordCount += 1;
    curWordLen = 0;
    if (!lastWasSpace) {
      visibleChars += 1;
      lastWasSpace = true;
    }
  };

  while (i < len) {
    const ch = sample.charCodeAt(i);

    if (ch === 60 /* '<' */) {
      // HTML comment <!-- ... -->
      if (sample.startsWith("<!--", i)) {
        const endComment = sample.indexOf("-->", i + 4);
        i = endComment === -1 ? len : endComment + 3;
        pushSpace();
        continue;
      }

      const tagEnd = sample.indexOf(">", i + 1);
      if (tagEnd === -1) break;

      // Read tag name right after '<'
      let nameStart = i + 1;
      while (nameStart < tagEnd && sample.charCodeAt(nameStart) <= 32) nameStart += 1;
      let nameEnd = nameStart;
      while (nameEnd < tagEnd) {
        const c = sampleLower.charCodeAt(nameEnd);
        if ((c >= 97 && c <= 122) || (c >= 48 && c <= 57)) nameEnd += 1;
        else break;
      }
      const tagName = sampleLower.slice(nameStart, nameEnd);
      const selfClosing = sample.charCodeAt(tagEnd - 1) === 47; /* '/' */

      if (!selfClosing && SKIP_TAGS.has(tagName)) {
        const closeNeedle = `</${tagName}`;
        const closeIdx = sampleLower.indexOf(closeNeedle, tagEnd + 1);
        if (closeIdx === -1) {
          i = len;
        } else {
          const closeEnd = sample.indexOf(">", closeIdx + closeNeedle.length);
          i = closeEnd === -1 ? len : closeEnd + 1;
        }
        pushSpace();
        continue;
      }

      i = tagEnd + 1;
      pushSpace();
      continue;
    }

    // HTML entity &...; (treat as separator/space)
    if (ch === 38 /* '&' */) {
      const semi = sample.indexOf(";", i + 1);
      if (semi !== -1 && semi - i <= 12) {
        i = semi + 1;
        pushSpace();
        continue;
      }
    }

    if (ch <= 32 /* whitespace */) {
      pushSpace();
    } else {
      visibleChars += 1;
      curWordLen += 1;
      lastWasSpace = false;
    }
    i += 1;
  }

  if (curWordLen > 1) wordCount += 1;
  return { visibleChars, wordCount };
}

export function inspectHtml(html: string, headers: Record<string, string>): HtmlInspectionResult {
  const fullLower = html.toLowerCase();

  // 1. Extract JSON-LD blocks linearly across full HTML
  const jsonLdNodes = extractJsonLdNodesFast(html, fullLower);

  // 2. Cap visible text & marker scan at 180 KB to keep Cloudflare Workers CPU <2ms
  const sample = html.length > TEXT_SCAN_CAP ? html.slice(0, TEXT_SCAN_CAP) : html;
  const lower = fullLower.length > TEXT_SCAN_CAP ? fullLower.slice(0, TEXT_SCAN_CAP) : fullLower;

  const { visibleChars, wordCount: visibleWordCount } = extractVisibleTextFast(sample, lower);
  const rawBytes = sample.length;
  const textToHtmlRatio = rawBytes > 0 ? Number((visibleChars / rawBytes).toFixed(4)) : 0;

  const hasEmptyMount =
    /<div\b[^>]{0,160}id\s*=\s*["'](?:root|app|__next|__nuxt)["'][^>]{0,160}>\s*<\/div>/i.test(sample);
  const emptySpaShellDetected = visibleWordCount < 50 && (hasEmptyMount || rawBytes > 200);

  // 3. Platform fingerprinting (strict technical markers only — never plain marketing word mentions!)
  let detectedPlatform: DetectedSignals["detectedPlatform"] = "unknown";
  if (
    headers["x-shopify-stage"] ||
    headers["x-shopid"] ||
    fullLower.includes("cdn.shopify.com") ||
    fullLower.includes("shopify.theme") ||
    fullLower.includes("shopify-payment-button")
  ) {
    detectedPlatform = "shopify";
  } else if (
    fullLower.includes("wp-content/plugins/woocommerce") ||
    fullLower.includes("woocommerce-no-js") ||
    fullLower.includes("wc-add-to-cart") ||
    (lower.includes("generator") && lower.includes("woocommerce"))
  ) {
    detectedPlatform = "woocommerce";
  } else if (
    headers["x-magento-vary"] ||
    fullLower.includes("mage/cookies") ||
    fullLower.includes("x-magento-init")
  ) {
    detectedPlatform = "magento";
  } else if (
    headers["x-bc-storefront-type"] ||
    fullLower.includes("cdn11.bigcommerce.com")
  ) {
    detectedPlatform = "bigcommerce";
  } else if (
    fullLower.includes("js.stripe.com") ||
    fullLower.includes("checkout.stripe.com")
  ) {
    detectedPlatform = "stripe_custom";
  }

  // 4. Detected wallet/PSP scripts
  const detectedWallets: DetectedSignals["detectedWallets"] = [];
  if (fullLower.includes("js.stripe.com") || fullLower.includes("checkout.stripe.com")) {
    detectedWallets.push("stripe");
  }
  if (fullLower.includes("applepay.cdn-apple.com") || fullLower.includes("applepaysession")) {
    detectedWallets.push("apple_pay");
  }
  if (fullLower.includes("pay.google.com")) detectedWallets.push("google_pay");
  if (fullLower.includes("shop.app/pay") || fullLower.includes("shopify-payment-button")) {
    detectedWallets.push("shop_pay");
  }
  if (fullLower.includes("paypal.com/sdk/js")) detectedWallets.push("paypal");

  // 5. Canonical & OpenGraph tags (bounded to head / first 64 KB)
  const headSlice = sample.length > 65_536 ? sample.slice(0, 65_536) : sample;
  const hasCanonicalLink = /<link\b[^>]{0,240}rel\s*=\s*["']canonical["'][^>]{0,240}>/i.test(headSlice);
  const hasOgTitle = /<meta\b[^>]{0,240}property\s*=\s*["']og:title["'][^>]{0,240}>/i.test(headSlice);
  const hasOgImage = /<meta\b[^>]{0,240}property\s*=\s*["']og:image["'][^>]{0,240}>/i.test(headSlice);

  // 6. W3C TDMRep HTML meta tag
  let tdmMetaReservation: 0 | 1 | null = null;
  const tdmMeta = /<meta\b[^>]{0,160}name\s*=\s*["']tdm-reservation["'][^>]{0,160}content\s*=\s*["']([01])["'][^>]{0,160}>/i.exec(headSlice);
  if (tdmMeta?.[1] === "1") tdmMetaReservation = 1;
  if (tdmMeta?.[1] === "0") tdmMetaReservation = 0;

  // 7. Passive WebMCP HTML hints
  const webMcpHintDetected =
    lower.includes("toolname=") ||
    lower.includes("tooldescription=") ||
    lower.includes("modelcontext.registertool(");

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
